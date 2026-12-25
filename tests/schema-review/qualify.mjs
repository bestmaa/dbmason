import assert from 'node:assert/strict'
import { catalog as postgres } from '../../scripts/schema-review/postgresql.mjs'
import { catalog as mysql } from '../../scripts/schema-review/mysql.mjs'
import { inspect, review } from '../../scripts/schema-review/review.mjs'
import { isolated } from './fixture.mjs'

async function qualify(engine) {
  await isolated(engine, (sql) => {
    const pg = engine === 'postgresql'
    const rules = { engine, database: 'workshop', schema: 'workshop', allowDrop: false }
    const capture = () => sql(pg ? postgres : mysql)
    const before = capture()
    const table = 'items'
    const add = { kind: 'addColumn', table, name: 'score', type: 'integer' }
    const index = { kind: 'createIndex', table, name: 'items_score', columns: ['score'] }
    const steps = [add, index]
    const plan = review(before, steps, rules)
    assert.ok(plan.graph.some((edge) => edge.kind === 'view' && edge.name === 'parent_view'))
    const pair = plan.graph.find((edge) => edge.kind === 'foreignKey')
    assert.deepEqual(pair.columns, ['a', 'b'])
    assert.deepEqual(pair.references, ['a', 'b'])
    const drop = { kind: 'dropColumn', table, name: 'obsolete' }
    const privileged = { ...rules, allowDrop: true }
    assert.throws(() => review(before, [drop], rules), /permission/)
    assert.throws(
      () => review(before, [{ kind: 'dropTable', table: 'parent' }], privileged),
      /Dependent/,
    )
    assert.throws(
      () => review(before, [{ ...index, table: 'parent', columns: ['a', 'b'] }], rules),
      /Duplicate index/,
    )
    const owner = { kind: 'transferOwner', table, to: 'next_owner' }
    if (!pg) assert.throws(() => review(before, [owner], rules), /Unsupported MySQL/)
    const proof = { revision: plan.revision, drops: [] }
    sql('CREATE VIEW workshop.late_view AS SELECT id FROM workshop.items;')
    assert.throws(() => review(capture(), steps, rules, proof), /Stale review/)
    assert.equal(inspect(before, steps, rules, capture()).status, 'unknown')
    sql('DROP VIEW workshop.late_view;')
    const checked = review(capture(), steps, rules, proof)
    sql(checked.changes[0].sql + ';')
    const interrupted = inspect(before, steps, rules, capture())
    assert.equal(interrupted.applied, 1)
    assert.deepEqual(interrupted.remaining, [index])
    assert.throws(() => review(capture(), steps, rules, proof), /Stale review/)
    const resume = review(capture(), interrupted.remaining, rules)
    const fresh = review(capture(), interrupted.remaining, rules, {
      revision: resume.revision,
      drops: [],
    })
    sql(fresh.changes[0].sql + ';')
    assert.equal(inspect(before, steps, rules, capture()).status, 'complete')
    const start = capture()
    const destructive = review(start, [drop], privileged)
    assert.equal(destructive.changes[0].sql, null)
    assert.throws(
      () => review(start, [drop], privileged, { revision: destructive.revision, drops: [] }),
      /explicit/,
    )
    const confirmed = review(capture(), [drop], privileged, {
      revision: destructive.revision,
      drops: destructive.required,
    })
    assert.doesNotMatch(confirmed.changes[0].sql, /CASCADE/i)
    sql(confirmed.changes[0].sql + ';')
    assert.equal(inspect(start, [drop], privileged, capture()).status, 'complete')
    const design = [
      { kind: 'createTable', table: 'draft', columns: [{ name: 'code', type: 'integer' }] },
      { kind: 'addUnique', table: 'draft', name: 'draft_key', columns: ['code'] },
      { kind: 'renameTable', table: 'draft', to: 'records' },
    ]
    if (pg) design.push({ ...owner, table: 'records' })
    const original = capture()
    const preview = review(original, design, rules)
    const final = review(capture(), design, rules, { revision: preview.revision, drops: [] })
    for (const item of final.changes) sql(item.sql + ';')
    const report = inspect(original, design, rules, capture())
    assert.equal(report.status, 'complete')
    const ownerOf = (name) =>
      report.observed.objects.find((item) => item.kind === 'table' && item.table === name).owner
    assert.equal(ownerOf('records'), pg ? 'next_owner' : null)
    assert.equal(ownerOf('untouched'), pg ? 'postgres' : null)
    assert.equal(sql('SELECT id FROM workshop.untouched;'), '13')
    console.log(
      engine +
        ' dependency, stale preview, interrupted DDL, drop authority and unchanged scope checks passed.',
    )
  })
}
const results = await Promise.allSettled(['postgresql', 'mysql'].map(qualify))
for (const result of results) if (result.status === 'rejected') throw result.reason
