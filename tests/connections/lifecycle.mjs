import { DatabaseSync } from 'node:sqlite'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { protect, redacted } from '../identity/fixture.mjs'
import { postgresLifecycle } from '../postgres/nativeLifecycle.mjs'
import { mysqlLifecycle } from '../mysql/nativeLifecycle.mjs'
export async function lifecycle(
  request,
  db,
  file,
  fixture,
  connection,
  [owner, admin, operator, viewer],
) {
  const { engine, username } = fixture
  const pg = engine === 'postgresql'
  const sql = pg ? postgresLifecycle(fixture) : mysqlLifecycle(fixture)
  const snapshot = await sql.snapshot()
  const name = 'life_' + randomBytes(6).toString('hex')
  const schema = 'db_' + name
  const login = { name, host: pg ? null : '%' }
  const call = (change, confirm = null, expected = 200, session = admin, ref = connection) =>
    request(
      session,
      { action: 'lifecycle', connection: { id: ref.id, revision: ref.revision }, change, confirm },
      expected,
    )
  const apply = async (change) => {
    const preview = await call(change)
    assert.equal(preview.status, 'preview')
    assert.equal(preview.change.name, change.name)
    const result = await call(change, preview.proof)
    assert.equal(result.status, 'verified')
    if (result.oneTimePassword) protect(result.oneTimePassword)
    return result.oneTimePassword
  }
  const create = { kind: 'createLogin', ...login }
  const database = { kind: 'createDatabase', name: schema }
  const rotate = { kind: 'rotate', ...login }
  const remove = { kind: 'dropLogin', ...login }
  for (const session of [viewer, operator]) await call(create, 'apply', 403, session)
  await call({ ...create, name: "not'valid" }, null, 400)
  await call({ ...rotate, name: username }, null, 403)
  await call({ ...database, name: pg ? 'template0' : 'mysql' }, null, 403)
  await call({ ...create, host: pg ? '%' : null }, null, 400)
  const preview = await call(create)
  await call({ ...create, name: name + 'x' }, preview.proof, 409)
  await call(create, (await call(create)).proof, 409, owner)
  const password = await apply(create)
  assert.ok(password)
  await call(create, null, 409)
  await sql.login(name, password, true)
  const competing = await call(database)
  await apply(database)
  await call(database, competing.proof, 409)
  await call(database, null, 409)
  await sql.checkSchema(schema)
  const pending = await call(rotate)
  await apply({ kind: 'disable', ...login })
  await sql.login(name, password, false)
  await call(rotate, pending.proof, 409)
  await apply({ kind: 'enable', ...login })
  await sql.login(name, password, true)
  const next = await apply(rotate)
  assert.ok(next && next !== password)
  await sql.login(name, password, false)
  await sql.login(name, next, true)
  await sql.safety({ name, schema, call, apply, rotate, remove, create, request, admin })
  const finalPlan = await call({ kind: 'disable', ...login })
  const writer = new DatabaseSync(file)
  try {
    writer.exec(
      "CREATE TRIGGER stop_terminal BEFORE INSERT ON audit_events WHEN NEW.outcome='succeeded' BEGIN SELECT RAISE(ABORT,'fixture'); END",
    )
    await call({ kind: 'disable', ...login }, finalPlan.proof, 503)
  } finally {
    writer.exec('DROP TRIGGER IF EXISTS stop_terminal')
    writer.close()
  }
  await sql.login(name, next, false)
  await apply({ kind: 'enable', ...login })
  await sql.login(name, next, true)
  await apply(remove)
  await call(remove, null, 409)
  await sql.login(name, next, false)
  assert.deepEqual(await sql.snapshot(), snapshot)
  const events = db.prepare("SELECT * FROM audit_events WHERE action LIKE 'lifecycle.%'").all()
  assert.ok(events.some((e) => e.outcome === 'succeeded'))
  assert.ok(events.some((e) => e.outcome === 'failed'))
  redacted(JSON.stringify(events))
  console.log(engine + ' lifecycle, exact identity, dependencies and grant preservation passed.')
}
