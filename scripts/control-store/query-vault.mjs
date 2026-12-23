import { createDecipheriv, hkdfSync } from 'node:crypto'
import { isIP } from 'node:net'
import { z } from 'zod'

const text = (max) =>
  z.string().refine((value) => value.isWellFormed() && !value.includes('\0') && value.length <= max)
const identifier = (value) => /^[A-Za-z0-9_-]{1,64}$/u.test(value)
const lower = (value) => value.replace(/[A-Z]/gu, (letter) => letter.toLowerCase())
const target = z
  .strictObject({
    connection: z.strictObject({
      id: text(128).refine((value) => /\P{White_Space}/u.test(value)),
      revision: z.string().regex(/^[0-9a-f]{64}$/u),
    }),
    engine: z.enum(['postgresql', 'mysql']),
    database: z.string(),
    user: z.string(),
    host: z.string().nullable(),
  })
  .refine(({ engine, database, user, host }) => {
    if (
      !database ||
      database.length > 64 ||
      !database.isWellFormed() ||
      database.includes('\0') ||
      !identifier(user)
    )
      return false
    const role = lower(user)
    const schema = lower(database)
    if (engine === 'postgresql') {
      return (
        Buffer.byteLength(database, 'utf8') <= 63 &&
        user.length <= 63 &&
        host === null &&
        !role.startsWith('pg_') &&
        role !== 'postgres' &&
        !['postgres', 'template0', 'template1'].includes(schema)
      )
    }
    return (
      [...database].length <= 64 &&
      user.length <= 32 &&
      host !== null &&
      (host === '%' ||
        (!host.includes('%') && isIP(host) !== 0) ||
        (host.length <= 255 && host.split('.').every(identifier))) &&
      role !== 'root' &&
      !role.startsWith('mysql.') &&
      !['mysql', 'sys', 'information_schema', 'performance_schema'].includes(schema)
    )
  })
const payload = z.strictObject({
  name: text(80).refine(
    (value) =>
      value.length > 0 && !/^[\p{White_Space}\uFEFF]|[\p{White_Space}\uFEFF]$/u.test(value),
  ),
  target,
  sql: text(32768).refine((value) => /[^\p{White_Space}\uFEFF]/u.test(value)),
})

function key() {
  const master = process.env.CONNECTION_ENCRYPTION_KEY ?? ''
  if (!/^[0-9a-f]{64}$/iu.test(master)) throw new Error('Missing key')
  return Buffer.from(
    hkdfSync(
      'sha256',
      Buffer.from(master, 'hex'),
      'dbmason:query-library:v1',
      'query-item-encryption',
      32,
    ),
  )
}

function decode(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/u.test(value))
    throw new Error('Invalid envelope')
  const bytes = Buffer.from(value, 'base64url')
  if (bytes.toString('base64url') !== value) throw new Error('Invalid envelope')
  return bytes
}

function verify(row, secret) {
  try {
    const [version, iv, tag, data, extra] = row.envelope.split('.')
    if (version !== 'v1' || extra !== undefined) throw new Error('Invalid envelope')
    const nonce = decode(iv)
    const authentication = decode(tag)
    if (nonce.length !== 12 || authentication.length !== 16) throw new Error('Invalid envelope')
    const decipher = createDecipheriv('aes-256-gcm', secret, nonce)
    decipher.setAAD(
      Buffer.from(`dbmason:query-library:v1:${row.kind}:${row.owner_id}:${row.id}:${row.version}`),
    )
    decipher.setAuthTag(authentication)
    const decrypted = Buffer.concat([decipher.update(decode(data)), decipher.final()])
    payload.parse(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(decrypted)))
  } catch {
    throw new Error('Invalid private query envelope')
  }
}

export function verifyQueryItems(db) {
  const statement = db.prepare('SELECT id,owner_id,kind,version,envelope FROM query_items')
  statement.setReadBigInts(true)
  let secret
  for (const row of statement.iterate()) {
    secret ??= key()
    verify(row, secret)
  }
}
