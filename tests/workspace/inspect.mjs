import assert from 'node:assert/strict'
import { seed as postgres } from '../postgres/inspector.mjs'
import { seed as mysql } from '../mysql/inspector.mjs'
export async function inspector(fixture, ctx, read) {
  const pg = fixture.engine === 'postgresql'
  const grants = (pg ? postgres : mysql)(fixture, ctx.sql)
  const schema = ctx.schema
  const table = 'route map'
  const inspect = (name = table, space = schema) =>
    read({ kind: 'inspect', schema: space, table: name })
  const result = await inspect()
  assert.doesNotMatch(
    JSON.stringify(result),
    /never_return_literal|private_no|internal_code|withheld|limited_index|across/,
  )
  assert.equal(result.rows.find((row) => row[0] === 'memo')[4], 'Set (hidden)')
  const { links, indexes, linksIncomplete, indexesIncomplete } = result.inspection
  assert.ok(linksIncomplete && indexesIncomplete)
  assert.equal(links.length, 2)
  assert.deepEqual(indexes.find((i) => i.name === 'route_parts').fields, ['area', 'to_no'])
  assert.deepEqual(indexes.find((i) => i.name === 'route_parts').included, pg ? ['memo'] : [])
  const dest = pg ? 'Route "Data"' : schema
  const parent = (await inspect('city list', dest)).inspection
  assert.deepEqual(parent.indexes.find((i) => i.kind === 'Primary key').fields, ['zone', 'city no'])
  assert.ok(
    parent.indexes.some((i) => i.kind.startsWith('Unique') && i.fields.join() === 'city,zone'),
  )
  const view = (await inspect('activity_view')).inspection
  assert.equal(view.kind, 'View')
  assert.deepEqual(view.indexes, [])
  assert.equal(view.indexesIncomplete, false)
  const related = (relation, status = 200, offset = 0) =>
    read({ kind: 'related', schema, table, relation, offset }, status)
  for (const [name, field, row] of [
    ['depart', 'from no', ['1', '7', 'North']],
    ['arrive', 'to_no', ['1', '8', 'West']],
  ]) {
    const link = links.find((l) => l.name === name)
    assert.deepEqual(link.source, ['area', field])
    assert.deepEqual(link.target, ['zone', 'city no'])
    assert.equal(link.schema, dest)
    assert.equal(link.table, 'city list')
    const result = await related(link.id)
    assert.deepEqual(result.rows, [row])
    const op = {
      kind: 'confirm',
      schema,
      table,
      relation: link.id,
      columns: result.columns,
      values: row,
      clipped: [],
    }
    assert.deepEqual(await read(op), { columns: [], rows: [], truncated: false })
    await read({ ...op, relation: links.find((other) => other.id !== link.id).id }, 403)
  }
  await related('0'.repeat(32), 403)
  await related(links[0].id, 400, 100001)
  const simple = await inspect('read_links')
  assert.doesNotMatch(JSON.stringify(simple), /hidden_parent/)
  assert.equal(simple.inspection.links.length, 1)
  const page = {
    kind: 'related',
    schema,
    table: 'read_links',
    relation: simple.inspection.links[0].id,
    offset: 0,
  }
  const first = await read(page)
  assert.ok(first.rows.length === 50 && first.page.more)
  const last = await read({ ...page, offset: 50 })
  assert.deepEqual(last.rows, [['51']])
  assert.equal(last.page.more, false)
  await read({ ...page, table }, 403)
  grants.revoke()
  try {
    await related(links[0].id, 403)
    const denied = await inspect()
    assert.doesNotMatch(JSON.stringify(denied), /city list|city no|North|South|West/)
    assert.ok(denied.inspection.linksIncomplete)
    assert.deepEqual(denied.inspection.links, [])
    assert.deepEqual((await read({ kind: 'relationships', schema, table })).rows, [])
  } finally {
    grants.restore()
  }
  console.log(
    fixture.engine + ' structure, composite references, scoped access and revocation passed.',
  )
}
