import assert from 'node:assert/strict'
import { evaluation } from '../../scripts/project-access/server.mjs'

export const grant = (target = 'p5', overrides = {}) => ({
  action: 'propose',
  project: 'orchard',
  target,
  capability: 'read',
  minutes: 120,
  emergency: false,
  ...overrides,
})
export async function fixture(t) {
  let now = Date.UTC(2026, 0, 1)
  const app = await evaluation(() => now)
  t.after(() => app.close())
  async function send(token, input, expected = 200, origin = app.origin) {
    const headers = { 'Content-Type': 'application/json', Origin: origin }
    if (token) headers.Authorization = 'Bearer ' + token
    const response = await fetch(app.origin + '/api', {
      method: 'POST',
      headers,
      body: JSON.stringify(input),
    })
    assert.equal(response.status, expected, input.action + ' HTTP result')
    assert.equal(response.headers.get('cache-control'), 'no-store')
    const result = await response.json()
    if (expected !== 200) assert.deepEqual(result, { error: 'Request denied' })
    return result
  }
  async function login(actor) {
    const { token } = await send(null, { action: 'login', actor, key: app.keys.get(actor) })
    return (input, expected, origin) => send(token, input, expected, origin)
  }
  async function approve(input = grant()) {
    const owner = await login('p1')
    const { id } = await owner(input)
    for (const actor of ['p2', input.project === 'orchard' ? 'p3' : 'p4']) {
      await (
        await login(actor)
      )({ action: 'approve', id })
    }
    return id
  }
  async function issue(input) {
    const id = await approve(input)
    await (
      await login('p1')
    )({ action: 'execute', id })
    return id
  }
  return {
    ...app,
    login,
    send,
    approve,
    issue,
    advance: (minutes) => {
      now += minutes * 60_000
    },
  }
}
