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

export async function call(command: object, signal?: AbortSignal) {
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

const right = z.strictObject({
  scope: z.enum(['cluster', 'database', 'schema', 'relation', 'sequence']),
  privilege: z.string().max(16),
  effective: z.boolean(),
  grantable: z.boolean().nullable(),
  ownership: z.enum(['none', 'owner', 'inherited', 'switch']),
  sources: z
    .array(
      z.enum([
        'Role attribute',
        'Direct',
        'Direct grant option',
        'Owner ACL',
        'Inherited',
        'PUBLIC',
        'Superuser',
        'SET ROLE only',
        'Grant after SET ROLE',
      ]),
    )
    .max(9),
})
const report = z.strictObject({
  status: z.enum(['complete', 'partial', 'limit', 'unavailable']),
  rights: z.array(right).max(17),
})
export async function inspectPrivileges(row: Saved, fields: FormData, signal: AbortSignal) {
  const text = (name: string) => String(fields.get(name) ?? '')
  const target = {
    role: text('role'),
    database: text('database'),
    schema: text('schema'),
    relation: text('relation'),
    sequence: text('sequence'),
  }
  const result = await call({ action: 'privileges', connection: reference(row), ...target }, signal)
  return { ...report.parse(result), target }
}

const mysqlAccount = z.strictObject({
  inspector: z.string(),
  same: z.boolean(),
  locked: z.boolean(),
  expired: z.boolean(),
  global: z.string(),
  delegates: z.boolean(),
  dynamic: z.boolean(),
  dynamicGrant: z.boolean(),
  restricted: z.boolean(),
  roles: z.boolean(),
  adminOption: z.boolean(),
  defaultRole: z.boolean(),
  mandatory: z.boolean(),
  activateAll: z.boolean(),
  sessionRoles: z.boolean().nullable(),
  proxy: z.boolean(),
  proxyGrant: z.boolean(),
  proxied: z.boolean(),
})
const mysqlReport = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('unknown') }),
  z.strictObject({
    status: z.literal('observed'),
    account: mysqlAccount,
    database: z.strictObject({
      privileges: z.string(),
      wildcard: z.boolean(),
      grantable: z.boolean(),
    }),
    objects: z.strictObject({
      anyTable: z.boolean(),
      anyColumn: z.boolean(),
      anyRoutine: z.boolean(),
      table: z.string(),
      column: z.string(),
      routine: z.string(),
    }),
  }),
])
export async function inspectMysql(row: Saved, fields: FormData, signal: AbortSignal) {
  const value = (key: string) => String(fields.get(key) ?? '')
  const target = {
    user: value('user'),
    host: value('host'),
    database: value('database'),
    table: value('table'),
    column: value('column'),
    routine: value('routine'),
    routineType: value('routineType'),
  }
  const data = await call({ action: 'privileges', connection: reference(row), ...target }, signal)
  return { ...mysqlReport.parse(data), target }
}

const condition = z.strictObject({
  requirement: z.string(),
  met: z.boolean().nullable(),
  source: z.string(),
})
const decision = z.strictObject({
  decision: z.enum(['Allowed', 'Denied', 'Unknown']),
  identity: z.strictObject({ user: z.string(), host: z.string().nullable() }),
  operation: z.string(),
  evidence: z.array(condition).min(1).max(5),
  missing: z.array(z.string()).max(5),
  observedAt: z.number().int().nonnegative(),
  application: z.strictObject({ inspect: z.literal(true), manage: z.boolean() }),
})
export async function actionDecision(
  row: Saved,
  operation: string,
  fields: object,
  signal: AbortSignal,
) {
  const target = { ...fields, connection: reference(row) }
  const data = await call({ action: 'checkAction', operation, target }, signal)
  const result = decision.parse(data)
  if (result.operation !== operation) throw new Error('Mismatched action')
  return result
}
const matrixRow = decision.pick({ identity: true, observedAt: true }).extend({
  profile: z.enum(['Connect', 'Read', 'Write', 'Developer', 'Custom', 'Unknown']),
  reason: z.string(),
  cells: z
    .array(decision.pick({ operation: true, decision: true, missing: true, evidence: true }))
    .min(1)
    .max(11),
})
export async function matrix(row: Saved, accounts: object[], signal: AbortSignal) {
  const targets = accounts.map((account) => ({ ...account, connection: reference(row) }))
  const reply = await call({ action: 'matrix', targets }, signal)
  return z.strictObject({ rows: z.array(matrixRow).length(targets.length) }).parse(reply).rows
}
