import assert from 'node:assert/strict'
import { client } from './client.mjs'
import { column, field, preview, reportFixture } from './reportFixture.mjs'
import { streamedReports } from './reportStream.mjs'

function compare(result) {
  assert.deepEqual(result.columns, [
    'day(s1.day)',
    'count(s1.id)',
    'sum(s1.amount)',
    'count(s2.id)',
  ])
  const byDay = new Map(
    result.rows.map(([day, count, sum, matches]) => [
      day,
      [Number(count), Number(sum), Number(matches)],
    ]),
  )
  assert.equal(byDay.size, 3)
  assert.deepEqual(byDay.get('2025-01-01'), [4, 20, 4])
  assert.deepEqual(byDay.get('2025-01-02'), [2, 25.5, 1])
  assert.deepEqual(byDay.get(null), [1, 3, 0])
}

async function data(read, operation) {
  const result = await read(operation)
  assert.equal(result.truncated, false)
  compare(result)
  const filtered = await read({
    ...operation,
    filters: [{ field: column(0, 'amount'), op: 'gte', value: '20' }],
  })
  assert.equal(filtered.rows.length, 1)
  assert.deepEqual(
    filtered.rows[0].map((value, index) => (index === 0 ? value : Number(value))),
    ['2025-01-02', 1, 20.5, 1],
  )
  const nulls = await read({
    ...operation,
    filters: [{ field: column(0, 'amount'), op: 'isNull', value: null }],
  })
  assert.equal(nulls.rows.length, 1)
  assert.equal(nulls.rows[0][2], null)
  assert.equal(Number(nulls.rows[0][1]), 2)
  const bounded = await read({ ...operation, limit: 1 })
  assert.equal(bounded.rows.length, 1)
  assert.equal(bounded.truncated, true)
  const inner = await read({ ...operation, joins: [{ ...operation.joins[0], kind: 'inner' }] })
  assert.equal(inner.rows.length, 2)
  assert.equal(inner.rows.find(([day]) => day === '2025-01-02')[1], '1')
  const empty = await read({
    ...operation,
    filters: [{ field: column(0, 'id'), op: 'eq', value: '999' }],
  })
  assert.deepEqual(empty.rows, [])
  assert.equal(empty.truncated, false)
}

async function denied(read, viewer, operation, sql, fixture) {
  await viewer(operation, 403)
  const badField = (name) => ({ ...operation, fields: [field('value', 0, name)] })
  await read(badField('private_note'), 403)
  await read(badField('ungranted'), 403)
  await read(
    { ...operation, filters: [{ field: column(0, 'ungranted'), op: 'eq', value: '11' }] },
    403,
  )
  await read({ ...operation, fields: [field('count', 0, 'ungranted')] }, 403)
  await read(
    {
      ...operation,
      joins: [{ kind: 'left', left: column(0, 'ungranted'), right: column(1, 'customer_id') }],
    },
    403,
  )
  await read(
    {
      ...operation,
      sources: [{ schema: sql.schema, table: 'private_items' }, operation.sources[1]],
    },
    403,
  )
  const system = fixture.engine === 'postgresql' ? 'pg_catalog' : 'mysql'
  await read(
    { ...operation, sources: [{ ...operation.sources[0], schema: system }, operation.sources[1]] },
    403,
  )
  await read(
    {
      ...operation,
      sources: [{ ...operation.sources[0], connection: { id: 'another' } }, operation.sources[1]],
    },
    400,
  )
  await read({ ...operation, joins: [{ ...operation.joins[0], right: column(0, 'id') }] }, 400)
  await read({ ...operation, fields: [field('average', 0, 'amount')] }, 400)
  await read({ ...operation, fields: [field('sum', 0, 'day')] }, 400)
  await read(
    { ...operation, filters: [{ field: column(0, 'amount'), op: 'eq', value: '1 OR 1=1' }] },
    400,
  )
  await read({ ...operation, limit: 101 }, 400)
}

export async function reports(context, sql, read) {
  const { fixture, record, sessions, db } = context
  const seed = reportFixture(fixture, sql)
  const operation = preview(seed.sources)
  const source = seed.sources[0]
  const discovered = await read({ kind: 'reportFields', ...source })
  assert.deepEqual(discovered.columns, ['column', 'type'])
  assert.deepEqual(
    new Map(discovered.rows),
    new Map([
      ['id', 'number'],
      ['day', 'date'],
      ['amount', 'number'],
      ['customer_id', 'number'],
    ]),
  )
  assert.equal(discovered.truncated, false)
  const viewer = client(fixture, record, sessions[3])
  await viewer({ kind: 'reportFields', ...source }, 403)
  await data(read, operation)
  await denied(read, viewer, operation, sql, fixture)
  try {
    seed.revoke()
    await read(operation, 403)
  } finally {
    seed.restore()
  }
  try {
    seed.revokeJoin()
    await read(operation, 403)
  } finally {
    seed.restoreJoin()
  }
  try {
    seed.revokeFilter()
    await read(
      {
        ...operation,
        fields: [field('count', 0, 'id')],
        filters: [{ field: column(0, 'amount'), op: 'gte', value: '10' }],
      },
      403,
    )
  } finally {
    seed.restoreFilter()
  }
  await streamedReports(context, sql, seed, operation, compare)
  assert.equal(seed.unchanged(), '5')
  const audit = db
    .prepare(
      "SELECT action,target,message,outcome FROM audit_events WHERE action IN ('workspace.report','workspace.reportFields')",
    )
    .all()
  assert.ok(
    audit.some((event) => event.action === 'workspace.report' && event.outcome === 'succeeded'),
  )
  assert.ok(
    audit.some(
      (event) => event.action === 'workspace.reportFields' && event.outcome === 'succeeded',
    ),
  )
  assert.ok(!JSON.stringify(audit).includes('report_orders'))
  assert.ok(!JSON.stringify(audit).includes('1 OR 1=1'))
  assert.equal(db.prepare("SELECT count(*) n FROM query_items WHERE kind='history'").get().n, 0)
  console.log(
    fixture.engine +
      ' typed reports, daily totals, nulls, duplicate joins, scoped grants, cancellation and cleanup passed.',
  )
}
