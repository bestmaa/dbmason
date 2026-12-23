import { z } from 'zod'

const role = z.enum(['owner', 'admin', 'operator', 'viewer'])
const member = z.strictObject({
  id: z.number().int(),
  name: z.string(),
  roles: z.array(role),
  email: z.string(),
  suspended: z.boolean(),
})
const actor = member.omit({ email: true, suspended: true }).extend({
  enrolled: z.boolean(),
  catalog: z.boolean(),
  manage: z.boolean(),
  canExport: z.boolean(),
})
const state = z.discriminatedUnion('mode', [
  z.strictObject({ mode: z.literal('pilot') }),
  z.strictObject({ mode: z.literal('account'), setup: z.boolean(), user: actor.nullable() }),
])
const result = z.union([
  z.strictObject({ signedIn: z.boolean() }),
  z.strictObject({ saved: z.literal(true) }),
  z.strictObject({ secret: z.string(), challenge: z.string() }),
  z.strictObject({ codes: z.array(z.string()).length(8) }),
  z.strictObject({ members: z.array(member), more: z.boolean() }),
])

export type Identity = z.infer<typeof state>
export type Member = z.infer<typeof member>
export const roles = role.options
const path = '/api/v1/identity'

export async function readIdentity(signal?: AbortSignal) {
  const response = await fetch(path, { signal: signal ?? null, cache: 'no-store' })
  if (!response.ok) throw new Error('Account unavailable')
  const data: unknown = await response.json()
  return state.parse(data)
}

export async function perform(command: Record<string, unknown>) {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
  })
  if (!response.ok) {
    if (response.status === 409) throw new Error('conflict')
    throw new Error('denied')
  }
  const data: unknown = await response.json()
  return result.parse(data)
}
