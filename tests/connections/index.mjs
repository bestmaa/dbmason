import { passed } from '../release/matrix.mjs'
import { enableChanges, recordChanges } from '../postgres/recordChanges.mjs'
import { recordScreen } from '../postgres/recordScreen.mjs'
import { doctor } from './doctor.mjs'
import { profiles } from './profiles.mjs'
import { legacyProfiles, seedProfiles } from './profileLegacy.mjs'
import { schemas } from '../postgres/schemas.mjs'
import { mysqlScoped } from '../mysql/scoped.mjs'
import { scoped } from '../postgres/scoped.mjs'
import { grantPlans } from './grantPlan.mjs'
import { mysqlPrivileges } from '../mysql/privileges.mjs'
import { privileges } from '../postgres/privileges.mjs'
import { audit } from './audit.mjs'
import { execFileSync } from 'node:child_process'
import { workspace } from '../workspace/index.mjs'
import { lifecycle } from './lifecycle.mjs'
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { createServer } from 'node:net'
import { once } from 'node:events'
import { origin, protect, redacted, run } from '../identity/fixture.mjs'
import { credentials, send } from '../identity/client.mjs'
import { screens } from './browser.mjs'
import { DatabaseSync } from 'node:sqlite'
import {
  decryptConnectionSecret,
  encryptConnectionSecret,
} from '../../src/modules/database-manager/infrastructure/security/credentialVault.ts'

