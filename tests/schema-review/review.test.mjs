import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inspect, review } from '../../scripts/schema-review/review.mjs'

const rules = { engine: 'postgresql', database: 'example', schema: 'workshop', allowDrop: false }
const capture = ({ engine, database, schema } = rules, objects = []) =>
  [
    { kind: 'scope', engine, database, schema, actor: 'reviewer', count: objects.length },
    ...objects,
  ]
    .map((row) => JSON.stringify(row))
    .join('\n')
const table = 'items'
const create = {
  kind: 'createTable',
  table,
  columns: [
    { name: 'id', type: 'integer' },
    { name: 'memo', type: 'text' },
  ],
}
const index = { kind: 'createIndex', table, name: 'items_id', columns: ['id'] }

test('bounded typed operations and protected namespaces', () => {
  for (const step of [
    { ...create, sql: 'DROP TABLE items' },
    { ...create, table: 'x; DROP TABLE items' },
    { ...create, columns: [{ name: 'id', type: 'text default now()' }] },
    { kind: 'execute' },
  ])
    assert.throws(() => review(capture(), [step], rules))
  for (const schema of [
    'public',
    'pg_catalog',
    'information_schema',
    'performance_schema',
    'mysql',
    'sys',
  ]) {
    const policy = { ...rules, schema }
    assert.throws(() => review(capture(policy), [create], policy), /Protected/)
  }
  assert.throws(() => review(capture(), [create], { ...rules, schema: 'other' }), /Scope/)
  assert.throws(
    () => review(capture().replace('"count":0', '"count":1'), [create], rules),
    /Incomplete/,
  )
  assert.throws(() => review(capture(), Array(13).fill(create), rules))
  assert.throws(
    () => review(capture(), [create, index, { ...index, name: 'other' }], rules),
    /Duplicate index/,
  )
})

test('one confirmation per drop bound to scope, order, policy and complete catalog', () => {
  const steps = [
    create,
    index,
    { kind: 'dropIndex', table, name: index.name },
    { kind: 'dropColumn', table, name: 'memo' },
  ]
  const policy = { ...rules, allowDrop: true }
  assert.throws(() => review(capture(), steps, rules), /permission/)
  const { revision, required, changes } = review(capture(), steps, policy)
  assert.deepEqual(
    changes.slice(2).map((item) => item.sql),
    [null, null],
  )
  assert.equal(required.length, 2)
  for (const drops of [[], required.slice(0, 1), required.toReversed(), [required[0], required[0]]])
    assert.throws(() => review(capture(), steps, policy, { revision, drops }), /confirmation/)
  const proof = { revision, drops: required }
  assert.throws(() => review(capture(), steps.slice(0, 2), policy, proof), /Stale/)
  assert.throws(() => review(capture(), steps, rules, proof), /Stale/)
  assert.ok(
    review(capture(), steps, policy, proof).changes.every(
      (item) => item.sql && !item.sql.includes('CASCADE'),
    ),
  )
  assert.equal(
    inspect(capture(), [create, { kind: 'dropTable', table }], policy, capture()).status,
    'unknown',
  )
})

test('engine-specific rename, table owner and uniqueness review', () => {
  const steps = [
    create,
    { kind: 'addUnique', table, name: 'items_key', columns: ['id'] },
    { kind: 'renameTable', table, to: 'entries' },
    { kind: 'transferOwner', table: 'entries', to: 'steward' },
    { kind: 'renameSchema', to: 'archive' },
  ]
  const { changes } = review(capture(), steps, rules)
  assert.match(changes[1].sql, /ADD CONSTRAINT "items_key" UNIQUE/)
  assert.match(changes[3].sql, /"workshop"."entries" OWNER TO "steward"/)
  assert.match(changes[4].sql, /ALTER SCHEMA "workshop" RENAME TO "archive"/)
  const policy = { ...rules, engine: 'mysql', database: rules.schema }
  assert.throws(() => review(capture(policy), steps, policy), /Unsupported MySQL/)
  assert.throws(() => review(capture(policy), [steps[4]], policy), /Unsupported MySQL/)
})
