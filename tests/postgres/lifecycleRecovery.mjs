import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import pg from 'pg'
import { protect } from '../identity/fixture.mjs'

export async function postgresRecovery(
  fixture,
  sql,
  { request, admin, create, call, schema, name },
) {
  const { username, secret, database, port } = fixture
  const manager = 'manager_' + name
  const password = randomBytes(24).toString('hex')
  protect(password)
  sql(`CREATE ROLE ${manager} CREATEROLE LOGIN PASSWORD '${password}';
 GRANT SELECT (oid,rolname,rolcanlogin,rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls,xmin) ON pg_catalog.pg_authid TO ${manager};
 GRANT CONNECT ON DATABASE ${schema} TO ${manager} WITH GRANT OPTION;`)
  const { connection } = await request(admin, {
    action: 'save',
    previous: null,
    replacement: password,
    profile: {
      engine: 'postgresql',
      name: 'Limited manager',
      external: null,
      target: { username: manager, host: 'localhost', port, sslMode: 'verify-full', database },
    },
  })
  const attempted = { ...create, name: 'partial_' + name, connect: [schema, database] }
  const review = await call(attempted, null, 200, admin, connection)
  await call(attempted, review.proof, 502, admin, connection)
  assert.equal(sql(`SELECT count(*) FROM pg_roles WHERE rolname='${attempted.name}'`), '0')
  await request(admin, { action: 'remove', id: connection.id, revision: connection.revision })
  const lock = new pg.Client({
    host: '127.0.0.1',
    user: username,
    password: secret,
    database,
    port,
    ssl: false,
  })
  await lock.connect()
  try {
    const change = { ...create, name: 'interrupted_' + name }
    const plan = await call(change)
    await lock.query('SELECT pg_advisory_lock(hashtext($1))', [change.name])
    const pending = call(change, plan.proof, 502)
    const stop = `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE usename='${username}' AND datname='${database}' AND wait_event='advisory' AND pg_backend_pid()=ANY(pg_blocking_pids(pid))`
    let killed = false
    for (let n = 0; n < 80 && !killed; n++) {
      await delay(30)
      killed = (await lock.query(stop)).rowCount === 1
    }
    await pending
    assert.ok(killed)
    assert.equal(sql(`SELECT count(*) FROM pg_roles WHERE rolname='${change.name}'`), '0')
  } finally {
    await lock.end()
  }
}
