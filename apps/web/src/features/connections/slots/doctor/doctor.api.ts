import { z } from 'zod'
import { call, copy, type Saved } from '../../connections.api'
export { copy }
const status = z.enum(['passed', 'failed', 'skipped', 'unknown'])
const checks = z.strictObject({
  issue: z.enum([
    '',
    'login',
    'host',
    'identity',
    'missing',
    'denied',
    'metadata',
    'timeout',
    'unavailable',
    'tls',
    'resolution',
  ]),
  policy: status,
  reachable: status,
  certificate: status,
  login: status,
  database: status,
  identity: status,
  metadata: status,
  schema: status,
  usage: status,
  createSchema: status,
  createTable: status,
  sequence: status,
  writable: status,
  alter: status,
  insert: status,
  index: status,
  migration: status,
})
const response = z.strictObject({ engine: z.enum(['postgresql', 'mysql']), checks })
export type Checks = z.infer<typeof checks>
export async function inspect(row: Saved, data: FormData, signal: AbortSignal) {
  const get = (key: string) => String(data.get(key) ?? '')
  const login =
    get('mode') === 'application' ? { user: get('user'), password: get('password') } : null
  const command = {
    action: 'doctor',
    connection: { id: row.id, revision: row.revision },
    database: get('database'),
    schema: get('schema') || null,
    sequence: get('sequence') || null,
    host: get('host') || null,
    login,
  }
  const reply = response.parse(await call(command, signal))
  if (reply.engine !== row.engine) throw new Error('Wrong engine')
  return reply.checks
}
