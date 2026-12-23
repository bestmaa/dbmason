import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { protect } from '../identity/fixture.mjs'
import { restricted as mysql } from '../mysql/visibility.mjs'
import { restricted as postgres } from '../postgres/visibility.mjs'

export async function visibility(fixture, context, other, read, second) {
  const marker = randomBytes(26).toString('hex')
  protect(marker)
  const seed = fixture.engine === 'postgresql' ? postgres : mysql
  const revoke = seed(fixture, other.user, context.sql, marker)
  const table = 'scoped_data'
  const schema = context.schema
  const rows = { kind: 'rows', schema, table, limit: 2, offset: 0 }
  const sql = (text) => ({ kind: 'query', sql: text })
  const star = sql('SELECT * FROM scoped_data')
  const label = sql('SELECT label FROM scoped_data')
  const limited = (result) => {
    assert.deepEqual(result.columns, ['id'])
    assert.deepEqual(result.rows, [['1']])
  }
  for (const operation of [rows, star]) {
    const result = await read(operation)
    assert.deepEqual(result.columns, ['id', 'label'])
    assert.deepEqual(result.rows, [['1', 'visible_one']])
    limited(await second(operation, 200, other))
  }
  const structure = { kind: 'structure', schema, table }
  assert.deepEqual(
    (await read(structure)).rows.map(([name]) => name),
    ['id', 'label'],
  )
  assert.deepEqual(
    (await second(structure, 200, other)).rows.map(([name]) => name),
    ['id'],
  )
  for (const operation of [{ ...rows, table: 'scoped_view' }, sql('SELECT id FROM scoped_view')]) {
    limited(await read(operation))
    limited(await second(operation, 200, other))
  }
  if (fixture.engine === 'postgresql') {
    const tenants = { ...rows, table: 'tenant_view' }
    limited(await read(tenants))
    assert.deepEqual((await second(tenants, 200, other)).rows, [['2']])
  }
  for (const table of ['owner_view', 'broad_data', 'alias_view']) {
    await read({ ...rows, table }, 403)
    await read(sql('SELECT * FROM ' + table), 403)
  }
  for (const field of ['notes', 'password_hash', 'api_token', 'private_note']) {
    await read(sql('SELECT ' + field + ' FROM scoped_data'), 403)
    await read(sql('SELECT id FROM scoped_data ORDER BY ' + field), 403)
    await read(sql('SELECT id FROM scoped_data WHERE ' + field + '=1'), 403)
  }
  for (const text of [
    'SELECT notes AS label FROM scoped_data',
    'SELECT lower(notes) FROM scoped_data',
    'SELECT (SELECT notes FROM scoped_data) FROM scoped_data',
    'SELECT id FROM scoped_data UNION SELECT notes FROM scoped_data',
  ])
    await read(sql(text), 400)
  for (const kind of ['details', 'copy', 'export']) {
    await read({ kind, schema, table }, 400)
    await read(rows, 400, {}, undefined, kind)
    const refusal = await read(null, 405, {}, undefined, kind)
    assert.equal(refusal.error.code, 'UNSUPPORTED_OPERATION')
  }
  await second(label, 403, other)
  assert.deepEqual((await read(label)).rows, [['visible_one']])
  revoke()
  await read(label, 403)
  limited(await read(rows))
  limited(await read(star))
  console.log(fixture.engine + ' column grants, restricted views and live revocation passed.')
}
