import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { setTimeout as delay } from 'node:timers/promises'
import { origin, protect, redacted } from '../identity/fixture.mjs'

function library(session) {
  return async (command, expected = 200, from = origin) => {
    const response = await fetch(origin + '/api/v1/query-library', {
      method: 'POST',
      headers: { Origin: from, Cookie: session, 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
    })
    assert.equal(response.status, expected, command.action)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    const text = await response.text()
    // Owner-authorized names and explicitly opened SQL may be returned; never credentials.
    redacted(text)
    return JSON.parse(text)
  }
}

const ref = ({ id, revision }) => ({ id, revision })
const savedList = { action: 'list', kind: 'saved', offset: 0 }
const settings = { action: 'settings' }
const previous = ({ id, version }) => ({ id, version })
const remove = (item) => ({ action: 'delete', kind: 'saved', ...previous(item) })
const open = ({ id }) => ({ action: 'open', kind: 'saved', id })
const save = (target, name, sql, prior = null, retentionDays = null) => ({
  action: 'save',
  previous: prior && previous(prior),
  name,
  target,
  sql,
  retentionDays,
})

function target(fixture, record) {
  return {
    connection: ref(record),
    engine: fixture.engine,
    database: fixture.database,
    user: fixture.user,
    host: fixture.engine === 'mysql' ? '%' : null,
  }
}

function metadata(item, name, expectedTarget, version = 1) {
  assert.match(item.id, /^[0-9a-f]{32}$/)
  assert.equal(item.version, version)
  assert.equal(item.name, name)
  assert.deepEqual(item.target, expectedTarget)
  assert.ok(Number.isSafeInteger(item.createdAt) && item.createdAt > 0)
  assert.ok(Number.isSafeInteger(item.updatedAt) && item.updatedAt >= item.createdAt)
  assert.equal(item.requiresRetarget, false)
  assert.ok(
    !Object.hasOwn(item, 'sql') && !Object.hasOwn(item, 'password') && !Object.hasOwn(item, 'rows'),
  )
}

function assertPrivate(db, needles) {
  const tables = ['query_items', 'query_preferences', 'audit_events']
  for (const table of tables) {
    const raw = JSON.stringify(db.prepare('SELECT * FROM ' + table).all())
    for (const needle of needles)
      assert.ok(!raw.includes(needle), 'Unencrypted library text in ' + table)
  }
  const { file } = db.prepare('PRAGMA database_list').get()
  for (const path of [file, file + '-wal', file + '-journal'].filter(existsSync)) {
    const bytes = readFileSync(path)
    for (const needle of needles)
      assert.ok(!bytes.includes(Buffer.from(needle)), 'Unencrypted library text in control store')
  }
}

async function privateDraft(context, api, other, owner, viewer, selected) {
  const { db, fixture } = context
  const name = 'Private draft ' + randomBytes(16).toString('hex')
  const sql = 'SELECT value FROM fixture_' + randomBytes(16).toString('hex')
  await library('')(savedList, 401)
  await api(savedList, 403, 'https://foreign.example')
  await viewer(savedList, 403)
  await viewer(save(selected, name, sql), 403)
  await viewer({ action: 'setHistory', enabled: true, retentionDays: 7 }, 403)
  await api({ ...save(selected, name, sql), password: fixture.password }, 400)
  await api({ ...save(selected, name, sql), rows: [['sentinel']] }, 400)
  await api({ ...save(selected, name, sql), retentionDays: 366 }, 400)
  await api(save(selected, ' ', sql), 400)
  await api(
    save(
      { ...selected, connection: { ...selected.connection, revision: '0'.repeat(64) } },
      name,
      sql,
    ),
    409,
  )
  const item = (await api(save(selected, ' ' + name + ' ', sql))).item
  metadata(item, name, selected)
  assert.equal(item.expiresAt, null)
  const listed = await api(savedList)
  assert.deepEqual(listed, { items: [item], truncated: false })
  assert.ok(!JSON.stringify(listed).includes(sql))
  assert.deepEqual((await api(open(item))).item, { ...item, sql })
  for (const foreign of [other, owner]) {
    assert.deepEqual(await foreign(savedList), { items: [], truncated: false })
    await foreign(open(item), 409)
    await foreign(remove(item), 409)
    await foreign(save(selected, 'Foreign edit', 'SELECT id FROM read_items', item), 409)
  }
  assertPrivate(db, [name, sql, fixture.password])
  const updated = (await api(save(selected, name, sql, item, 1))).item
  metadata(updated, name, selected, 2)
  assert.equal(updated.id, item.id)
  assert.equal(updated.createdAt, item.createdAt)
  assert.ok(updated.expiresAt >= updated.updatedAt + 86400)
  await api(remove(item), 409)
  await api(save(selected, name, sql, item), 409)
  assert.deepEqual((await api(open(updated))).item, { ...updated, sql })
  assert.deepEqual(await api(remove(updated)), { ok: true })
  await api(open(updated), 409)
  assert.equal(db.prepare('SELECT count(*) n FROM query_items WHERE id=?').get(item.id).n, 0)
  assertPrivate(db, [name, sql, fixture.password])
  protect(name, sql)
}

async function expiry(api, context, selected) {
  const item = (
    await api(save(selected, 'Retention fixture', 'SELECT id FROM read_items', null, 1))
  ).item
  const { file } = context.db.prepare('PRAGMA database_list').get()
  const writer = new DatabaseSync(file)
  try {
    writer.exec('PRAGMA busy_timeout=1000')
    writer
      .prepare(
        'UPDATE query_items SET created_at=unixepoch()-86401,expires_at=unixepoch()-1 WHERE id=?',
      )
      .run(item.id)
  } finally {
    writer.close()
  }
  await api(open(item), 409)
  assert.deepEqual(await api(savedList), { items: [], truncated: false })
  assert.equal(
    context.db.prepare('SELECT count(*) n FROM query_items WHERE id=?').get(item.id).n,
    0,
  )
}

async function retarget(context, api, selected, read, sql) {
  const { fixture, record, sessions, request } = context
  const [owner] = sessions
  const profile = {
    engine: record.engine,
    name: 'Library revision fixture',
    target: record.target,
    external: null,
  }
  const draft = 'SELECT label FROM read_items WHERE id=19'
  let connection, item
  try {
    ;({ connection } = await request(owner, {
      action: 'save',
      previous: null,
      replacement: fixture.secret,
      profile,
    }))
    const original = target(fixture, connection)
    item = (await api(save(original, 'Retarget fixture', draft))).item
    metadata(item, 'Retarget fixture', original)
    ;({ connection } = await request(owner, {
      action: 'save',
      previous: ref(connection),
      replacement: null,
      profile: { ...profile, name: 'Library revised fixture' },
    }))
    assert.equal((await api(open(item))).item.requiresRetarget, true)
    assert.deepEqual((await api(open(item))).item.target, original)
    await api(save(original, 'Stale draft', draft, item), 409)
    const updated = target(fixture, connection)
    item = (await api(save(updated, 'Retarget fixture', draft, item))).item
    metadata(item, 'Retarget fixture', updated, 2)
    await request(owner, { action: 'remove', ...ref(connection) })
    connection = undefined
    const missing = (await api(open(item))).item
    assert.equal(missing.requiresRetarget, true)
    assert.deepEqual(missing.target, updated)
    assert.equal(missing.sql, draft)
    item = (await api(save(selected, 'Retarget fixture', draft, item))).item
    metadata(item, 'Retarget fixture', selected, 3)

    const pg = fixture.engine === 'postgresql'
    const reader = pg ? fixture.user : `'${fixture.user}'@'%'`
    const table = pg ? 'read_items' : fixture.database + '.read_items'
    sql.sql(`REVOKE SELECT(label) ON ${table} FROM ${reader}`)
    try {
      assert.equal((await api(open(item))).item.sql, draft)
      await read({ kind: 'query', sql: draft }, 403)
    } finally {
      sql.sql(`GRANT SELECT(label) ON ${table} TO ${reader}`)
    }
    assert.deepEqual((await read({ kind: 'query', sql: draft })).rows, [['item_19']])
  } finally {
    try {
      if (item) await api(remove(item))
    } finally {
      if (connection) await request(owner, { action: 'remove', ...ref(connection) })
    }
  }
}

async function quota(api, selected) {
  const items = []
  try {
    for (let i = 0; i < 50; i++)
      items.push((await api(save(selected, 'Quota ' + i, 'SELECT id FROM read_items'))).item)
    const first = await api(savedList)
    const last = await api({ ...savedList, offset: 25 })
    assert.equal(first.items.length, 25)
    assert.equal(first.truncated, true)
    assert.equal(last.items.length, 25)
    assert.equal(last.truncated, false)
    assert.equal(new Set([...first.items, ...last.items].map((item) => item.id)).size, 50)
    assert.deepEqual(await api({ ...savedList, offset: 50 }), { items: [], truncated: false })
    await api(save(selected, 'Quota exceeded', 'SELECT id FROM read_items'), 429)
    items[0] = (
      await api(save(selected, 'Updated quota item', 'SELECT id FROM read_items', items[0]))
    ).item
  } finally {
    for (const item of items) await api(remove(item))
  }
}

export async function queryLibrary(context, sql, read) {
  const { fixture, record, sessions, db } = context
  const [owner, admin, operator, viewer] = sessions.map(library)
  const selected = target(fixture, record)
  assert.deepEqual(await operator(savedList), { items: [], truncated: false })
  assert.deepEqual(await admin(savedList), { items: [], truncated: false })
  assert.deepEqual(await operator(settings), { enabled: false, retentionDays: 7 })
  assert.deepEqual(await admin(settings), { enabled: false, retentionDays: 7 })
  await privateDraft(context, operator, admin, owner, viewer, selected)
  await expiry(operator, context, selected)
  await retarget(context, operator, selected, read, sql)
  await quota(operator, selected)
  assert.deepEqual(await operator(savedList), { items: [], truncated: false })
  assert.deepEqual(await admin(savedList), { items: [], truncated: false })
  assert.deepEqual(await operator({ action: 'list', kind: 'history', offset: 0 }), {
    items: [],
    truncated: false,
  })
  assert.equal(db.prepare('SELECT count(*) n FROM query_items').get().n, 0)
  const events = db
    .prepare("SELECT action,outcome,target FROM audit_events WHERE action LIKE 'queryLibrary.%'")
    .all()
  assert.ok(
    events.some((event) => event.action === 'queryLibrary.save' && event.outcome === 'succeeded'),
  )
  assert.ok(
    events.some((event) => event.action === 'queryLibrary.delete' && event.outcome === 'succeeded'),
  )
  assert.ok(events.every((event) => /^[0-9a-f]{64}$/.test(event.target)))
  await delay(100)
  assert.equal(sql.sockets(), '0')
  console.log(
    fixture.engine +
      ' private saved queries, encryption, ownership, retention, quotas and explicit retarget passed.',
  )
}
