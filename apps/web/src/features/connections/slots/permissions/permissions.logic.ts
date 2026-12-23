import {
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
export type Batch = { user: string; host: string; database: string; steps: Delta[] }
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
  const { user, host, database, steps } = batch
  if (row.engine === 'mysql') {
    const changes = steps.map(({ scope, object, column, operation, right }) => ({
      scope,
      object,
      column,
      operation,
      right,
    }))
    return mysqlGrants(row, { user, host, database, steps: changes }, confirm, signal)
  }
  const changes = steps.map(({ scope, object, schema, creator, operation, right }) => ({
    scope,
    object,
    schema,
    creator,
    operation,
    right,
  }))
  return scopedGrants(row, { user, database, steps: changes }, confirm, allowCreate, signal)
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
