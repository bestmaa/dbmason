import { DatabaseSync } from 'node:sqlite'
import assert from 'node:assert/strict'
import { generateTotpCode } from '../../src/auth/two-factor/totp.ts'
import { redacted, endpoint, origin, key, password, recovery, secret, run } from './fixture.mjs'
import { credentials, catalog, current, send } from './client.mjs'
import { roleScreens, enrollment } from './browser.mjs'
import { localeSetupScreen, localeScreens } from './localeScreen.mjs'

async function setup(db, file) {
  const command = { action: 'setup', name: 'First', email: 'first@fixture.test', password, key }
  await send({ ...command, key: 'invalid' }, '', origin, 401)
  await send(command, '', 'https://example.invalid', 403)
  const attempts = await Promise.all(
    [command, { ...command, email: 'other@fixture.test' }].map((data) =>
      fetch(endpoint, {
        method: 'POST',
        headers: { Origin: origin, 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }),
    ),
  )
  assert.deepEqual(attempts.map((r) => r.status).sort(), [200, 409])
  assert.equal(db.prepare("SELECT count(*) n FROM user_roles WHERE role='owner'").get().n, 1)
  assert.equal(db.prepare('SELECT count(*) n FROM users').get().n, 1)
  assert.equal(db.prepare('SELECT count(*) n FROM sessions').get().n, 1)
  const session = attempts
    .find((r) => r.ok)
    .headers.get('set-cookie')
    .split(';')[0]
  assert.ok((await current(session)).manage)
  const writer = new DatabaseSync(file)
  try {
    writer.exec(
      "CREATE TRIGGER interrupt_logout BEFORE INSERT ON audit_events WHEN NEW.action='identity.logout' AND NEW.outcome='succeeded' BEGIN SELECT RAISE(ABORT,'fixture'); END",
    )
    await send({ action: 'logout' }, session, origin, 503)
    assert.ok((await current(session)).manage)
    assert.equal(
      db.prepare("SELECT count(*) n FROM audit_events WHERE action='identity.logout'").get().n,
      0,
    )
  } finally {
    writer.exec('DROP TRIGGER IF EXISTS interrupt_logout')
    writer.close()
  }
  await send({ action: 'logout' }, session)
  assert.equal(await current(session), null)
}

async function migrated(db) {
  const format = () =>
    db.prepare('SELECT password_format FROM users WHERE id=5').get().password_format
  await send(credentials(5), '', origin, 401)
  await send(credentials(5, 'invalid'), '', origin, 401)
  assert.equal(format(), 'payload')
  assert.equal(db.prepare('SELECT count(*) n FROM sessions').get().n, 0)
  const code = generateTotpCode(secret)
  const session = await send(credentials(5, code))
  assert.equal(format(), 'argon2id')
  assert.ok((await current(session)).enrolled)
  await send(credentials(5, code), '', origin, 401)
  const redeem = () =>
    fetch(endpoint, {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials(5, recovery)),
    })
  const concurrent = await Promise.all([redeem(), redeem()])
  assert.deepEqual(concurrent.map((r) => r.status).sort(), [200, 401])
  assert.equal(
    db.prepare('SELECT two_factor_recovery_code_hashes hashes FROM users WHERE id=5').get().hashes,
    '[]',
  )
  for (let i = 0; i < 4; i++) await send(credentials(5, recovery), '', origin, 401)
  assert.equal(
    db
      .prepare('SELECT unixepoch(two_factor_locked_until)>unixepoch() locked FROM users WHERE id=5')
      .get().locked,
    1,
  )
  await send(credentials(5, generateTotpCode(secret, Date.now() + 30000)), '', origin, 401)
}

