import { z } from 'zod'
import { call, type Saved } from '../../connections.api'
const proof = z.string().regex(/^[0-9a-f]{64}$/)
const operation = z.enum(['grant', 'revoke'])
const change = z.strictObject({
  user: z.string(),
  host: z.string().nullable(),
  database: z.string(),
  schema: z.string().nullable(),
  table: z.string(),
  operation,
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
  proof: proof.nullable(),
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
export function loadProfiles(row: Saved, signal: AbortSignal) {
  return call({ action: 'profiles', id: row.id, revision: row.revision }, signal)
}
const profile = z
  .strictObject({
    key: z.string(),
    revision: z.string(),
    schema: z.string(),
    table: z.string(),
    sequence: z.string(),
    creator: z.string(),
  })
  .optional()
const bounded = <T extends z.ZodType>(row: T) => z.array(row).min(1).max(12)
const scopedInput = z.strictObject({
  profile,
  database: z.string(),
  user: z.string(),
  steps: bounded(
    z.strictObject({
      scope: z.enum(['database', 'schema', 'table', 'sequence', 'futureTables', 'futureSequences']),
      schema: z.string(),
      object: z.string(),
      creator: z.string(),
      operation,
      right: z.enum(['CREATE', 'CONNECT', 'USAGE', 'SELECT', 'INSERT', 'UPDATE', 'DELETE']),
    }),
  ),
})
const batchStatus = z.enum(['preview', 'noop', 'verified', 'partial', 'uncertain'])
const scopedResult = z.strictObject({
  status: batchStatus,
  create: z.boolean(),
  proof: proof.nullable(),
  rows: bounded(
    z.strictObject({
      direct: z.boolean().nullable(),
      public: z.boolean().nullable(),
      outcome: z.enum(['pending', 'skipped', 'applied', 'outstanding', 'unknown']),
    }),
  ),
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

const mysqlInput = z.strictObject({
  profile,
  user: z.string(),
  host: z.string(),
  database: z.string(),
  steps: bounded(
    z.strictObject({
      scope: z.enum(['database', 'table', 'column', 'procedure', 'function']),
      object: z.string(),
      column: z.string(),
      operation,
      right: z.enum([
        'SELECT',
        'INSERT',
        'UPDATE',
        'DELETE',
        'EXECUTE',
        'CREATE',
        'ALTER',
        'INDEX',
      ]),
    }),
  ),
})
const mysqlResult = z.strictObject({
  status: batchStatus,
  proof: proof.nullable(),
  rows: bounded(
    z.strictObject({
      direct: z.boolean().nullable(),
      broader: z.boolean().nullable(),
      outcome: z.enum(['pending', 'applied', 'unchanged', 'remaining', 'unknown']),
    }),
  ),
})
export type MysqlBatch = z.infer<typeof mysqlInput>
export async function mysqlGrants(
  row: Saved,
  input: unknown,
  confirm: string | null,
  signal: AbortSignal,
) {
  const target = mysqlInput.parse(input)
  const connection = { id: row.id, revision: row.revision }
  const reply = mysqlResult.parse(
    await call({ action: 'mysqlGrants', connection, ...target, confirm }, signal),
  )
  if (
    reply.rows.length !== target.steps.length ||
    (reply.status === 'preview') !== (reply.proof !== null) ||
    (confirm === null) !== ['preview', 'noop'].includes(reply.status) ||
    reply.rows.some((r, i) => {
      const wanted = target.steps[i]?.operation === 'grant'
      if (r.outcome === 'unknown') return reply.status !== 'uncertain'
      if (r.direct === null || r.broader === null) return true
      if (r.outcome === 'pending') return reply.status !== 'preview' || r.direct === wanted
      if (r.outcome === 'remaining')
        return confirm === null || reply.status === 'verified' || r.direct === wanted
      return r.direct !== wanted || (r.outcome === 'applied' && confirm === null)
    }) ||
    (reply.status === 'uncertain') !== reply.rows.some((r) => r.outcome === 'unknown') ||
    (reply.status === 'partial' && !reply.rows.some((r) => r.outcome === 'remaining'))
  )
    throw new Error('Invalid grant result')
  return { ...reply, create: false }
}
const identifier = z.string().min(1).max(63)
const aclEntry = z.strictObject({
  role: identifier.nullable(),
  grantor: identifier,
  privilege: z.enum(['CREATE', 'USAGE']),
  grantable: z.boolean(),
})
const namespace = z.strictObject({
  name: identifier,
  owner: identifier,
  usage: z.boolean(),
  create: z.boolean(),
  acl: z.array(aclEntry).max(64).nullable(),
})
const schemaTarget = z.strictObject({ name: identifier, owner: identifier })
const schemaReply = z.discriminatedUnion('status', [
  z.strictObject({
    status: z.literal('listed'),
    canCreate: z.boolean(),
    schemas: z.array(namespace).max(25),
    truncated: z.boolean(),
  }),
  z.strictObject({
    status: z.literal('preview'),
    database: identifier,
    create: schemaTarget,
    ownerCanCreate: z.boolean(),
    ownerLogin: z.boolean(),
    proof,
  }),
  z.strictObject({
    status: z.literal('verified'),
    database: identifier,
    schema: namespace,
    ownerCanCreate: z.boolean(),
  }),
])
export type SchemaResult = z.infer<typeof schemaReply>
export type SchemaTarget = z.infer<typeof schemaTarget>
export type Namespace = z.infer<typeof namespace>
export async function schemas(
  row: Saved,
  database: string,
  after: string | null,
  create: SchemaTarget | null,
  confirm: string | null,
  signal: AbortSignal,
) {
  const connection = { id: row.id, revision: row.revision }
  return schemaReply.parse(
    await call({ action: 'schemas', connection, database, after, create, confirm }, signal),
  )
}
