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