async function policies() {
  const sessions = []
  const access = { action: 'access', password, id: 3, roles: ['viewer'], suspended: false }
  for (const [index, role] of ['owner', 'admin', 'operator', 'viewer'].entries()) {
    const token = await send(credentials(index + 1))
    sessions.push(token)
    const actor = await current(token)
    assert.deepEqual(actor.roles, [role])
    await catalog(token, role === 'viewer' ? 403 : 200)
    await send({ action: 'members', after: 0 }, token, origin, index < 2 ? 200 : 403)
    if (index >= 2) await send(access, token, origin, 403)
  }
  const [owner, admin, operator] = sessions
  await send({ ...access, id: 1 }, admin, origin, 403)
  await send({ ...access, roles: ['owner', 'admin'] }, admin, origin, 403)
  await send({ ...access, id: 2, roles: ['owner'] }, admin, origin, 403)
  await send({ ...access, id: 1, suspended: true }, admin, origin, 403)
  const foreign = 'https://example.invalid'
  await send(access, owner, foreign, 403)
  await send({ ...access, password: 'wrong' }, owner, origin, 401)
  await send({ ...access, id: 1 }, owner, origin, 409)
  await send({ ...access, id: 1, roles: ['owner'], suspended: true }, owner, origin, 409)
  await send({ ...access, roles: [] }, owner, origin, 400)
  await send({ ...access, roles: ['unknown'] }, owner, origin, 400)
  await send(
    { action: 'login', email: 'user1@fixture.test', password, roles: ['owner'] },
    '',
    origin,
    400,
  )
  assert.equal((await fetch(endpoint + '?extra=1')).status, 400)
  assert.equal((await fetch(endpoint, { method: 'POST' })).status, 403)
  assert.equal(
    (
      await fetch(origin + '/api/v1/session', {
        method: 'POST',
        headers: { Origin: origin },
        body: key,
      })
    ).status,
    401,
  )
  await catalog(operator, 200)
  await send(access, admin)
  await catalog(operator, 401)
  const changed = await send(credentials(3))
  await catalog(changed, 403)
  await send({ ...access, suspended: true }, owner)
  assert.equal(await current(changed), null)
  await send(credentials(3), '', origin, 401)
  await send({ ...access, roles: ['operator'] }, owner)
  await send({ action: 'logout' }, owner)
  await catalog(owner, 401)
  await send({ action: 'members', after: 0 }, owner, origin, 401)
  const session = await send(credentials(4))
  const next = await send(credentials(4))
  const enrollment = await send({ action: 'prepare', password }, session)
  await send(
    {
      action: 'enable',
      password,
      challenge: enrollment.challenge,
      code: generateTotpCode(enrollment.secret),
    },
    next,
    origin,
    401,
  )
  assert.equal((await current(session)).enrolled, false)
}

export async function verifyIdentity(browser, binary, targets, migrations) {
  await run(binary, targets, true, async (db, file) => {
    await localeSetupScreen(browser)
    await setup(db, file)
  })
  console.log('Concurrent first-owner setup passed.')
  await run(
    binary,
    targets,
    false,
    async (db) => {
      if (migrations > 1) {
        await migrated(db)
        console.log('Enrolled account migration, replay checks and recovery limits passed.')
      } else {
        const session = await send(credentials(5))
        assert.equal((await current(session)).enrolled, false)
        assert.equal(
          db.prepare('SELECT password_format FROM users WHERE id=5').get().password_format,
          'argon2id',
        )
        await send({ action: 'logout' }, session)
      }
      await policies()
      console.log('Direct role policy, origin checks and session revocation passed.')
      await localeScreens(browser)
      await roleScreens(browser)
      console.log('Account navigation and catalog access passed for all four roles.')
      await enrollment(browser)
      for (let i = 0; i < 5; i++)
        await send({ ...credentials(3), password: 'incorrect' }, '', origin, 401)
      await send(credentials(3), '', origin, 401)
      const events = db.prepare('SELECT * FROM audit_events').all()
      redacted(JSON.stringify(events))
      for (const action of [
        'identity.create',
        'identity.login',
        'identity.access',
        'identity.enable',
        'identity.disable',
        'inventory.catalog',
      ]) {
        assert.ok(
          events.some((e) => e.action === action && e.outcome === 'succeeded' && e.actor_id > 0),
          action,
        )
      }
      assert.ok(
        events.some(
          (e) => e.action === 'identity.login' && JSON.parse(e.message).reason === 'denied',
        ),
      )
      console.log('Enrollment, recovery and factor removal passed.')
    },
    undefined,
    migrations,
  )
}
