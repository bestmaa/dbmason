import { createServer } from 'node:net'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { encryptConnectionSecret } from '../../src/modules/database-manager/infrastructure/security/credentialVault.ts'
import { protect, redacted } from '../identity/fixture.mjs'
import { account, sequence, dbName, mysqlCases, postgresCases } from './doctorFixture.mjs'

function temporary(file, f, host) {
  const store = new DatabaseSync(file)
  const id = randomUUID()
  const target = {
    host,
    port: f.port,
    database: f.database,
    username: f.username,
    sslMode: 'verify-full',
  }
  const envelope = encryptConnectionSecret(id, { ...target, password: f.secret })
  try {
    store
      .prepare(
        `INSERT INTO connections
    (public_id,name,engine,host,port,maintenance_database,username,ssl_mode,created_by_id,created_at,updated_at)
    VALUES(?,'Offline import',?,?,?,?,?,'verify-full',1,datetime('now'),datetime('now'))`,
      )
      .run(id, f.engine, host, f.port, f.database, f.username)
    store.prepare('INSERT INTO credential_envelopes VALUES(?,?)').run(id, envelope)
    return id
  } finally {
    store.close()
  }
}

function expectChecks(checks, expected) {
  for (const [key, value] of Object.entries(expected))
    assert.equal(checks[key], value, key + ' · ' + JSON.stringify(checks))
}

export async function doctor(
  request,
  db,
  file,
  f,
  { id, revision },
  [owner, admin, operator, viewer],
  logs,
) {
  const pg = f.engine === 'postgresql'
  if (pg) await postgresCases(f)
  else mysqlCases(f)
  const wrong = randomUUID()
  protect(wrong)
  const cmd = {
    action: 'doctor',
    connection: { id, revision },
    database: dbName,
    login: { user: account, password: f.password },
    ...(pg ? { schema: 'public', sequence } : { host: '%' }),
  }
  const run = async (patch = {}, status = 200, actor = admin) => {
    const result = await request(actor, { ...cmd, ...patch }, status)
    if (!result) return
    assert.equal(result.engine, f.engine)
    assert.doesNotMatch(
      JSON.stringify(result),
      /startup_|localhost|127\.0\.0\.1|SELECT |password|postgres:|mysql:/i,
    )
    return result.checks
  }
  for (const actor of [operator, viewer]) await run({}, 403, actor)
  await run({ connection: { id, revision: 'old' } }, 409)
  await run({ port: f.port }, 400)
  await run({ sql: 'SELECT 1' }, 400)
  await run(pg ? { host: '%' } : { sequence }, 400)
  const ok = await run()
  expectChecks(ok, {
    policy: 'passed',
    reachable: 'passed',
    certificate: 'passed',
    login: 'passed',
    identity: 'passed',
    database: 'passed',
    metadata: 'passed',
    writable: 'passed',
    createTable: 'passed',
    migration: 'passed',
  })
  if (pg) {
    expectChecks(ok, {
      schema: 'passed',
      usage: 'passed',
      createSchema: 'failed',
      sequence: 'passed',
    })
    expectChecks(await run({ schema: 'missing_space' }), {
      schema: 'failed',
      createSchema: 'failed',
      usage: 'skipped',
      sequence: 'skipped',
      createTable: 'skipped',
      migration: 'skipped',
    })
    expectChecks(await run({ schema: 'private_schema' }), {
      schema: 'passed',
      usage: 'failed',
      createTable: 'failed',
      sequence: 'skipped',
      migration: 'failed',
    })
    expectChecks(await run({ sequence: 'restricted_counter' }), { sequence: 'failed' })
    expectChecks(await run({ database: 'startup_hidden' }), {
      login: 'passed',
      database: 'passed',
      metadata: 'unknown',
      issue: 'metadata',
      migration: 'skipped',
      createSchema: 'skipped',
    })
    expectChecks(await run({ login: null }, 200, owner), { createSchema: 'passed' })
    const untouched = f.execute(
      ['psql', '-XqAt', '-U', f.username, '-d', dbName],
      "SELECT to_regclass('public.startup_check'),to_regnamespace('application'),last_value,is_called FROM public.startup_counter",
    )
    assert.equal(untouched, '||1|f')
  } else {
    expectChecks(ok, {
      schema: 'skipped',
      createSchema: 'skipped',
      sequence: 'skipped',
      alter: 'passed',
      insert: 'passed',
      index: 'passed',
    })
    expectChecks(await run({ host: 'localhost' }), {
      issue: 'identity',
      login: 'passed',
      identity: 'failed',
      metadata: 'skipped',
      migration: 'skipped',
    })
  }
  expectChecks(await run({ login: { user: account, password: wrong } }), {
    issue: 'login',
    certificate: 'passed',
    login: 'failed',
    database: 'skipped',
    metadata: 'skipped',
    migration: 'skipped',
  })
  expectChecks(await run({ database: 'startup_denied' }), {
    issue: 'denied',
    login: 'passed',
    database: 'failed',
    identity: 'skipped',
    createTable: 'skipped',
  })
  if (!pg) {
    expectChecks(await run({ database: 'startup_missing' }), {
      issue: 'denied',
      login: 'passed',
      database: 'failed',
    })
  }
  expectChecks(await run({ database: 'startup_missing', login: null }), {
    issue: 'missing',
    login: 'passed',
    database: 'failed',
    metadata: 'skipped',
  })
  for (const host of ['outside.invalid', '127.0.0.1']) {
    const key = temporary(file, f, host)
    const row = (await request(owner, { action: 'list' })).connections.find((r) => r.id === key)
    const connection = { id: key, revision: row.revision }
    try {
      const report = await run({ connection })
      expectChecks(
        report,
        host === 'outside.invalid'
          ? { policy: 'failed', reachable: 'skipped', certificate: 'skipped', login: 'skipped' }
          : {
              policy: 'passed',
              reachable: 'passed',
              certificate: 'failed',
              login: 'skipped',
              issue: 'tls',
            },
      )
    } finally {
      await request(owner, { action: 'remove', ...connection })
    }
  }
  if (pg) {
    const sockets = new Set()
    const server = createServer((socket) => {
      sockets.add(socket)
      socket.on('error', () => socket.destroy())
      socket.once('close', () => sockets.delete(socket))
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const id = temporary(file, { ...f, port: server.address().port }, '127.0.0.1')
    const row = (await request(owner, { action: 'list' })).connections.find((r) => r.id === id)
    const connection = { id, revision: row.revision }
    try {
      const start = Date.now()
      const delayed = await run({ connection })
      expectChecks(delayed, {
        reachable: 'passed',
        certificate: 'unknown',
        login: 'skipped',
        issue: 'timeout',
      })
      assert.ok(Date.now() - start < 15000)
      server.close()
      for (const socket of sockets) socket.destroy()
      expectChecks(await run({ connection }), {
        policy: 'passed',
        reachable: 'failed',
        certificate: 'skipped',
        login: 'skipped',
      })
    } finally {
      if (server.listening) server.close()
      for (const socket of sockets) socket.destroy()
      await request(owner, { action: 'remove', ...connection })
    }
  }
  const events = db.prepare("SELECT * FROM audit_events WHERE action='connections.doctor'").all()
  assert.ok(events.length >= 10)
  const output = JSON.stringify(events) + logs()
  redacted(output)
  assert.doesNotMatch(
    output,
    /startup_|outside\.invalid|password authentication failed|access denied for user|SELECT current_user/i,
  )
  console.log(
    f.engine + ' doctor, network policy, TLS, login, authorization, metadata and redaction passed.',
  )
}
