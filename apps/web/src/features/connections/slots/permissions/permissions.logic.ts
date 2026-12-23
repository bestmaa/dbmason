import type { Translate } from '../../../../shared/capabilities/locale/locale.types'
import { z } from 'zod'
import {
  loadProfiles,
  schemas,
  type SchemaTarget,
  reviewGrant,
  scopedGrants,
  mysqlGrants,
  type MysqlBatch,
  type Batch as PgBatch,
  type GrantPlan,
} from './permissions.api'
import type { Saved } from '../../connections.logic'
export type { GrantPlan }
export function preview(row: Saved, form: HTMLFormElement, signal: AbortSignal) {
  const fields = new FormData(form)
  const name = (key: string) => String(fields.get(key) ?? '')
  const mysql = row.engine === 'mysql'
  return reviewGrant(
    row,
    {
      user: name('user'),
      host: mysql ? name('host') : null,
      database: name('database'),
      schema: mysql ? null : name('schema'),
      table: name('table'),
      operation: name('operation'),
      right: name('right'),
    },
    null,
    signal,
  )
}
export function recheck(row: Saved, plan: GrantPlan, signal: AbortSignal) {
  if (!plan.proof) throw new Error('Expired')
  return reviewGrant(row, plan.change, plan.proof, signal)
}
type PgStep = PgBatch['steps'][number]
type MysqlStep = MysqlBatch['steps'][number]
export type Scope = PgStep['scope'] | MysqlStep['scope']
export type Delta = {
  scope: Scope
  right: PgStep['right'] | MysqlStep['right']
  object: string
  column: string
  schema: string
  creator: string
  operation: 'grant' | 'revoke'
}
export type Binding = NonNullable<PgBatch['profile']>
export type Batch = {
  user: string
  host: string
  database: string
  steps: Delta[]
  profile?: Binding | undefined
}
export type Report = Awaited<ReturnType<typeof submitGrants>>
export const labels: Record<Scope, string> = {
  database: 'Database',
  schema: 'Schema',
  table: 'Table',
  sequence: 'Sequence',
  futureTables: 'Future tables',
  futureSequences: 'Future sequences',
  column: 'Column',
  procedure: 'Procedure',
  function: 'Function',
}
export function scopes(mysql: boolean): Scope[] {
  return mysql
    ? ['database', 'table', 'column', 'procedure', 'function']
    : ['database', 'schema', 'table', 'sequence', 'futureTables', 'futureSequences']
}
const choices: Record<Scope, [Delta['right'], ...Delta['right'][]]> = {
  database: ['CONNECT', 'CREATE'],
  schema: ['USAGE', 'CREATE'],
  table: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
  sequence: ['USAGE', 'SELECT', 'UPDATE'],
  futureTables: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
  futureSequences: ['USAGE', 'SELECT', 'UPDATE'],
  column: ['SELECT', 'INSERT', 'UPDATE'],
  procedure: ['EXECUTE'],
  function: ['EXECUTE'],
}
export function options(mysql: boolean, scope: Scope) {
  return choices[mysql && scope === 'database' ? 'table' : scope]
}
export function empty(mysql: boolean, scope: Scope = 'table'): Delta {
  return {
    scope,
    schema: mysql || scope === 'database' ? '' : 'public',
    object: '',
    column: '',
    creator: '',
    operation: 'grant',
    right: options(mysql, scope)[0],
  }
}
export function submitGrants(
  row: Saved,
  batch: Batch,
  confirm: string | null,
  allowCreate: boolean,
  signal: AbortSignal,
) {
  const { user, host, database, steps, profile } = batch
  if (row.engine === 'mysql') {
    const changes = steps.map(({ scope, object, column, operation, right }) => ({
      scope,
      object,
      column,
      operation,
      right,
    }))
    return mysqlGrants(row, { user, host, database, profile, steps: changes }, confirm, signal)
  }
  const changes = steps.map(({ scope, object, schema, creator, operation, right }) => ({
    scope,
    object,
    schema,
    creator,
    operation,
    right,
  }))
  return scopedGrants(
    row,
    { user, database, profile, steps: changes },
    confirm,
    allowCreate,
    signal,
  )
}
export type { SchemaResult, SchemaTarget, Namespace } from './permissions.api'
export async function querySchemas(
  row: Saved,
  database: string,
  after: string | null,
  create: SchemaTarget | null,
  confirm: string | null,
  signal: AbortSignal,
) {
  const response = await schemas(row, database, after, create, confirm, signal)
  if (response.status === 'listed' && !create && !confirm) return response
  if (response.status !== 'listed' && response.database === database && create) {
    const target = response.status === 'verified' ? response.schema : response.create
    if (
      (response.status === 'verified') === (confirm !== null) &&
      target.name === create.name &&
      target.owner === create.owner
    )
      return response
  }
  throw new Error('Invalid schema response')
}

