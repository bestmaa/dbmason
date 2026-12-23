import { reviewGrant, type Batch, type GrantPlan } from './permissions.api'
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
export { scopedGrants, type Batch, type Report } from './permissions.api'
export type Delta = Batch['steps'][number]
export type Scope = Delta['scope']
export const choices: Record<Scope, [Delta['right'], ...Delta['right'][]]> = {
  database: ['CONNECT', 'CREATE'],
  schema: ['USAGE', 'CREATE'],
  table: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
  sequence: ['USAGE', 'SELECT', 'UPDATE'],
  futureTables: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
  futureSequences: ['USAGE', 'SELECT', 'UPDATE'],
}
export function empty(scope: Scope = 'table'): Delta {
  return {
    scope,
    schema: scope === 'database' ? '' : 'public',
    object: '',
    creator: '',
    operation: 'grant',
    right: choices[scope][0],
  }
}
