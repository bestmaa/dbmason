import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { origin, protect, redacted } from '../identity/fixture.mjs'

async function review(session, view = 'all', expected = 200, method = 'GET', cursor = 'latest') {
  const response = await fetch(origin + '/api/v1/audit/' + view + '/' + cursor, {
    method,
    headers: { Cookie: session, Origin: origin },
  })
  assert.equal(response.status, expected)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  const text = await response.text()
  redacted(text)
  if (response.ok) return JSON.parse(text)
}

export async function failures({ file, db, call, sql, next, login, admin, engine }) {
  const disable = { kind: 'disable', ...login }
  const finalPlan = await call(disable)
  protect(finalPlan.proof)
  const writer = new DatabaseSync(file)
  let requestId
  try {
    writer.exec(
      "CREATE TRIGGER stop_intent BEFORE INSERT ON audit_events WHEN NEW.outcome='requested' BEGIN SELECT RAISE(ABORT,'fixture'); END",
    )
    const count = () => db.prepare('SELECT count(*) n FROM audit_events').get().n
    const before = count()
    await call(disable, finalPlan.proof, 503)
    assert.equal(count(), before)
    await sql.login(login.name, next, true)
    writer.exec(
      "DROP TRIGGER stop_intent; CREATE TRIGGER stop_terminal BEFORE INSERT ON audit_events WHEN NEW.outcome='succeeded' BEGIN SELECT RAISE(ABORT,'fixture'); END",
    )
    const result = await call(disable, finalPlan.proof, 503)
    assert.equal(result.error.code, 'AUDIT_INCOMPLETE')
    requestId = result.error.requestId
    assert.match(requestId, /^[0-9a-f]{32}$/)
    assert.equal(count(), before + 1)
  } finally {
    writer.exec('DROP TRIGGER IF EXISTS stop_terminal; DROP TRIGGER IF EXISTS stop_intent')
    writer.close()
  }
  const missing = (await review(admin, 'missing')).events.find((e) => e.requestId === requestId)
  assert.ok(missing?.missing)
  assert.equal(missing.action, 'lifecycle.Disable')
  assert.equal(missing.actorId, 2)
  assert.equal(missing.engine, engine)
  assert.equal(missing.outcome, 'requested')
  assert.match(missing.plan, /^[0-9a-f]{64}$/)
  assert.match(missing.target, /^[0-9a-f]{64}$/)
  const preview = (await review(admin)).events.find(
    (e) => e.reason === 'preview' && e.plan === missing.plan,
  )
  assert.equal(preview.target, missing.target)
  assert.equal(preview.connectionId, missing.connectionId)
  assert.ok(preview.durationMs >= 0 && preview.at)
  await sql.login(login.name, next, false)
  await call(disable, finalPlan.proof, 409)
  await sql.login(login.name, next, false)
  assert.equal(
    db.prepare('SELECT count(*) n FROM audit_events WHERE request_id=?').get(requestId).n,
    1,
  )
}

export async function audit(db, file, [owner, admin, operator, viewer], logs) {
  redacted(logs)
  assert.ok(!logs.includes('item_19'))
  const records = logs
    .split('\n')
    .filter((line) => line.startsWith('{'))
    .map((line) => JSON.parse(line))
  for (const engine of ['postgresql', 'mysql']) {
    for (const reason of ['denied', 'stale', 'missing', 'verified', 'timeout']) {
      const entry = records.find((e) => e.engine === engine && e.reason === reason)
      assert.ok(entry, engine + ' ' + reason)
      assert.deepEqual(Object.keys(entry).sort(), [
        'action',
        'actorId',
        'durationMs',
        'engine',
        'reason',
        'requestId',
      ])
      assert.match(entry.requestId, /^[0-9a-f]{32}$/)
    }
  }
  const sentinel = 'dsn://secret-' + randomBytes(12).toString('hex')
  protect(sentinel)
  const writer = new DatabaseSync(file)
  try {
    writer
      .prepare(
        "INSERT INTO audit_events(request_id,action,outcome,target,actor_id,message,created_at,updated_at) VALUES('legacy-id','principal.access.set','requested',?,1,?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)",
      )
      .run(sentinel, sentinel)
    writer
      .prepare(
        "INSERT INTO audit_events(request_id,action,outcome,target,actor_id,message,created_at,updated_at) VALUES(?,?,'requested',?,1,?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)",
      )
      .run(sentinel, sentinel, sentinel, sentinel)
  } finally {
    writer.close()
  }
  const before = db.prepare('SELECT * FROM audit_events ORDER BY id').all()
  redacted(JSON.stringify(before.slice(0, -2)))
  for (const view of ['missing', 'all']) {
    await review('', view, 401)
    for (const session of [operator, viewer]) await review(session, view, 403)
    for (const session of [admin, owner]) {
      for (const method of ['POST', 'PATCH', 'PUT', 'DELETE'])
        await review(session, view, 405, method)
      const result = await review(session, view)
      assert.equal(result.events[0].action, 'historical')
      assert.ok(result.events[0].missing)
      assert.equal(result.events[1].action, 'principal.access.set')
      assert.equal(result.events[1].reason, null)
    }
  }
  const page = await review(owner)
  assert.ok(page.more)
  assert.equal(page.events.length, 50)
  const cursor = page.events.at(-1).id
  const older = await review(admin, 'all', 200, 'GET', cursor)
  assert.ok(older.events.length > 0 && older.events.every((e) => e.id < cursor))
  const gaps = await review(owner, 'missing')
  assert.ok(gaps.events.every((e) => e.missing && e.outcome === 'requested'))
  assert.equal(gaps.events.filter((e) => e.action === 'lifecycle.Disable').length, 2)
  assert.deepEqual(db.prepare('SELECT * FROM audit_events ORDER BY id').all(), before)
  console.log(
    'Audit permissions, immutable history, pagination and missing completion review passed.',
  )
}

export async function auditScreen(page, button, index) {
  const open = button('Audit trail')
  if (index > 2) {
    await button('Saved connections').waitFor()
    assert.equal(await open.count(), 0)
    return
  }
  await open.click()
  await button('Older events').click()
  await button('Older events').waitFor()
  await button('Missing completion').click()
  await page.locator('summary').filter({ hasText: 'lifecycle.Disable' }).first().click()
  await page
    .getByText(/^Plan /)
    .first()
    .waitFor()
  redacted(await page.locator('main').innerText())
  await button('My account').click()
}
