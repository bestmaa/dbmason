import assert from 'node:assert/strict'
import { credentials, send } from '../identity/client.mjs'
import { client } from './client.mjs'
import { clear, favorite, list, locationFor, locations, matches, query } from './locationClient.mjs'
import { clearPending } from './locationStream.mjs'
import { staleLocation } from './locationRevision.mjs'

async function userIsolation(context, sql, read, owner, operator) {
  const { fixture, record, sessions } = context
  const selected = locationFor(record, fixture.database)
  await owner(clear)
  await operator(clear)
  await client(fixture, record, sessions[0])(query('SELECT id FROM read_items WHERE id=19'))
  const recent = (await owner(list)).recent
  assert.ok(recent.some((item) => matches(item, selected)))
  assert.deepEqual((await operator(list)).recent, [])
  await operator(favorite(selected, true), 409)
  await owner(favorite(selected, true))
  await read(query('SELECT id FROM read_items WHERE id=19'))
  await read(query('SELECT id FROM read_items WHERE id=20'))
  assert.equal((await operator(list)).recent.filter((item) => matches(item, selected)).length, 1)
  const owned = await operator(favorite(selected, true))
  assert.ok(owned.favorites.some((item) => item.favorite && matches(item, selected)))
  assert.ok(
    owned.recent.some((item) => Number.isSafeInteger(item.recentAt) && matches(item, selected)),
  )
  const emptied = await operator(clear)
  assert.deepEqual(emptied.recent, [])
  assert.ok(emptied.favorites.some((item) => matches(item, selected)))
  const session = await send(credentials(3))
  assert.deepEqual(await locations(session)(list), emptied)
  await send({ action: 'logout' }, session)
  const signedIn = await send(credentials(3))
  try {
    assert.deepEqual(await locations(signedIn)(list), emptied)
  } finally {
    await send({ action: 'logout' }, signedIn)
  }
  const pg = fixture.engine === 'postgresql'
  const login = pg ? fixture.user : `'${fixture.user}'@'%'`
  const table = sql.schema + '.read_items'
  sql.sql(`REVOKE SELECT(id) ON ${table} FROM ${login}`)
  try {
    await read(query('SELECT id FROM read_items'), 403)
    assert.deepEqual((await operator(list)).recent, [])
  } finally {
    sql.sql(`GRANT SELECT(id) ON ${table} TO ${login}`)
  }
  await operator(favorite(selected, false))
  assert.ok(!(await operator(list)).favorites.some((item) => matches(item, selected)))
  assert.ok((await owner(list)).favorites.some((item) => matches(item, selected)))
  await owner(favorite(selected, false))
  await owner(clear)
}

export async function savedLocations(context, sql, read) {
  const { fixture, sessions, db } = context
  const [owner, admin, operator, viewer] = sessions.map(locations)
  await locations('')(list, 401)
  await viewer(list, 403)
  await operator(list, 403, 'https://foreign.example')
  await operator({ ...list, password: 'synthetic' }, 400)
  await admin(clear)
  await userIsolation(context, sql, read, owner, operator)
  assert.deepEqual((await admin(list)).favorites, [])
  await clearPending(context, operator, sql)
  await staleLocation(context, operator)
  await operator(clear)
  const rows = db.prepare('SELECT * FROM workspace_locations').all()
  const persisted = JSON.stringify(rows)
  assert.ok(!persisted.includes(fixture.password))
  assert.ok(!persisted.includes('item_19'))
  assert.ok(!persisted.includes('SELECT id'))
  const events = db
    .prepare(
      "SELECT action,target,message FROM audit_events WHERE action LIKE 'workspaceLocations.%'",
    )
    .all()
  assert.ok(events.some((event) => event.action === 'workspaceLocations.setFavorite'))
  assert.ok(events.some((event) => event.action === 'workspaceLocations.clearRecent'))
  assert.ok(!JSON.stringify(events).includes(fixture.database))
  console.log(
    fixture.engine +
      ' private favorites, recent clear, per-user isolation, grant recheck and stale location cleanup passed.',
  )
}
