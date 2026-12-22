import assert from 'node:assert/strict'
import { endpoint, origin, password, redacted } from './fixture.mjs'

export const credentials = (id, code = '') => ({
  action: 'login',
  email: 'user' + id + '@fixture.test',
  password,
  code,
})
export async function send(command, session = '', source = origin, expected = 200) {
  const headers = { 'Content-Type': 'application/json', Origin: source, Cookie: session }
  const response = await fetch(endpoint, { method: 'POST', body: JSON.stringify(command), headers })
  assert.equal(response.status, expected, command.action + ' response')
  const text = await response.text()
  redacted(text)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  const cookie = response.headers.get('set-cookie')
  if (expected !== 200) {
    assert.ok(!cookie, 'Unexpected session cookie')
    return null
  }
  if (command.action === 'login' || command.action === 'setup') {
    assert.ok(
      /^__Host-dbmason=[a-f0-9]{64}; Secure; HttpOnly; SameSite=Strict; Path=\/; Max-Age=900$/.test(
        cookie ?? '',
      ),
      'Invalid session cookie properties',
    )
    return cookie.split(';')[0]
  }
  return JSON.parse(text)
}
export async function current(session = '') {
  const response = await fetch(endpoint, { headers: { Cookie: session } })
  assert.equal(response.status, 200)
  const text = await response.text()
  redacted(text)
  return JSON.parse(text).user
}
export async function catalog(session, expected) {
  for (const path of ['/workspace/postgresql/catalog', '/catalog/mysql']) {
    const response = await fetch(origin + '/api/v1' + path, { headers: { Cookie: session } })
    assert.equal(response.status, expected)
    redacted(await response.text())
  }
}