const url = origin + '/api/v1/connections'
const request = async (session, command, expected = 200) => {
  const response = await fetch(url, {
    method: 'POST',
    headers: { Origin: origin, Cookie: session, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
  })
  const text = await response.text()
  redacted(text)
  assert.ok(
    [expected].flat().includes(response.status),
    command.action + ' expected ' + expected + ' received ' + response.status,
  )
  return response.ok || (response.status === 503 && text) ? JSON.parse(text) : null
}
const reference = ({ id, revision }) => ({ id, revision })
const operation = (action, record) => ({ action, ...reference(record) })
function profile({ engine, port, username, database }) {
  return {
    name: engine + ' fixture',
    engine,
    target: { host: 'localhost', port, sslMode: 'verify-full', database, username },
    external: { host: 'external.invalid', port, sslMode: 'verify-full' },
  }
}
function encrypted(db, id) {
  return db.prepare('SELECT envelope FROM credential_envelopes WHERE public_id=?').get(id)?.envelope
}
async function timeoutCheck(owner, update, fixture) {
  const sockets = new Set()
  const server = createServer((socket) => {
    sockets.add(socket)
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const target = { ...update.profile.target, port: server.address().port }
    const changed = { ...update, profile: { ...update.profile, target } }
    await request(owner, changed, 400)
    assert.equal(sockets.size, 0)
    await request(owner, { ...changed, replacement: fixture.secret }, 504)
  } finally {
    for (const socket of sockets) socket.destroy()
    server.close()
  }
}
async function exercise(db, file, fixture, [owner, admin, operator, viewer]) {
  const { secret, user, password } = fixture
  protect(secret, password)
  const proposed = profile(fixture)
  const save = { action: 'save', profile: proposed, previous: null, replacement: secret }
  await request(viewer, save, 403)
  await request(operator, save, 403)
  const { connection } = await request(owner, save)
  const update = { ...save, previous: reference(connection), replacement: null }
  const original = encrypted(db, connection.id)
  assert.ok(decryptConnectionSecret(connection.id, original).password === secret)
  const check = operation('check', connection)
  await request(operator, check)
  await request(viewer, check, 403)
  for (const session of [operator, viewer]) {
    const listed = await request(session, { action: 'list' })
    const row = listed.connections.find((r) => r.id === connection.id)
    assert.deepEqual(Object.keys(row).sort(), [
      'capabilities',
      'engine',
      'environment',
      'id',
      'name',
      'revision',
    ])
    assert.equal(row.environment, 'unknown')
    assert.deepEqual(row.capabilities, {
      read: session === operator,
      activity: true,
      manage: false,
    })
    const metrics = await request(session, operation('activity', row))
    assert.ok(metrics.sessions > 0 && metrics.capacity > 0 && metrics.uptime >= 0)
    await request(session, { ...operation('activity', row), revision: 'stale' }, 409)
    await request(session, update, 403)
    await request(session, operation('remove', connection), 403)
    await request(session, operation('principals', connection), 403)
  }
  const { principals } = await request(owner, operation('principals', connection))
  assert.ok(principals.includes(user))
  assert.ok(!principals.includes(fixture.username))
  const mismatch = { ...proposed, target: { ...proposed.target, host: '127.0.0.1' } }
  await request(admin, { ...update, profile: mismatch }, 400)
  await request(admin, { ...update, profile: mismatch, replacement: secret }, 502)
  await request(
    owner,
    {
      ...update,
      profile: { ...proposed, target: { ...proposed.target, host: 'unlisted.invalid' } },
      replacement: secret,
    },
    403,
  )
  await request(owner, { ...update, replacement: randomBytes(20).toString('hex') }, 502)
  await timeoutCheck(owner, update, fixture)
  assert.ok(encrypted(db, connection.id) === original)
  await request(owner, check)
  const renamed = { ...proposed, name: 'Renamed ' + fixture.engine }
  const edit = { ...update, profile: renamed }
  const writer = new DatabaseSync(file)
  try {
    writer.exec(
      "CREATE TRIGGER fail_write BEFORE UPDATE ON credential_envelopes BEGIN SELECT RAISE(ABORT, 'fixture'); END",
    )
    await request(owner, edit, 503)
    assert.ok(encrypted(db, connection.id) === original)
    await request(owner, check)
  } finally {
    writer.exec('DROP TRIGGER IF EXISTS fail_write')
    writer.close()
  }
  const attempts = await Promise.all(
    [owner, admin].map((session) =>
      fetch(url, {
        method: 'POST',
        headers: { Origin: origin, Cookie: session, 'Content-Type': 'application/json' },
        body: JSON.stringify(edit),
      }),
    ),
  )
  assert.deepEqual(attempts.map((r) => r.status).sort(), [200, 409])
  for (const response of attempts) redacted(await response.clone().text())
  const latest = (await attempts.find((r) => r.ok).json()).connection
  assert.equal(latest.id, connection.id)
  assert.deepEqual(latest.external, proposed.external)
  await request(admin, update, 409)
  const changed = { ...proposed, target: { ...proposed.target, username: user } }
  const replaced = (
    await request(admin, {
      ...update,
      previous: reference(latest),
      profile: changed,
      replacement: password,
    })
  ).connection
  assert.ok(
    decryptConnectionSecret(connection.id, encrypted(db, connection.id)).password === password,
  )
  await request(owner, operation('check', replaced))
  const restored = (await request(owner, { ...save, previous: reference(replaced) })).connection
  assert.equal(restored.id, connection.id)
  return restored
}

function seedEnvironment(db, fixture, migrations, id, publicId, name) {
  const { target, external } = profile(fixture)
  const envelope = encryptConnectionSecret(publicId, { ...target, password: fixture.secret })
  const imported = {
    name,
    engine: fixture.engine,
    target,
    external: migrations >= 3 ? external : null,
  }
  db.prepare(
    `INSERT INTO database_connections
    (id,public_id,name,engine,host,port,username,maintenance_database,ssl_mode,encrypted_secret,created_by_id)
    VALUES(?,?,?,?,?,?,?,?,?,?,1)`,
  ).run(
    id,
    publicId,
    name,
    fixture.engine,
    target.host,
    target.port,
    target.username,
    target.database,
    target.sslMode,
    envelope,
  )
  if (migrations >= 3) {
    db.prepare(
      'UPDATE database_connections SET external_host=?,external_port=?,external_ssl_mode=? WHERE public_id=?',
    ).run(external.host, external.port, external.sslMode, publicId)
  }
  return createHash('sha256')
    .update(JSON.stringify([publicId, imported, envelope]))
    .digest('hex')
}

export async function verifyConnections(browser, binary, targets, fixtures, migrations) {
  const compare = await legacyProfiles(fixtures)
  const baseline = fixtures[0]
  const fingerprint = 'original-fixture'
  const development = 'development-location-fixture'
  const local = { ...targets }
  const seed = (db) => {
    seedProfiles(db)
    const productionRevision = seedEnvironment(
      db,
      baseline,
      migrations,
      19,
      fingerprint,
      'Imported',
    )
    const developmentRevision = seedEnvironment(
      db,
      baseline,
      migrations,
      20,
      development,
      'ZZ development location',
    )
    enableChanges(local, baseline, development, developmentRevision)
    local.DBMASON_ENVIRONMENTS = JSON.stringify({
      [productionRevision]: 'production',
      [developmentRevision]: 'development',
    })
  }
  await run(
    binary,
    local,
    false,
    async (db, file, pid, logs) => {
      const sessions = await Promise.all([1, 2, 3, 4].map((i) => send(credentials(i))))
      const owner = sessions[0]
      await request('', { action: 'list' }, 401)
      const seeded = (await request(owner, { action: 'list' })).connections
      const original = seeded.find((row) => row.id === fingerprint)
      const alternate = seeded.find((row) => row.id === development)
      assert.equal(original.id, fingerprint)
      assert.equal(original.environment, 'production')
      assert.equal(alternate.environment, 'development')
      assert.equal(alternate.target.database, original.target.database)
      assert.deepEqual(original.external, migrations >= 3 ? profile(baseline).external : null)
      await request(owner, operation('check', original))
      await recordChanges(request, baseline, alternate, sessions, db)
      await recordScreen(browser, baseline)
      const sealed = encrypted(db, fingerprint)
      await compare()
      const saved = []
      const verifyReaders = []
      const expired = []
      for (const fixture of fixtures) {
        saved.push(await exercise(db, file, fixture, sessions))
        await doctor(request, db, file, fixture, saved.at(-1), sessions, logs)
        await lifecycle(request, db, file, fixture, saved.at(-1), sessions)
        await privileges(request, fixture, saved.at(-1), sessions, db)
        await mysqlPrivileges(request, fixture, saved.at(-1), sessions, profile)
        const verifyExpiry = await grantPlans(request, db, file, fixture, saved.at(-1), sessions)
        if (fixture.engine === 'postgresql')
          await scoped(request, db, fixture, saved.at(-1), sessions)
        else await mysqlScoped(request, db, file, fixture, saved.at(-1), sessions)
        await schemas(request, db, fixture, saved.at(-1), sessions, profile)
        await profiles(request, file, fixture, saved.at(-1), sessions)
        if (verifyExpiry) expired.push(verifyExpiry)
        verifyReaders.push(
          await workspace({ fixture, record: saved.at(-1), sessions, db, pid, request }),
        )
        passed(fixture.engine)
        console.log(
          fixture.engine + ' verified TLS, rollback, concurrent edits and role boundaries passed.',
        )
      }
      const protocols = execFileSync(
        'cargo',
        [
          '+1.97.1',
          'test',
          '--locked',
          'workspace_protocol',
          '--',
          '--ignored',
          '--format',
          'pretty',
          '--color',
          'never',
        ],
        { cwd: 'apps/api', env: { ...process.env, ...targets }, encoding: 'utf8' },
      )
      for (const engine of ['postgresql', 'mysql']) {
        assert.ok(
          protocols.includes('::' + engine + '::protocol::workspace_protocol ... ok'),
          engine + ' protocol missing',
        )
      }
      for (const record of saved) await request(owner, operation('check', record))
      for (const check of expired) await check()
      await compare()
      await screens(browser, fixtures, db, file)
      for (const verify of verifyReaders) await verify()
      console.log('Redacted previews and one-time URLs passed in Chromium.')
      for (const fixture of fixtures) {
        const { connections } = await request(owner, { action: 'list' })
        const record = connections.find(
          (row) => row.id === saved.find((item) => item.engine === fixture.engine).id,
        )
        assert.deepEqual(await request(owner, operation('remove', record)), {
          deleted: true,
          remoteServerChanged: false,
        })
        assert.equal(encrypted(db, record.id), undefined)
        await request(owner, operation('check', record), 409)
        const readded = await request(owner, {
          action: 'save',
          previous: null,
          profile: profile(fixture),
          replacement: fixture.secret,
        })
        await request(owner, operation('check', readded.connection))
      }
      assert.ok(encrypted(db, fingerprint) === sealed)
      await request(owner, operation('check', original))
      await request(owner, operation('check', alternate))
      await audit(db, file, sessions, logs())
      console.log('Local removal retained both remote databases, logins and the imported entry.')
    },
    seed,
    migrations,
  )
}
