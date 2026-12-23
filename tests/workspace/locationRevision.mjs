import assert from 'node:assert/strict'
import { client } from './client.mjs'
import { favorite, list, locationFor, matches, query, ref } from './locationClient.mjs'

export async function staleLocation(context, api) {
  const { fixture, record, sessions, request, db } = context
  const [owner, , operator] = sessions
  const profile = {
    engine: fixture.engine,
    name: 'Location revision fixture',
    target: record.target,
    external: null,
  }
  const { connection } = await request(owner, {
    action: 'save',
    previous: null,
    replacement: fixture.secret,
    profile,
  })
  let current = connection
  const old = locationFor(connection, fixture.database)
  try {
    await client(fixture, connection, operator)(query('SELECT id FROM read_items WHERE id=19'))
    assert.ok((await api(list)).recent.some((item) => matches(item, old)))
    assert.ok((await api(favorite(old, true))).favorites.some((item) => matches(item, old)))
    ;({ connection: current } = await request(owner, {
      action: 'save',
      previous: ref(current),
      replacement: null,
      profile: { ...profile, name: 'Changed location fixture' },
    }))
    assert.ok(
      ![...(await api(list)).favorites, ...(await api(list)).recent].some((item) =>
        matches(item, old),
      ),
    )
    await api(favorite(old, true), 409)
    await client(fixture, current, operator)(query('SELECT id FROM read_items WHERE id=19'))
    const updated = locationFor(current, fixture.database)
    assert.ok((await api(favorite(updated, true))).favorites.some((item) => matches(item, updated)))
    await request(owner, { action: 'remove', ...ref(current) })
    current = undefined
    assert.ok(
      ![...(await api(list)).favorites, ...(await api(list)).recent].some(
        (item) => item.connection.id === connection.id,
      ),
    )
    assert.equal(
      db
        .prepare('SELECT count(*) n FROM workspace_locations WHERE connection_id=?')
        .get(connection.id).n,
      0,
    )
  } finally {
    if (current) await request(owner, { action: 'remove', ...ref(current) })
  }
}
