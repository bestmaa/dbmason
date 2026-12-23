import assert from 'node:assert/strict'
import { origin, redacted } from '../identity/fixture.mjs'

export function locations(session) {
  return async (command, expected = 200, source = origin) => {
    const response = await fetch(origin + '/api/v1/locations', {
      method: 'POST',
      headers: { Origin: source, Cookie: session, 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
    })
    assert.equal(response.status, expected, command.action)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    const text = await response.text()
    redacted(text)
    return expected === 200 ? JSON.parse(text) : undefined
  }
}

export const list = { action: 'list' }
export const clear = { action: 'clearRecent' }
export const favorite = (location, enabled) => ({ action: 'setFavorite', location, enabled })
export const ref = ({ id, revision }) => ({ id, revision })
export const locationFor = (record, database) => ({ connection: ref(record), database })
export const query = (sql) => ({ kind: 'query', sql })

export function matches(item, selected) {
  return (
    item.connection.id === selected.connection.id &&
    item.connection.revision === selected.connection.revision &&
    item.database === selected.database
  )
}
