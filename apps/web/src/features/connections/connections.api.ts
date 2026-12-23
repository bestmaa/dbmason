import { z } from 'zod'

const sslMode = z.enum(['verify-full', 'require', 'prefer', 'disable'])
const endpoint = z.strictObject({
  host: z.string(),
  port: z.number().int().positive().max(65535),
  sslMode,
})
export const Profile = z.strictObject({
  name: z.string().trim().min(1).max(80),
  engine: z.enum(['postgresql', 'mysql']),
  target: endpoint.extend({ username: z.string().min(1), database: z.string().min(1) }),
  external: endpoint.nullable(),
})
const record = Profile.pick({ engine: true, name: true }).extend({
  id: z.string(),
  revision: z.string(),
  environment: z.enum(['production', 'staging', 'development', 'test', 'unknown']),
  capabilities: z.strictObject({ read: z.boolean(), manage: z.boolean(), activity: z.boolean() }),
  target: Profile.shape.target.optional(),
  external: endpoint.nullable().optional(),
})
export type Saved = z.infer<typeof record>
export type Draft = z.infer<typeof Profile>
export const modes = sslMode.options

async function call(command: object, signal?: AbortSignal) {
  const response = await fetch('/api/v1/connections', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
    signal: signal ?? null,
  })
  if (response.status === 503) {
    const incomplete = z.strictObject({
      error: z.strictObject({
        code: z.literal('AUDIT_INCOMPLETE'),
        requestId: z.string().regex(/^[0-9a-f]{32}$/),
      }),
    })
    const parsed = incomplete.safeParse(await response.json().catch(() => null))
    if (parsed.success) throw new Error('audit/' + parsed.data.error.requestId)
  }
  if (!response.ok) throw new Error(String(response.status))
  const data: unknown = await response.json()
  return data
}
const reference = ({ id, revision }: Saved) => ({ id, revision })
export async function list(signal?: AbortSignal) {
  return z
    .strictObject({ connections: z.array(record), truncated: z.boolean() })
    .parse(await call({ action: 'list' }, signal))
}
export async function save(
  previous: Saved | undefined,
  profile: Draft,
  replacement: string | null,
) {
  const data = await call({
    action: 'save',
    previous: previous ? reference(previous) : null,
    profile,
    replacement,
  })
  return z.strictObject({ connection: record }).parse(data).connection
}
export async function remove(row: Saved) {
  z.strictObject({ deleted: z.literal(true), remoteServerChanged: z.literal(false) }).parse(
    await call({ action: 'remove', ...reference(row) }),
  )
}
export async function activity(row: Saved, signal: AbortSignal) {
  const count = z.number().int().nonnegative()
  return z
    .strictObject({ sessions: count, capacity: count, uptime: count })
    .parse(await call({ action: 'activity', ...reference(row) }, signal))
}
export async function check(row: Saved) {
  z.strictObject({ verified: z.literal(true) }).parse(
    await call({ action: 'check', ...reference(row) }),
  )
}
export async function principals(row: Saved) {
  return z
    .strictObject({ principals: z.array(z.string()) })
    .parse(await call({ action: 'principals', ...reference(row) })).principals
}
export function copy(text: string) {
  return navigator.clipboard.writeText(text)
}

const changeSchema = z.strictObject({
  kind: z.enum(['createDatabase', 'createLogin', 'enable', 'disable', 'rotate', 'dropLogin']),
  name: z.string(),
  host: z.string().nullable(),
  owner: z.string().nullable(),
  connect: z.array(z.string()),
})
const outcome = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('preview'), proof: z.string(), change: changeSchema }),
  z.strictObject({ status: z.literal('blocked'), dependencies: z.array(z.string()) }),
  z.strictObject({ status: z.literal('verified'), oneTimePassword: z.string().nullable() }),
])
export type Change = z.infer<typeof changeSchema>
export type Outcome = z.infer<typeof outcome>
export async function lifecycle(row: Saved, change: Change, confirm?: string) {
  return outcome.parse(
    await call({
      action: 'lifecycle',
      connection: reference(row),
      change,
      confirm: confirm ?? null,
    }),
  )
}
