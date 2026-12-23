import assert from 'node:assert/strict'
import { seed as postgres } from '../postgres/activity.mjs'
import { seed as mysql } from '../mysql/activity.mjs'

const rows = `
 (2,1,'run','2024-02-29 05:29:59.999999','2024-02-28',2,'hidden','a'),
 (1,2,'run','2024-02-29 05:30:00','2024-02-29',2,'hidden','b'),
 (2,3,'run','2024-03-01 05:29:59.999999','2024-02-29',2.0001,'hidden','c'),
 (1,4,'run','2024-03-01 05:30:00','2024-03-01',2.0001,'hidden','d'),
 (1,1,'walk','2024-02-29 05:30:00','2024-02-29',0.01,'hidden','e'),
 (1,3,NULL,'2024-02-29 06:30:00','2024-02-29',NULL,'hidden','f'),
 (2,2,'','2024-02-29 06:30:00','2024-02-29',NULL,'hidden','g'),
 (2,4,'50%_done','2024-02-29 06:30:00','2024-02-29',-8.05,'hidden','h')`
export function activity(fixture, sql) {
  return (fixture.engine === 'postgresql' ? postgres : mysql)(fixture, sql, rows)
}
export async function search(fixture, ctx, read) {
  const revoke = activity(fixture, ctx.sql)
  const base = {
    schema: ctx.schema,
    table: 'activity',
    columns: [],
    limit: 50,
    offset: 0,
    describe: true,
  }
  const request = (criteria = {}, page = {}, status = 200) =>
    read(
      {
        kind: 'search',
        page: { ...base, ...page },
        criteria: { filters: [], sort: [], after: [], ...criteria },
      },
      status,
    )
  const first = await request()
  const id = (name) => first.search.fields.find((f) => f.name === name).id
  const by = (name, direction = 'asc') => ({ field: id(name), direction })
  const test = (name, op, ...values) => ({ field: id(name), op, values })
  const ids = (data) => data.rows.map((row) => row[0] + row[1])
  const select = async (...filters) => ids(await request({ filters }))
  assert.equal(first.search.stable, true)
  assert.deepEqual(first.search.order, ['team ASC', 'seq ASC'])
  assert.ok(!JSON.stringify(first).includes('notes'))
  assert.ok(!JSON.stringify(first).includes('hidden'))
  const day = test('started_at', 'day', '2024-02-29')
  const run = test('exercise', 'eq', 'run')
  assert.deepEqual(await select(day, run), ['12', '23'])
  assert.deepEqual(await select(test('training_date', 'eq', '2024-02-29'), run), ['12', '23'])
  assert.deepEqual(
    await select(
      test('started_at', 'gte', '2024-02-29T00:00:00Z'),
      test('started_at', 'lt', '2024-03-01T00:00:00Z'),
      run,
    ),
    ['12', '23'],
  )
  assert.deepEqual(await select(day, run, test('score', 'between', '2.0001', '2.1')), ['23'])
  assert.deepEqual(await select(test('score', 'lt', '0')), ['24'])
  assert.deepEqual(await select(test('exercise', 'eq', '')), ['22'])
  assert.deepEqual(await select(test('exercise', 'isNull')), ['13'])
  assert.deepEqual(await select(test('exercise', 'contains', '%_')), ['24'])
  assert.deepEqual(await select(test('exercise', 'eq', "' OR true --")), [])
  assert.deepEqual(await select(test('score', 'isNull'), test('exercise', 'notNull')), ['22'])
  const ordered = [by('score', 'desc')]
  const expected = ['14', '23', '12', '21', '11', '24', '13', '22']
  assert.deepEqual(ids(await request({ sort: ordered })), expected)
  for (const sort of [ordered, [by('started_at'), by('score', 'desc')], [by('exercise')]]) {
    const total = ids(await request({ sort }))
    const seen = []
    let after = []
    do {
      const result = await request({ sort, after }, { limit: 1, offset: seen.length })
      seen.push(...ids(result))
      after = result.search.after
      assert.equal(after.length > 0, result.page.more)
      assert.ok(seen.length <= 8)
    } while (after.length)
    assert.deepEqual(seen, total)
  }
  const anchor = await request({ sort: ordered }, { limit: 2 })
  const continued = await request(
    { sort: ordered, after: anchor.search.after },
    { limit: 2, offset: 7 },
  )
  assert.deepEqual(ids(continued), expected.slice(2, 4))
  await request(
    { sort: ordered, after: anchor.search.after },
    { limit: 2, offset: 2, columns: [id('team')] },
    400,
  )
  await request({ sort: ordered, after: ['bad', '1', '1'] }, { offset: 2 }, 400)
  await request({}, { columns: ['exercise'] }, 403)
  const subset = await request({ sort: ordered }, { columns: [id('exercise')], limit: 1 })
  assert.deepEqual(subset.columns, ['exercise'])
  assert.deepEqual(subset.search.after, [])
  const view = await request({}, { table: 'activity_view', limit: 1 })
  assert.equal(view.search.stable, false)
  assert.deepEqual(view.search.after, [])
  assert.equal((await request({}, { table: 'two_keys' })).search.stable, false)
  for (const criteria of [
    { sort: [by('score', 'sideways')] },
    { sort: [by('team'), by('team')] },
    { filters: [day, day, day, day, day, day, day] },
    { filters: [test('exercise', 'day', '2024-02-29')] },
    { filters: [test('started_at', 'day', '2023-02-29')] },
    { filters: [test('started_at', 'eq', '2024-02-29T24:00:00Z')] },
    { filters: [test('score', 'gt', '1e99')] },
    { filters: [test('score', 'contains', '1')] },
    { filters: [test('score', 'raw', '1')] },
    { filters: [test('exercise', 'eq', 'x'.repeat(257))] },
    { after: ['1'] },
    { count: true },
  ])
    await request(criteria, { offset: 1 }, 400)
  for (const field of ['notes', 'exercise', 'x OR 1', '0'.repeat(32)]) {
    await request({ sort: [{ field, direction: 'asc' }] }, {}, 403)
    await request({ filters: [{ field, op: 'isNull', values: [] }] }, {}, 403)
  }
  revoke()
  await request({ filters: [test('temporary_flag', 'eq', 'a')] }, {}, 403)
  await request({ sort: [by('temporary_flag')] }, {}, 403)
  assert.ok(!(await request()).search.fields.some((f) => f.name === 'temporary_flag'))
  console.log(
    fixture.engine + ' UTC boundaries, typed filters, compound cursors and denied fields passed.',
  )
}
