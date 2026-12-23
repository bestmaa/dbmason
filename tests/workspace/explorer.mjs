import assert from 'node:assert/strict'
export async function explore(read, viewer, fixture, tree) {
  const pg = fixture.engine === 'postgresql'
  const root = { kind: 'explore', level: 'databases', schema: '', search: '', offset: 0 }
  const schemas = { ...root, level: 'schemas' }
  const children = { ...root, level: 'relations', schema: pg ? tree.schema : '' }
  const target = pg ? {} : { database: tree.schema }
  const names = (data) => data.rows.map(([name]) => name)
  await viewer(root, 403)
  await read({ ...root, offset: 100001 }, 400)
  await read({ ...root, search: 'x'.repeat(129) }, 400)
  await read({ ...root, schema: 'irrelevant' }, 400)
  const databases = names(await read(root))
  assert.ok(databases.includes(fixture.database))
  assert.ok(!databases.includes('tree_denied'))
  if (pg) {
    assert.ok(databases.includes('tree_probe'))
    assert.equal(tree.idle(), '0')
    const visible = names(await read(schemas))
    assert.ok(
      visible.includes(tree.schema) &&
        visible.includes('empty_place') &&
        !visible.includes('denied_place'),
    )
    await read({ ...children, schema: 'denied_place' }, 403)
    const empty = { ...children, schema: 'empty_place' }
    assert.deepEqual((await read(empty)).rows, [])
    tree.revoke()
    await read(empty, 403)
  } else {
    assert.ok(databases.includes('treepeer') && databases.includes('tree_limited'))
    await read(schemas, 400)
    await read({ ...children, schema: 'treepeer' }, 400)
    tree.revoke()
    assert.ok(!names(await read(root)).includes('tree_limited'))
  }
  const page = (search = '', offset = 0) => read({ ...children, search, offset }, 200, target)
  const list = await page()
  assert.deepEqual(list.columns, ['name', 'kind'])
  assert.ok(list.rows.some(([name, kind]) => name === 'named_view' && kind === 'view'))
  const all = []
  for (const offset of [0, 100, 200]) {
    const data = await page('SAMPLE_', offset)
    assert.equal(data.truncated, offset < 200)
    assert.equal(data.rows.length, offset < 200 ? 100 : 5)
    all.push(...names(data))
  }
  assert.equal(new Set(all).size, 205)
  assert.deepEqual(names(await page('%._')), [tree.quoted])
  assert.deepEqual(names(await page('temporary_name')), ['temporary_name'])
  tree.change()
  assert.deepEqual(names(await page('temporary_name')), [])
  assert.deepEqual(names(await page('new_name')), ['new_name'])
  const rows = { kind: 'rows', schema: tree.schema, table: 'read_items', limit: 1, offset: 0 }
  assert.deepEqual((await read(rows, 200, target)).rows, [['731']])
  assert.deepEqual((await read({ ...rows, table: tree.quoted }, 200, target)).rows, [['13']])
  if (!pg) await read(rows, 403)
  const original = await read({ ...rows, schema: pg ? 'public' : fixture.database })
  assert.deepEqual(original.columns, ['id', 'label'])
  console.log(
    fixture.engine + ' restricted explorer, live refresh, quoted paths and paging passed.',
  )
}
