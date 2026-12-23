import assert from 'node:assert/strict'
import { request } from 'node:http'
import { once } from 'node:events'
import { docker, origin } from './sandbox.mjs'

export async function drain(id, password) {
  const body = JSON.stringify({ action: 'login', email: 'owner@fixture.test', password, code: '' })
  const req = request(origin + '/api/v1/identity', {
    method: 'POST',
    headers: {
      Origin: origin,
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(body),
      Expect: '100-continue',
      Connection: 'close',
    },
  })
  req.setTimeout(10000, () => req.destroy())
  const ready = once(req, 'continue')
  req.flushHeaders()
  await ready
  req.write(body.slice(0, 8))
  docker(['kill', '--signal', 'TERM', id])
  const reply = once(req, 'response')
  req.end(body.slice(8))
  const [response] = await reply
  assert.equal(response.statusCode, 200)
  response.resume()
  await once(response, 'end')
  assert.equal(docker(['wait', id]), '0')
  await assert.rejects(fetch(origin + '/api/health', { signal: AbortSignal.timeout(3000) }))
}
