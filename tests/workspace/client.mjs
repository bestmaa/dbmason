import assert from 'node:assert/strict'
import { origin, redacted } from '../identity/fixture.mjs'
export function client(fixture, { id, revision }, session) {
  const { engine, user, password, database } = fixture
  const base = {
    connection: { id, revision },
    user,
    password,
    database,
    host: engine === 'postgresql' ? null : '%',
  }
  return async (operation, expected = 200, fields = {}, signal, route = 'read') => {
    const body = JSON.stringify({ ...base, ...fields, operation })
    const response = await fetch(origin + '/api/v1/workspace/' + engine + '/' + route, {
      method: 'POST',
      headers: { Origin: origin, Cookie: session, 'Content-Type': 'application/json' },
      body: operation ? body : undefined,
      signal,
    })
    const value = await response.text()
    redacted(value)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.ok(Buffer.byteLength(value) <= 1048576)
    assert.equal(
      response.status,
      expected,
      engine +
        ' ' +
        (operation?.kind ?? route) +
        ' returned ' +
        response.status +
        ', expected ' +
        expected,
    )
    return JSON.parse(value)
  }
}
