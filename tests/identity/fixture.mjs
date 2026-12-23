import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { randomBytes, pbkdf2Sync } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { setTimeout as delay } from 'node:timers/promises'
import { migrate } from '../../scripts/control-store/migrate.mjs'
import { installLegacy } from '../../scripts/control-store/source.mjs'
import { generateTotpSecret } from '../../src/auth/two-factor/totp.ts'
import { encryptTotpSecret, hashRecoveryCode } from '../../src/auth/two-factor/vault.ts'

export const origin = 'http://127.0.0.1:39150'
export const endpoint = origin + '/api/v1/identity'
const random = () => randomBytes(32).toString('hex')
export const password = random()
export const key = random()
export const secret = generateTotpSecret()
export const recovery = randomBytes(10).toString('hex').toUpperCase()
const sensitive = [password, key, secret, recovery, process.env.CONNECTION_ENCRYPTION_KEY]
export function protect(...values) {
  sensitive.push(...values)
}
export function redacted(text) {
  assert.ok(
    sensitive.every((value) => value && !text.includes(value)),
    'Sensitive account material exposed',
  )
}

async function legacy(source, seed) {
  const db = new DatabaseSync(source)
  try {
    await installLegacy(db, 4)
    for (const [index, role] of ['owner', 'admin', 'operator', 'viewer', 'viewer'].entries()) {
      const id = index + 1
      const salt = random()
      const [prefix, count, length] = [
        ['pbkdf2-sha256-v1:', 600000, 32],
        ['pbkdf2-sha256-100k-v1:', 100000, 32],
        ['', 25000, 512],
      ][index % 3]
      const hash = prefix + pbkdf2Sync(password, salt, count, length, 'sha256').toString('hex')
      protect(hash)
      db.prepare('INSERT INTO users (id,name,email,salt,hash) VALUES (?,?,?,?,?)').run(
        id,
        role,
        'user' + id + '@fixture.test',
        salt,
        hash,
      )
      db.prepare('INSERT INTO users_roles ("order",parent_id,value) VALUES (1,?,?)').run(id, role)
    }
    seed?.(db)
    const envelope = encryptTotpSecret('user:5', secret)
    const digest = hashRecoveryCode(recovery)
    protect(envelope, digest)
    db.prepare(
      'UPDATE users SET two_factor_enabled=1,two_factor_secret=?,two_factor_recovery_code_hashes=? WHERE id=5',
    ).run(envelope, JSON.stringify([digest]))
  } finally {
    db.close()
  }
}

export async function run(binary, targets, fresh, verify, seed) {
  const folder = mkdtempSync(join(tmpdir(), 'dbmason-account-'))
  const output = join(folder, 'candidate')
  const source = join(folder, 'previous.sqlite')
  const file = join(output, 'control.sqlite')
  let server
  let db
  let logs = ''
  try {
    if (!fresh) await legacy(source, seed)
    await migrate(fresh ? { fresh, output } : { source, output })
    db = new DatabaseSync(file, { readOnly: true })
    const env = {
      ...targets,
      DBMASON_CONTROL_STORE: file,
      CONNECTION_ENCRYPTION_KEY: process.env.CONNECTION_ENCRYPTION_KEY,
    }
    delete env.DBMASON_LAUNCH_KEY
    if (fresh) env.DBMASON_SETUP_KEY = key
    if (!fresh) {
      const failed = spawnSync(binary, [], {
        env: { ...env, CONNECTION_ENCRYPTION_KEY: random() },
        timeout: 3000,
        encoding: 'utf8',
      })
      assert.equal(failed.status, 1)
      redacted(failed.stdout + failed.stderr)
    }
    server = spawn(binary, [], { env, stdio: ['ignore', 'pipe', 'pipe'] })
    for (const pipe of [server.stdout, server.stderr])
      pipe.on('data', (chunk) => {
        logs += chunk
      })
    for (let i = 0; i < 80; i++) {
      await delay(50)
      assert.equal(server.exitCode, null)
      if (
        await fetch(endpoint)
          .then((r) => r.ok)
          .catch(() => false)
      )
        break
    }
    await verify(db, file, server.pid, () => logs)
  } finally {
    if (server && server.exitCode === null && server.signalCode === null) {
      const closed = once(server, 'close')
      server.kill()
      await closed
    }
    db?.close()
    rmSync(folder, { recursive: true, force: true })
    redacted(logs)
  }
}
