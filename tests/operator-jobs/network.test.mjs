import assert from 'node:assert/strict'
import { channel } from 'node:diagnostics_channel'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { setTimeout } from 'node:timers/promises'
import { check, fixture, primary } from './fixture.mjs'

test('the worker makes no outbound requests and the CLI bypasses environment proxies', async (t) => {
  const { origin, approved, request, cli, advance } = await fixture(t)
  const outbound = []
  const nodeHttp = channel('http.client.request.start')
  const undici = channel('undici:request:create')
  const httpRequest = ({ request }) => outbound.push(request.getHeader('host'))
  const fetchRequest = ({ request }) => outbound.push(new URL(request.origin).host)
  nodeHttp.subscribe(httpRequest)
  undici.subscribe(fetchRequest)
  t.after(() => {
    nodeHttp.unsubscribe(httpRequest)
    undici.unsubscribe(fetchRequest)
  })

  let proxyConnections = 0
  const proxy = createServer()
  proxy.on('connection', (socket) => {
    proxyConnections += 1
    socket.destroy()
  })
  await new Promise((resolve) => proxy.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise((resolve) => proxy.close(resolve)))
  const proxyUrl = 'http://127.0.0.1:' + proxy.address().port
  const env = {
    ...process.env,
    NODE_USE_ENV_PROXY: '1',
    HTTP_PROXY: proxyUrl,
    HTTPS_PROXY: proxyUrl,
    ALL_PROXY: proxyUrl,
    NO_PROXY: '',
  }
  const plan = await approved()
  assert.deepEqual([...new Set(outbound)], [new URL(origin).host])
  outbound.length = 0
  const { job } = check(await cli(primary, request(plan), env))
  advance(1000)
  await setTimeout(250)
  const status = { action: 'status', project: job.project, jobId: job.id }
  assert.equal(check(await cli(primary, status, env)).job.state, 'succeeded')
  assert.equal(proxyConnections, 0)
  assert.deepEqual(outbound, [])
})
