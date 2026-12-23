import { lock as mysqlLock } from '../mysql/readLock.mjs'
import { lock as postgresLock } from '../postgres/readLock.mjs'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { connect, createServer } from 'node:net'
import { setTimeout as delay } from 'node:timers/promises'
import { client } from './client.mjs'
const catalog = { kind: 'catalog' }
async function waitFor(test) {
  for (let i = 0; i < 100; i++) {
    if (test()) return
    await delay(20)
  }
  assert.fail('Expected a workspace socket transition')
}
function proxy(port) {
  const active = new Set()
  let peak = 0
  let accept = () => true
  const server = createServer((socket) => {
    active.add(socket)
    peak = Math.max(peak, active.size)
    socket.on('error', () => socket.destroy())
    socket.on('close', () => active.delete(socket))
    if (!accept()) {
      socket.resume()
      return
    }
    const upstream = connect(port, '127.0.0.1')
    upstream.on('error', () => socket.destroy())
    socket.on('close', () => upstream.destroy())
    socket.pipe(upstream).pipe(socket)
  })
  return {
    server,
    active,
    peak: () => peak,
    mode: (callback) => {
      accept = callback
    },
  }
}
async function together(...operations) {
  // Drain outstanding reads before the relay, account service and fixtures close.
  const results = await Promise.allSettled(operations)
  for (const result of results) {
    if (result.status === 'rejected') throw result.reason
  }
}

async function deadline(read, started) {
  await read(catalog, 504)
  const elapsed = performance.now() - started
  assert.ok(elapsed >= 6800 && elapsed < 9500, 'active read deadline')
}

async function overflow(read, management) {
  await delay(300)
  const entered = performance.now()
  await read(catalog, 429)
  await management()
  assert.ok(performance.now() - entered < 2300, 'overflow or management was queued behind a read')
}

async function waiters(proxy, read, management, started) {
  await waitFor(() => proxy.active.size === 2)
  const queued = Array.from({ length: 8 }, async () => {
    const entered = performance.now()
    await read(catalog, 429)
    assert.ok(performance.now() - entered >= 2800, 'waiter rejected before queue timeout')
    assert.ok(performance.now() - started < 6000, 'waiter exceeded queue deadline')
  })
  await together(...queued, overflow(read, management))
}

async function saturation(proxy, read, management) {
  proxy.mode(() => false)
  const started = performance.now()
  await together(
    deadline(read, started),
    deadline(read, started),
    waiters(proxy, read, management, started),
  )
  await waitFor(() => proxy.active.size === 0)
  assert.equal(proxy.peak(), 2)
}
export async function budget({ fixture, record, sessions, request }, sql) {
  const [owner, , operator] = sessions
  const relay = proxy(fixture.port)
  relay.server.listen(0, '127.0.0.1')
  await once(relay.server, 'listening')
  try {
    const { connection } = await request(owner, {
      action: 'save',
      previous: null,
      replacement: fixture.secret,
      profile: {
        engine: record.engine,
        name: 'Workspace deadline ' + record.engine,
        target: { ...record.target, port: relay.server.address().port },
        external: null,
      },
    })
    const read = client(fixture, connection, operator)
    await waitFor(() => relay.active.size === 0)
    let attempts = 0
    relay.mode(() => {
      if (++attempts === 2) sql.elevate()
      return true
    })
    try {
      await read(catalog, 403)
    } finally {
      sql.restore()
    }
    assert.equal(attempts, 2)
    await waitFor(() => relay.active.size === 0)
    relay.mode(() => false)
    const controller = new AbortController()
    await together(
      assert.rejects(read(catalog, 200, {}, controller.signal), { name: 'AbortError' }),
      waitFor(() => relay.active.size === 1).finally(() => controller.abort()),
    )
    await waitFor(() => relay.active.size === 0)
    const manage = () =>
      request(owner, { action: 'check', id: record.id, revision: record.revision })
    relay.mode(() => true)
    const lock = fixture.engine === 'mysql' ? mysqlLock : postgresLock
    await lock(fixture, async (wait) => {
      await together(
        read({ kind: 'query', sql: 'SELECT id FROM read_items' }, 504),
        wait().then(manage),
      )
    })
    await waitFor(() => relay.active.size === 0)
    await saturation(relay, read, manage)
    await request(owner, { action: 'remove', id: connection.id, revision: connection.revision })
    console.log(
      fixture.engine +
        ' post-login drift, disconnect, two active, eight waiting and seven-second socket deadline passed.',
    )
  } finally {
    for (const socket of relay.active) socket.destroy()
    relay.server.close()
  }
}
