import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { protect } from '../identity/fixture.mjs'
import { seedPages as postgres } from '../postgres/pages.mjs'
import { seedPages as mysql } from '../mysql/pages.mjs'

export async function pages(fixture, context, read) {
  const marker = randomBytes(26).toString('hex')
  protect(marker)
  const fields = Array.from({ length: 40 }, (_, i) => 'field_' + i)
  const seed = fixture.engine === 'mysql' ? mysql : postgres
  const revoke = seed(fixture, context.sql, fields, marker)
  const schema = context.schema
  const table = 'page_items'
  const page = {
    kind: 'page',
    schema,
    table,
    columns: ['id', 'label'],
    describe: false,
    limit: 50,
    offset: 0,
  }
  for (const relation of [table, 'page_view']) {
    const op = { ...page, table: relation }
    const first = await read(op)
    assert.equal(first.rows.length, 50)
    assert.equal(first.page.more, true)
    assert.deepEqual(first.columns, ['id', 'label'])
    assert.deepEqual(first.page.choices, [])
    assert.ok(first.rows.every((r) => r.length === 2))
    assert.equal(first.page.key, relation === table ? 'id' : null)
    const last = await read({ ...op, offset: 5000 })
    assert.equal(last.rows.length, 3)
    assert.equal(last.page.more, false)
    if (relation === table) assert.deepEqual(last.rows[2], ['5003', 'entry_5003'])
  }
  const data = await read({
    ...page,
    columns: ['id', 'nullable_value', 'body', 'payload'],
    limit: 1,
    describe: true,
  })
  assert.deepEqual(data.page.choices, ['id', 'label', 'nullable_value', 'payload', 'body'])
  assert.equal(data.rows[0][1], null)
  assert.deepEqual(data.page.clipped, [2, 3])
  assert.equal(data.rows[0][2].length, 1024)
  assert.ok(data.truncated)
  const end = await read({ ...page, columns: ['id', 'payload'], offset: 5002 })
  assert.ok(end.truncated && !end.page.more)
  assert.deepEqual(end.page.clipped, [1])
  const wide = { ...page, table: 'wide_items', columns: [], limit: 200, describe: true }
  const large = await read(wide)
  assert.equal(large.columns.length, 32)
  assert.equal(large.page.choices.length, 40)
  assert.ok(large.page.more && large.rows.length > 0 && large.rows.length < 110)
  assert.ok(large.page.clipped.length === large.rows.length * 32)
  const small = await read({ ...wide, columns: ['field_39'], describe: false })
  assert.equal(small.rows.length, 110)
  assert.ok(!small.page.more)
  assert.deepEqual(small.columns, ['field_39'])
  assert.deepEqual(small.page.choices, [])
  for (const change of [
    { columns: ['label', 'label'] },
    { columns: [''] },
    { limit: 0 },
    { limit: 201 },
    { offset: 100001 },
    { columns: fields },
  ]) {
    await read({ ...page, ...change }, 400)
  }
  await read({ ...page, columns: ['notes'] }, 403)
  await read({ ...page, columns: ['id, notes'] }, 403)
  const cell = { kind: 'cell', schema, table, column: 'body', key: 'id', value: '1', start: 0 }
  const text = await read(cell)
  assert.deepEqual(text.columns, ['body'])
  assert.ok(text.truncated && !text.page.more)
  assert.equal(text.rows[0][0], 'a'.repeat(32768))
  assert.equal((await read({ ...cell, start: 32768 })).rows[0][0], 'b'.repeat(32768))
  assert.ok((await read({ ...cell, start: 98304 })).truncated)
  assert.deepEqual((await read({ ...cell, column: 'nullable_value' })).rows, [[null]])
  for (const change of [{ value: '1 OR true' }, { value: '01' }, { start: 7 }, { start: 131072 }])
    await read({ ...cell, ...change }, 400)
  for (const change of [
    { column: 'notes' },
    { key: 'label' },
    { table: 'page_view', column: 'label' },
    { table: 'two_keys' },
    { value: '9000' },
  ])
    await read({ ...cell, ...change }, 403)
  const json = await read({ ...cell, column: 'payload' })
  assert.equal(JSON.parse(json.rows[0][0]).message.length, 1500)
  revoke()
  await read({ ...cell, column: 'payload' }, 403)
  console.log(
    fixture.engine + ' page limits, views, clipped rows, stable cell access and revocation passed.',
  )
}