const entry = z.strictObject({
  key: z.string().min(1),
  kind: z.enum(['migration', 'runtime', 'maintainer', 'connect', 'read', 'write', 'developer']),
  name: z.string(),
  revision: z.string().regex(/^[a-f0-9]{64}$/),
  rights: z
    .array(
      z.tuple([
        z.enum(['schema', 'database', 'table', 'sequence', 'futureTables', 'futureSequences']),
        z.enum([
          'SELECT',
          'INSERT',
          'UPDATE',
          'DELETE',
          'USAGE',
          'CREATE',
          'CONNECT',
          'ALTER',
          'INDEX',
        ]),
      ]),
    )
    .max(12),
})
export type Entry = z.infer<typeof entry>
const catalog = z.strictObject({
  version: z.literal(1),
  engine: z.enum(['postgresql', 'mysql']),
  profiles: z.array(entry).max(67),
  truncated: z.boolean(),
})
export async function profiles(row: Saved, signal: AbortSignal) {
  const list = catalog.parse(await loadProfiles(row, signal))
  if (list.engine !== row.engine) throw new Error('Wrong engine')
  return list
}
export function fromProfile(item: Entry, fields?: Binding) {
  const { key, revision, rights } = item
  const schema = rights.some(([s]) => s === 'schema') && key.startsWith('saved-') ? 'public' : ''
  const profile = fields ?? { key, revision, schema, table: '', sequence: '', creator: '' }
  const steps: Delta[] = []
  for (const [scope, right] of rights) {
    const future = scope.startsWith('future')
    if ((future && !profile.creator) || (scope === 'sequence' && !profile.sequence)) continue
    const object = scope === 'table' ? profile.table : scope === 'sequence' ? profile.sequence : ''
    steps.push({
      scope,
      right,
      operation: 'grant',
      object,
      column: '',
      schema: scope === 'database' ? '' : profile.schema,
      creator: future ? profile.creator : '',
    })
  }
  return { steps, profile }
}

export function evidenceLabel(t: Translate, label: string) {
  const matched =
    /^(cluster|database|schema|relation|sequence|Database|Table) (LOGIN|CONNECT|CREATE|USAGE|SELECT|INSERT|UPDATE|DELETE)$/.exec(
      label,
    )
  if (matched) return t('{scope} {right}', { scope: t(matched[1]!), right: matched[2]! })
  return t(label)
}

export function evidenceSource(t: Translate, source: string): string {
  const sequence =
    /^(USAGE available|UPDATE available|Neither privilege available|Sequence not visible or unsupported)\. USAGE from (.*?)\. UPDATE from (.*)$/.exec(
      source,
    )
  if (sequence) {
    return t('{reason}. USAGE from {usage}. UPDATE from {update}', {
      reason: t(sequence[1]!),
      usage: evidenceSource(t, sequence[2]!),
      update: evidenceSource(t, sequence[3]!),
    })
  }
  return source
    .split(', ')
    .map((part) => t(part))
    .join(', ')
}
