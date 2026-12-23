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
async function saturation(proxy, read, management) {
  proxy.mode(() => false)
  const started = Date.now()
  const first = read(catalog, 504)
  const second = read(catalog, 504)
  await waitFor(() => proxy.active.size === 2)
  const queued = Array.from({ length: 8 }, async () => {
    const entered = Date.now()
    await read(catalog, 429)
    return Date.now() - entered
  })
  await delay(300)
  const overflow = Date.now()
  await read(catalog, 429)
  await management()
  assert.ok(Date.now() - overflow < 2300, 'overflow or management was queued behind a read')
  const waits = await Promise.all(queued)
  assert.ok(waits.every((ms) => ms >= 2800))
  assert.ok(Date.now() - started >= 2800 && Date.now() - started < 6000)
  await Promise.all([first, second])
  assert.ok(Date.now() - started >= 6800 && Date.now() - started < 9500)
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
    const closed = assert.rejects(read(catalog, 200, {}, controller.signal), { name: 'AbortError' })
    await waitFor(() => relay.active.size === 1)
    controller.abort()
    await closed
    await waitFor(() => relay.active.size === 0)
    const manage = () =>
      request(owner, { action: 'check', id: record.id, revision: record.revision })
    relay.mode(() => true)
    const lock = fixture.engine === 'mysql' ? mysqlLock : postgresLock
    await lock(fixture, async (wait) => {
      const blocked = read({ kind: 'query', sql: 'SELECT id FROM read_items' }, 504)
      await wait()
      await manage()
      await blocked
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
