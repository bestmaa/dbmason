import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { once } from 'node:events'
import { connect, createServer } from 'node:net'
import { setTimeout as delay } from 'node:timers/promises'
import { origin, redacted } from '../identity/fixture.mjs'
import { lock as mysqlLock } from '../mysql/readLock.mjs'
import { lock as postgresLock } from '../postgres/readLock.mjs'

const table = 'SELECT id FROM read_items'
const large = 'SELECT body FROM read_big ORDER BY id DESC'
const limit = 1048576

function route(engine, operation) {
  return origin + '/api/v1/workspace/' + engine + '/' + operation
}

function post(engine, operation, session, data, signal) {
  return fetch(route(engine, operation), {
    method: 'POST',
    headers: { Origin: origin, Cookie: session, 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal: AbortSignal.any([AbortSignal.timeout(12000), ...(signal ? [signal] : [])]),
  })
}

function frames(response) {
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let pending = ''
  let size = 0
  return {
    async next() {
      while (!pending.includes('\n')) {
        const { done, value } = await reader.read()
        if (done) {
          pending += decoder.decode()
          assert.equal(pending, '', 'Partial stream frame')
          return null
        }
        size += value.byteLength
        assert.ok(size <= limit, 'Stream exceeded result byte budget')
        pending += decoder.decode(value, { stream: true })
      }
      const end = pending.indexOf('\n')
      const line = pending.slice(0, end)
      pending = pending.slice(end + 1)
      redacted(line)
      return JSON.parse(line)
    },
    close: () => reader.cancel().catch(() => {}),
  }
}

function client(fixture, record, session) {
  const engine = fixture.engine
  const active = new Set()
  return {
    async open(sql = table, options = {}) {
      const { expected = 200, fields, signal, actor = session } = options
      const response = await post(
        engine,
        'stream',
        actor,
        {
          connection: { id: record.id, revision: record.revision },
          database: fixture.database,
          user: fixture.user,
          host: engine === 'postgresql' ? null : '%',
          password: fixture.password,
          operation: { kind: 'query', sql },
          ...fields,
        },
        signal,
      )
      assert.equal(response.status, expected)
      assert.equal(response.headers.get('cache-control'), 'no-store')
      if (expected !== 200) {
        redacted(await response.text())
        return
      }
      assert.equal(response.headers.get('content-type'), 'application/x-ndjson')
      const body = frames(response)
      active.add(body)
      return body
    },
    async cancel(id, expected = 204, actor = session, selectedEngine = engine) {
      const response = await post(selectedEngine, 'cancel', actor, { id })
      assert.equal(response.status, expected)
      redacted(await response.text())
    },
    close: () => Promise.allSettled([...active].map((body) => body.close())),
  }
}

async function job(body) {
  const first = await body.next()
  assert.equal(first?.kind, 'job')
  assert.match(first.id, /^[0-9a-f]{32}$/)
  return first
}

async function consume(body, prefix = [], pause = 0) {
  const events = [...prefix]
  for (let frame; (frame = await body.next()) !== null;) {
    events.push(frame)
    if (pause) await delay(pause)
  }
  const first = events.shift()
  const terminal = events.pop()
  assert.equal(first?.kind, 'job')
  assert.match(first.id, /^[0-9a-f]{32}$/)
  assert.ok(['complete', 'error'].includes(terminal?.kind))
  let columns
  const rows = []
  for (const event of events) {
    if (event.kind === 'columns') {
      assert.equal(columns, undefined)
      assert.ok(event.columns.length > 0 && event.columns.length <= 32)
      columns = event.columns
    } else {
      assert.equal(event.kind, 'rows')
      assert.ok(columns)
      for (const row of event.rows) {
        assert.equal(row.length, columns.length)
        assert.ok(
          row.every(
            (cell) => cell === null || (typeof cell === 'string' && [...cell].length <= 32768),
          ),
        )
        rows.push(row)
      }
    }
  }
  assert.ok(rows.length <= 200)
  if (terminal.kind === 'complete') {
    assert.ok(columns)
    assert.equal(typeof terminal.truncated, 'boolean')
  }
  return { id: first.id, columns, rows, terminal }
}

async function waitFor(predicate, message) {
  for (let i = 0; i < 40; i++) {
    if (predicate()) return
    await delay(25)
  }
  assert.fail(message)
}

const cancelled = (db) =>
  db
    .prepare("SELECT message FROM audit_events WHERE action='workspace.query'")
    .all()
    .filter(({ message }) => {
      try {
        return JSON.parse(message)?.reason === 'cancelled'
      } catch {
        return false
      }
    }).length

async function checks(api, fixture, record, viewer, sql) {
  await api.open(table, { actor: '', expected: 401 })
  await api.open(table, { actor: viewer, expected: 403 })
  await api.open(table, {
    expected: 409,
    fields: { connection: { id: record.id, revision: 'stale' } },
  })
  await api.open(table, { expected: 400, fields: { operation: { kind: 'catalog' } } })
  const management = { user: fixture.username, password: fixture.secret }
  if (fixture.engine === 'mysql') {
    await api.open(table, { expected: 403, fields: management })
  } else {
    const result = await consume(await api.open(table, { fields: management }))
    assert.deepEqual(result.terminal, { kind: 'error', code: '403' })
  }
  for (const [query, code, fields] of [
    ['UPDATE read_items SET id=0', '400'],
    [table + '; ' + table, '400'],
    ['SELECT * FROM private_items', '403'],
    [table, '502', { password: 'incorrect' }],
  ]) {
    const result = await consume(await api.open(query, { fields }))
    assert.deepEqual(result.terminal, { kind: 'error', code })
    assert.deepEqual(result.rows, [])
  }
  sql.elevate()
  try {
    const result = await consume(await api.open())
    assert.deepEqual(result.terminal, { kind: 'error', code: '403' })
  } finally {
    sql.restore()
  }
  const result = await consume(await api.open('SELECT label FROM read_items WHERE id=19 LIMIT 1'))
  assert.deepEqual(result.columns, ['label'])
  assert.deepEqual(result.rows, [['item_19']])
  assert.deepEqual(result.terminal, { kind: 'complete', truncated: false })
  const many = await consume(await api.open())
  assert.equal(many.rows.length, 200)
  assert.deepEqual(many.terminal, { kind: 'complete', truncated: true })
  const empty = await consume(await api.open('SELECT id FROM read_items WHERE id=0'))
  assert.deepEqual(empty.rows, [])
  assert.deepEqual(empty.terminal, { kind: 'complete', truncated: false })
  const big = await consume(await api.open('SELECT body FROM read_big WHERE id=1'))
  assert.equal(big.rows[0][0].length, 32768)
  assert.deepEqual(big.terminal, { kind: 'complete', truncated: true })
}

async function running(api, fixture, admin, db, sql) {
  const lock = fixture.engine === 'mysql' ? mysqlLock : postgresLock
  const otherEngine = fixture.engine === 'mysql' ? 'postgresql' : 'mysql'
  await lock(fixture, async (wait) => {
    const first = await api.open()
    const initial = await job(first)
    await wait()
    await api.cancel(initial.id, 409, admin)
    await api.cancel(initial.id, 409, undefined, otherEngine)
    await api.cancel(initial.id)
    assert.deepEqual((await consume(first, [initial])).terminal, {
      kind: 'error',
      code: 'cancelled',
    })
    await wait(0)

    const next = await api.open()
    const fresh = await job(next)
    assert.notEqual(fresh.id, initial.id)
    await wait()
    await api.cancel(initial.id, 409)
    await wait()
    await api.cancel(fresh.id)
    assert.deepEqual((await consume(next, [fresh])).terminal, { kind: 'error', code: 'cancelled' })
    await wait(0)
  })

  await lock(fixture, async (wait) => {
    const pair = await Promise.all([api.open(), api.open()])
    const active = await Promise.all(pair.map(job))
    await wait(2)
    const entered = performance.now()
    const queued = await api.open()
    const waiting = await job(queued)
    await api.cancel(waiting.id)
    assert.deepEqual((await consume(queued, [waiting])).terminal, {
      kind: 'error',
      code: 'cancelled',
    })
    console.log(
      fixture.engine + ' queued cancellation ms ' + Math.round(performance.now() - entered),
    )
    await wait(2)
    await Promise.all(active.map((frame) => api.cancel(frame.id)))
    const stopped = await Promise.all(pair.map((body, i) => consume(body, [active[i]])))
    assert.ok(stopped.every((result) => result.terminal.code === 'cancelled'))
    await wait(0)
  })

  const before = cancelled(db)
  await lock(fixture, async (wait) => {
    const controller = new AbortController()
    const body = await api.open(table, { signal: controller.signal })
    await job(body)
    await wait()
    controller.abort()
    await body.close()
    await wait(0)
  })
  await waitFor(() => cancelled(db) > before, 'Disconnect did not record cancellation')
  await waitFor(() => sql.sockets() === '0', 'Stream connections still live after cancellation')
}

function relay(port) {
  const sockets = new Set()
  const server = createServer((socket) => {
    sockets.add(socket)
    const upstream = connect(port, '127.0.0.1')
    socket.on('error', () => socket.destroy())
    upstream.on('error', () => upstream.destroy())
    socket.on('close', () => {
      sockets.delete(socket)
      upstream.destroy()
    })
    upstream.on('close', () => socket.destroy())
    socket.pipe(upstream)
    upstream.on('data', async (chunk) => {
      upstream.pause()
      for (let start = 0; start < chunk.length && !socket.destroyed; start += 8192) {
        socket.write(chunk.subarray(start, start + 8192))
        if (chunk.length > 8192) await delay(25)
      }
      if (!upstream.destroyed) upstream.resume()
    })
  })
  return {
    server,
    sockets,
    close: () => {
      for (const socket of sockets) socket.destroy()
      server.close()
    },
  }
}

async function midStream({ fixture, record, sessions, request }, sql) {
  const [owner, , operator] = sessions
  const proxy = relay(fixture.port)
  proxy.server.listen(0, '127.0.0.1')
  await once(proxy.server, 'listening')
  let connection, api
  try {
    ;({ connection } = await request(owner, {
      action: 'save',
      previous: null,
      replacement: fixture.secret,
      profile: {
        engine: record.engine,
        name: 'Stream relay ' + record.engine,
        target: { ...record.target, port: proxy.server.address().port },
        external: null,
      },
    }))
    api = client(fixture, connection, operator)
    const started = performance.now()
    const body = await api.open(large)
    const first = await job(body)
    const columns = await body.next()
    assert.equal(columns?.kind, 'columns')
    const row = await body.next()
    assert.equal(row?.kind, 'rows')
    console.log(
      fixture.engine + ' relay first-row latency ms ' + Math.round(performance.now() - started),
    )
    await api.cancel(first.id)
    const stopped = await consume(body, [first, columns, row], 10)
    assert.deepEqual(stopped.terminal, { kind: 'error', code: 'cancelled' })
    assert.ok(stopped.rows.length > 0 && stopped.rows.length < 31)
    await waitFor(
      () => proxy.sockets.size === 0,
      'Relay sockets leaked after streamed cancellation',
    )
    await waitFor(
      () => sql.sockets() === '0',
      'Database sockets leaked after streamed cancellation',
    )
  } finally {
    try {
      await api?.close()
      if (connection)
        await request(owner, { action: 'remove', id: connection.id, revision: connection.revision })
    } finally {
      proxy.close()
    }
  }
}

export async function streamWorkspace(context, sql) {
  const { fixture, record, sessions, db, pid } = context
  const [, admin, operator, viewer] = sessions
  const api = client(fixture, record, operator)
  const { timeout } = db.prepare('PRAGMA busy_timeout').get()
  // The disconnect audit is committed asynchronously by the service. Allow its
  // short SQLite write transaction to finish before polling the read-only store.
  db.exec('PRAGMA busy_timeout=1000')
  try {
    await checks(api, fixture, record, viewer, sql)
    await running(api, fixture, admin, db, sql)
    await midStream(context, sql)
    const peak = () =>
      Number(readFileSync('/proc/' + pid + '/status', 'utf8').match(/VmHWM:\s+(\d+)/)[1])
    const before = peak()
    const started = performance.now()
    const slow = await api.open(large)
    const first = await job(slow)
    const columns = await slow.next()
    const row = await slow.next()
    assert.equal(row?.kind, 'rows')
    console.log(fixture.engine + ' first-row latency ms ' + Math.round(performance.now() - started))
    await delay(100)
    const another = await consume(
      await api.open('SELECT id FROM read_items WHERE id=19', { actor: admin }),
    )
    assert.deepEqual(another.rows, [['19']])
    const result = await consume(slow, [first, columns, row], 15)
    assert.deepEqual(result.terminal, { kind: 'complete', truncated: true })
    assert.ok(result.rows.length > 1 && result.rows.length < 40)
    console.log(fixture.engine + ' slow consumer high-water KiB ' + before + ' -> ' + peak())
    await waitFor(() => sql.sockets() === '0', 'Database sockets leaked after slow stream')
    assert.equal(sql.unchanged(), '225')
    assert.ok(cancelled(db) >= 6)
    console.log(
      fixture.engine +
        ' bounded streamed results, owned cancellation, queued/active/partial/disconnect cleanup passed.',
    )
  } finally {
    await api.close()
    db.exec('PRAGMA busy_timeout=' + timeout)
  }
}

export { client as streamClient, job as streamJob, consume as streamResult }
