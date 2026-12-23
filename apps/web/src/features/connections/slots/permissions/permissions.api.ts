import { z } from 'zod'
import { call, type Saved } from '../../connections.api'
const change = z.strictObject({
  user: z.string(),
  host: z.string().nullable(),
  database: z.string(),
  schema: z.string().nullable(),
  table: z.string(),
  operation: z.enum(['grant', 'revoke']),
  right: z.enum(['SELECT', 'INSERT', 'UPDATE', 'DELETE']),
})
const list = z.array(z.string().max(256)).max(32)
const result = z.strictObject({
  status: z.enum(['preview', 'validated', 'noop']),
  change,
  current: list,
  added: list,
  removed: list,
  preserved: list,
  broader: list,
  dependencies: list,
  warnings: list,
  reason: z.string(),
  proof: z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .nullable(),
})
export type GrantPlan = z.infer<typeof result>
export async function reviewGrant(
  row: Saved,
  input: unknown,
  confirm: string | null,
  signal: AbortSignal,
) {
  const target = change.parse(input)
  const connection = { id: row.id, revision: row.revision }
  const reply = result.parse(
    await call({ action: 'grantPlan', connection, change: target, confirm }, signal),
  )
  if (
    JSON.stringify(reply.change) !== JSON.stringify(target) ||
    (reply.status === 'preview') !== (reply.proof !== null) ||
    (reply.status === 'validated') !== (confirm !== null)
  )
    throw new Error('Invalid review')
  return reply
}
const scopedInput = z.strictObject({
  database: z.string(),
  user: z.string(),
  steps: z
    .array(
      z.strictObject({
        scope: z.enum([
          'database',
          'schema',
          'table',
          'sequence',
          'futureTables',
          'futureSequences',
        ]),
        schema: z.string(),
        object: z.string(),
        creator: z.string(),
        operation: z.enum(['grant', 'revoke']),
        right: z.enum(['CREATE', 'CONNECT', 'USAGE', 'SELECT', 'INSERT', 'UPDATE', 'DELETE']),
      }),
    )
    .min(1)
    .max(12),
})
const scopedResult = z.strictObject({
  status: z.enum(['preview', 'noop', 'verified', 'partial', 'uncertain']),
  create: z.boolean(),
  proof: z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .nullable(),
  rows: z
    .array(
      z.strictObject({
        direct: z.boolean().nullable(),
        public: z.boolean().nullable(),
        outcome: z.enum(['pending', 'skipped', 'applied', 'outstanding', 'unknown']),
      }),
    )
    .min(1)
    .max(12),
})
export type Batch = z.infer<typeof scopedInput>
export type Report = z.infer<typeof scopedResult>
export async function scopedGrants(
  row: Saved,
  input: unknown,
  confirm: string | null,
  allowCreate: boolean,
  signal: AbortSignal,
) {
  const target = scopedInput.parse(input)
  const connection = { id: row.id, revision: row.revision }
  const reply = scopedResult.parse(
    await call({ action: 'postgresGrants', connection, ...target, confirm, allowCreate }, signal),
  )
  const create = target.steps.some(
    (s) => s.scope === 'database' && s.operation === 'grant' && s.right === 'CREATE',
  )
  if (
    reply.rows.length !== target.steps.length ||
    reply.create !== create ||
    (reply.status === 'preview') !== (reply.proof !== null) ||
    (confirm === null) !== ['preview', 'noop'].includes(reply.status)
  )
    throw new Error('Invalid report')
  return reply
}
