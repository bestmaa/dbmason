import { records } from './records.mjs'
import { inspector } from './inspect.mjs'
import { search } from './search.mjs'
import { pages } from './pages.mjs'
import { visibility } from './visibility.mjs'
import { seedStates } from './states.mjs'
import { completion } from './completion.mjs'
import { explore } from './explorer.mjs'
import { budget } from './budget.mjs'
import { streamWorkspace } from './stream.mjs'
import { history } from './history.mjs'
import { queryLibrary } from './queryLibrary.mjs'
import { reports } from './reports.mjs'
import { exports } from './exports.mjs'
import { savedLocations } from './locations.mjs'
import { qualifyReports } from './qualification.mjs'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { postgresRead } from '../postgres/nativeRead.mjs'
import { mysqlRead } from '../mysql/nativeRead.mjs'
import { protect, redacted } from '../identity/fixture.mjs'
import { client } from './client.mjs'
const query = (sql) => ({ kind: 'query', sql })
const catalog = { kind: 'catalog' }
const peak = (pid) =>
  Number(readFileSync('/proc/' + pid + '/status', 'utf8').match(/VmHWM:\s+(\d+)/)[1])
export async function workspace({ fixture, record, sessions, db, pid, request }) {
  const pg = fixture.engine === 'postgresql'
  const user = 'other_' + randomBytes(6).toString('hex')
  const password = randomBytes(22).toString('hex')
  protect(password)
  const other = { user, password }
  const sql = (pg ? postgresRead : mysqlRead)(fixture, user, password)
  const [, admin, operator, viewer] = sessions
  const read = client(fixture, record, operator)
  const second = client(fixture, record, admin)
  await visibility(fixture, sql, other, read, second)
  await completion(fixture, sql, other, read, second, client(fixture, record, viewer))
  await pages(fixture, sql, read)
  await search(fixture, sql, read)
  await inspector(fixture, sql, read)
  await client(fixture, record, viewer)(catalog, 403)
  await read(catalog, 403, { user: fixture.username, password: fixture.secret })
  await read(catalog, 502, { password: randomBytes(20).toString('hex') })
  if (!pg) await read(catalog, 403, { host: 'localhost' })
  await read(catalog, 409, { connection: { id: record.id, revision: 'stale' } })
  await read(query('SELECT id FROM read_items LIMIT 1'.padEnd(32768, ' ')))
  const sentinel = 'SELECT value FROM secret_' + randomBytes(10).toString('hex') + ';'
  protect(sentinel, sentinel.split(' ')[3].slice(0, -1))
  await read(query(sentinel), 403)
  await read(query(sentinel + ' SELECT id FROM read_items'), 400)
  await read(query('x'.repeat(32769)), 400)
  await read(query('x'.repeat(262145)), 413)
  await read({ ...catalog, sql: 'unexpected' }, 400)
  await explore(read, client(fixture, record, viewer), fixture, sql.tree)
  const list = await read(catalog)
  assert.ok(list.rows.some(([schema, name]) => schema === sql.schema && name === 'read_items'))
  assert.ok(!list.rows.some(([, name]) => name === 'private_items'))
  const inspect = { kind: 'structure', schema: sql.schema, table: 'read_links' }
  const columns = await read(inspect)
  assert.deepEqual(
    columns.rows.map((row) => row[0]),
    ['id', 'other'],
  )
  const links = await read({ ...inspect, kind: 'relationships' })
  assert.deepEqual(links.rows, [['id', sql.schema, 'visible_parent', 'id']])
  for (const kind of ['structure', 'relationships', 'inspect']) {
    await read({ ...inspect, kind, table: 'hidden_parent' }, 403)
    await client(fixture, record, viewer)({ ...inspect, kind }, 403)
    await read({ ...inspect, kind, schema: pg ? 'pg_catalog' : 'mysql' }, 403)
  }
  const rows = { kind: 'rows', schema: sql.schema, table: 'read_items', offset: 0, limit: 200 }
  const data = await read(rows)
  assert.equal(data.rows.length, 200)
  assert.equal(data.truncated, true)
  assert.deepEqual(data.columns, ['id', 'label'])
  await read({ ...rows, limit: 201 }, 400)
  await read({ ...rows, table: 'private_items' }, 403)
  for (const text of [
    'UPDATE read_items SET id=0',
    'SELECT * FROM read_items; SELECT * FROM read_items',
    'SELECT unsafe_function() FROM read_items',
    'SELECT * FROM read_items FOR UPDATE',
  ])
    await read(query(text), 400)
  const otherRead = query('SELECT id FROM ' + sql.otherTable)
  const [first, another] = await Promise.all([
    read(query('SELECT label FROM read_items WHERE id=19 LIMIT 1')),
    second(otherRead, 200, other),
  ])
  assert.deepEqual(first.rows, [['item_19']])
  assert.deepEqual(another.rows, [[sql.otherValue]])
  if (pg) assert.deepEqual((await read(otherRead)).rows, [['1']])
  else await read(otherRead, 403)
  const before = peak(pid)
  const big = await read(query('SELECT body FROM read_big WHERE id=1'))
  assert.equal(big.rows[0][0].length, 32768)
  assert.ok(big.truncated)
  console.log(
    fixture.engine +
      ' 8388608-byte source, 32769 characters at driver boundary, process high-water KiB ' +
      before +
      ' -> ' +
      peak(pid),
  )
  const many = await read(query('SELECT body FROM read_big ORDER BY id DESC'))
  assert.ok(many.truncated && many.rows.length > 1 && many.rows.length < 40)
  sql.elevate()
  try {
    await read(catalog, 403)
  } finally {
    sql.restore()
  }
  await budget({ fixture, record, sessions, request }, sql)
  await streamWorkspace({ fixture, record, sessions, request, db, pid }, sql)
  await history({ fixture, record, sessions, request, db, pid }, sql, read)
  await queryLibrary({ fixture, record, sessions, request, db, pid }, sql, read)
  await records(fixture, sql, read, client(fixture, record, viewer))
  await reports({ fixture, record, sessions, db }, sql, read)
  await exports({ fixture, record, sessions, db }, sql, read)
  await qualifyReports({ fixture, record, sessions, pid }, sql, read)
  await savedLocations({ fixture, record, sessions, db, request }, sql, read)
  seedStates(fixture, sql)
  if (pg) {
    sql.own()
    await second(catalog, 403, other)
  }
  await read(catalog)
  await delay(120)
  assert.equal(sql.sockets(), '0')
  assert.equal(sql.unchanged(), '225')
  const events = db.prepare("SELECT * FROM audit_events WHERE action LIKE 'workspace.%'").all()
  assert.ok(events.some((e) => e.outcome === 'succeeded'))
  assert.ok(events.some((e) => e.action === 'workspace.completion' && e.outcome === 'succeeded'))
  assert.ok(!JSON.stringify(events).includes('SELECT label'))
  assert.ok(!JSON.stringify(events).includes('item_19'))
  assert.ok(!JSON.stringify(events).includes('completion_fields'))
  redacted(JSON.stringify(events))
  console.log(
    fixture.engine +
      ' read limits, privilege drift, independent users, unchanged rows and closed sessions passed.',
  )
  return async () => {
    await delay(150)
    assert.equal(sql.unchanged(), '225')
    assert.equal(sql.sockets(), '0')
  }
}
