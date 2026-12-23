import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { existsSync, readFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { origin, redacted } from '../identity/fixture.mjs'
import { lock as mysqlLock } from '../mysql/readLock.mjs'
import { lock as postgresLock } from '../postgres/readLock.mjs'
import { streamClient, streamJob, streamResult } from './stream.mjs'

function library(session) {
  return async (command, expected = 200) => {
    const response = await fetch(origin + '/api/v1/query-library', {
      method: 'POST',
      headers: { Origin: origin, Cookie: session, 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
    })
    assert.equal(response.status, expected, command.action)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    const text = await response.text()
    redacted(text)
    return expected === 200 ? JSON.parse(text) : undefined
  }
}

function items(api) {
  return api({ action: 'list', kind: 'history', offset: 0 }).then((value) => value.items)
}

function stored(db) {
  return db.prepare("SELECT count(*) n FROM query_items WHERE kind='history'").get().n
}

function assertPrivate(db, text) {
  const messages = db.prepare('SELECT action,target,message FROM audit_events').all()
  assert.ok(!JSON.stringify(messages).includes(text), 'Query text in audit')
  const entries = db.prepare('SELECT * FROM query_items').all()
  assert.ok(!JSON.stringify(entries).includes(text), 'Unencrypted query in library rows')
  const { file } = db.prepare('PRAGMA database_list').get()
  for (const path of [file, file + '-wal'].filter(existsSync)) {
    assert.ok(!readFileSync(path).includes(Buffer.from(text)), 'Unencrypted query in control store')
  }
}

async function successful(api, read, streaming, db) {
  assert.deepEqual(await api({ action: 'settings' }), { enabled: false, retentionDays: 7 })
  assert.equal((await items(api)).length, 0)
  const unsaved = 'SELECT id FROM read_items WHERE id=746915201'
  const query = (sql) => ({ kind: 'query', sql })
  await read(query(unsaved))
  assert.equal(stored(db), 0)
  assertPrivate(db, unsaved)

  assert.deepEqual(await api({ action: 'setHistory', enabled: true, retentionDays: 1 }), {
    enabled: true,
    retentionDays: 1,
  })
  const saved = 'SELECT label FROM read_items WHERE id=19'
  await read(query(saved))
  const streamed = 'SELECT id FROM read_items WHERE id=20'
  const result = await streamResult(await streaming.open(streamed))
  assert.deepEqual(result.terminal, { kind: 'complete', truncated: false })
  assert.equal(stored(db), 2)
  const rows = await items(api)
  assert.equal(rows.length, 2)
  for (const entry of rows) {
    assert.ok(!Object.hasOwn(entry, 'sql'))
    const { item } = await api({ action: 'open', kind: 'history', id: entry.id })
    assert.ok([saved, streamed].includes(item.sql))
    assert.ok(!Object.hasOwn(item, 'password'))
    assert.ok(!Object.hasOwn(item, 'rows'))
  }
  assertPrivate(db, saved)
  assertPrivate(db, streamed)
  await read(query('SELECT id FROM private_items'), 403)
  assert.equal(stored(db), 2)
}

async function epochs(api, streaming, fixture, db) {
  const lock = fixture.engine === 'mysql' ? mysqlLock : postgresLock
  const query = 'SELECT id FROM read_items WHERE id=19'
  // Cancelling an active query does not create a history entry.
  await lock(fixture, async (wait) => {
    const body = await streaming.open(query)
    const first = await streamJob(body)
    await wait()
    await streaming.cancel(first.id)
    assert.equal((await streamResult(body, [first])).terminal.code, 'cancelled')
    await wait(0)
  })
  assert.equal(stored(db), 2)

  // Clear while two reads are active and another is queued. All captured the old epoch.
  const active = []
  await lock(fixture, async (wait) => {
    for (let i = 0; i < 2; i++) {
      const body = await streaming.open(query)
      active.push({ body, first: await streamJob(body) })
    }
    await wait(2)
    const body = await streaming.open(query)
    active.push({ body, first: await streamJob(body) })
    await api({ action: 'clearHistory' })
    assert.equal(stored(db), 0)
  })
  const results = await Promise.all(active.map(({ body, first }) => streamResult(body, [first])))
  assert.ok(results.every((result) => result.terminal.kind === 'complete'))
  assert.equal(stored(db), 0)

  // Turning off recording while a query waits also invalidates its capture.
  let pending
  await lock(fixture, async (wait) => {
    const body = await streaming.open(query)
    pending = { body, first: await streamJob(body) }
    await wait()
    await api({ action: 'setHistory', enabled: false, retentionDays: 1 })
  })
  assert.ok(pending)
  assert.equal((await streamResult(pending.body, [pending.first])).terminal.kind, 'complete')
  assert.equal(stored(db), 0)
}

async function expiry(api, read, db) {
  await api({ action: 'setHistory', enabled: true, retentionDays: 1 })
  await read({ kind: 'query', sql: 'SELECT id FROM read_items WHERE id=21' })
  const initial = await items(api)
  assert.equal(initial.length, 1)
  const { file } = db.prepare('PRAGMA database_list').get()
  const writer = new DatabaseSync(file)
  try {
    writer.exec('PRAGMA busy_timeout=1000')
    // Expire only the synthetic history record; do not modify the encrypted payload.
    writer
      .prepare(
        'UPDATE query_items SET created_at=unixepoch()-86401,expires_at=unixepoch()-1 WHERE id=?',
      )
      .run(initial[0].id)
  } finally {
    writer.close()
  }
  assert.equal((await items(api)).length, 0)
  assert.equal(stored(db), 0)
  await api({ action: 'open', kind: 'history', id: initial[0].id }, 409)
  await api({ action: 'setHistory', enabled: false, retentionDays: 7 })
}

export async function history(context, sql, read) {
  const { fixture, record, sessions, db } = context
  const [, , operator] = sessions
  const api = library(operator)
  const streaming = streamClient(fixture, record, operator)
  const { timeout } = db.prepare('PRAGMA busy_timeout').get()
  db.exec('PRAGMA busy_timeout=1000')
  try {
    await successful(api, read, streaming, db)
    assertPrivate(db, fixture.password)
    assertPrivate(db, 'item_19')
    await epochs(api, streaming, fixture, db)
    await expiry(api, read, db)
    await delay(100)
    assert.equal(sql.sockets(), '0')
  } finally {
    await streaming.close()
    db.exec('PRAGMA busy_timeout=' + timeout)
  }
  console.log(
    fixture.engine + ' default-off encrypted query history, opt-in epochs and expiry passed.',
  )
}
