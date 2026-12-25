import { createHash } from 'node:crypto'
import { confirmation, policy, snapshot, steps } from './contract.mjs'
import { change, checkNamespace, dependencies } from './model.mjs'
import { postgres } from './postgresql.mjs'
import { mysql } from './mysql.mjs'

const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
function fingerprint({ header, objects }) {
  const rows = objects.map((item) => JSON.stringify(item)).sort()
  return hash([{ ...header, count: rows.length }, rows])
}
export function review(capture, requested, permissions, proof) {
  const state = snapshot(capture)
  const rules = policy.parse(permissions)
  const { header } = state
  const pg = header.engine === 'postgresql'
  if (
    ['schema', 'database', 'engine'].some((key) => header[key] !== rules[key]) ||
    (!pg && header.schema !== header.database)
  )
    throw new Error('Scope mismatch')
  checkNamespace(header.schema)
  const operations = steps.parse(requested)
  const before = fingerprint(state)
  const revision = hash([before, rules, operations])
  const supplied = proof === undefined ? undefined : confirmation.parse(proof)
  if (supplied && supplied.revision !== revision) throw new Error('Stale review')
  const graph = structuredClone(dependencies(state.objects))
  const required = []
  const checkpoints = [before]
  const changes = operations.map((step, i) => {
    const destructive = step.kind.startsWith('drop')
    if (destructive && !rules.allowDrop) throw new Error('Drop permission required')
    if (destructive) required.push([i + 1, step.kind, hash([revision, i])].join('/'))
    const sql = (pg ? postgres : mysql)(header.schema, step)
    change(state, step)
    checkpoints.push(fingerprint(state))
    return {
      step,
      sql: destructive && !supplied ? null : sql,
      lock: pg
        ? step.kind === 'createIndex'
          ? 'Share lock blocks writes during index build'
          : 'Plan for an exclusive lock and blocked readers and writers'
        : 'Metadata locks can wait for readers. A table rebuild can block writers.',
      recovery: destructive
        ? 'Restore lost data from the verified backup before resuming.'
        : 'Inspect the catalog before planning the remaining changes.',
    }
  })
  if (supplied && JSON.stringify(supplied.drops) !== JSON.stringify(required))
    throw new Error('An explicit confirmation is required for each drop')
  return {
    revision,
    graph,
    changes,
    checkpoints,
    required,
    status: supplied ? 'rechecked' : 'preview',
    recovery: pg
      ? 'Roll back an open transaction first. Verify committed changes against a new capture.'
      : 'DDL may commit each step independently. Inspect actual state before any retry.',
  }
}

export function inspect(before, requested, permissions, actual) {
  const { checkpoints, changes } = review(before, requested, permissions)
  const state = snapshot(actual)
  const observed = fingerprint(state)
  const matches = checkpoints.flatMap((value, i) => (value === observed ? [i] : []))
  const applied = matches.length === 1 ? matches[0] : null
  return {
    observed: state,
    applied,
    remaining: applied === null ? null : changes.slice(applied).map(({ step }) => step),
    status: applied === null ? 'unknown' : applied === changes.length ? 'complete' : 'incomplete',
  }
}
