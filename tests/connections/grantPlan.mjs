import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { setTimeout as delay } from 'node:timers/promises'
import { redacted } from '../identity/fixture.mjs'

function setup({ engine, execute, database, username, password }) {
  if (engine === 'postgresql') {
    const sql = (text) =>
      execute(['psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-U', username, '-d', database], text)
    sql(`CREATE ROLE plan_target LOGIN;
 CREATE ROLE plan_other LOGIN;
 CREATE ROLE plan_group;
 CREATE SCHEMA plan_data;
 CREATE SCHEMA plan_neighbor;
 CREATE TABLE plan_data.orders(id int);
 CREATE TABLE plan_data.backup(id int);
 CREATE TABLE plan_neighbor.orders(id int);
 GRANT USAGE ON SCHEMA plan_data TO plan_target;
 GRANT SELECT ON plan_data.orders,plan_data.backup,plan_neighbor.orders TO plan_target;
 GRANT DELETE ON plan_data.orders TO plan_other;`)
    return {
      sql,
      database,
      schema: 'plan_data',
      host: null,
      snapshot: () =>
        sql(`SELECT n.nspname,c.relname,c.relowner::regrole,c.relacl FROM pg_class c
 JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname LIKE 'plan_%' ORDER BY 1,2;`),
      drift: 'GRANT UPDATE ON plan_data.orders TO plan_target',
      undo: 'REVOKE UPDATE ON plan_data.orders FROM plan_target',
      member: 'GRANT plan_group TO plan_target',
      detach: 'REVOKE plan_group FROM plan_target',
      opaque: 'GRANT UPDATE(id) ON plan_data.orders TO plan_target',
      restore: 'REVOKE UPDATE(id) ON plan_data.orders FROM plan_target',
    }
  }
  const sql = (text) =>
    execute(
      ['sh', '-ec', 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql --user=root --batch -N'],
      text,
    )
  sql(`CREATE DATABASE plan_data;
 CREATE DATABASE plan_neighbor;
 CREATE TABLE plan_data.orders(id int);
 CREATE TABLE plan_data.backup(id int);
 CREATE TABLE plan_neighbor.orders(id int);
 CREATE USER 'plan_target'@'%' IDENTIFIED BY '${password}', 'plan_target'@'localhost' IDENTIFIED BY '${password}';
 CREATE ROLE 'plan_group'@'%';
 GRANT SELECT ON plan_data.orders TO 'plan_target'@'%';
 GRANT SELECT ON plan_data.backup TO 'plan_target'@'%';
 GRANT SELECT ON plan_neighbor.orders TO 'plan_target'@'%';
 GRANT DELETE ON plan_data.orders TO 'plan_target'@'localhost';`)
  return {
    sql,
    database: 'plan_data',
    schema: null,
    host: '%',
    snapshot: () =>
      sql("SHOW GRANTS FOR 'plan_target'@'%'; SHOW GRANTS FOR 'plan_target'@'localhost';"),
    drift: "GRANT UPDATE ON plan_data.orders TO 'plan_target'@'%'",
    undo: "REVOKE UPDATE ON plan_data.orders FROM 'plan_target'@'%'",
    member: "GRANT 'plan_group'@'%' TO 'plan_target'@'%'",
    detach: "REVOKE 'plan_group'@'%' FROM 'plan_target'@'%'",
    opaque: "GRANT UPDATE(id) ON plan_data.orders TO 'plan_target'@'%'",
    restore: "REVOKE UPDATE(id) ON plan_data.orders FROM 'plan_target'@'%'",
  }
}
export async function grantPlans(
  request,
  db,
  file,
  fixture,
  connection,
  [owner, admin, operator, viewer],
) {
  const ctx = setup(fixture)
  const { sql, database, schema, host, snapshot } = ctx
  const change = {
    user: 'plan_target',
    database,
    schema,
    host,
    table: 'orders',
    operation: 'grant',
    right: 'INSERT',
  }
  const call = (fields = {}, confirm = null, status = 200, actor = admin, ref = connection) =>
    request(
      actor,
      {
        action: 'grantPlan',
        connection: { id: ref.id, revision: ref.revision },
        change: { ...change, ...fields },
        confirm,
      },
      status,
    )
  const first = snapshot()
  const preview = await call()
  assert.equal(preview.status, 'preview')
  assert.deepEqual(preview.added, ['INSERT'])
  assert.deepEqual(preview.removed, [])
  assert.deepEqual(preview.current, ['SELECT'])
  assert.deepEqual(preview.preserved, ['SELECT'])
  assert.ok(preview.proof?.length === 64)
  const confirmPlan = () => call({}, preview.proof, [200, 409])
  const concurrent = await Promise.all([confirmPlan(), confirmPlan()])
  assert.equal(concurrent.filter((row) => row === null).length, 1)
  assert.equal(concurrent.find(Boolean)?.status, 'validated')
  assert.equal(snapshot(), first)
  await call({}, preview.proof, 409)
  const revoke = await call({ operation: 'revoke', right: 'SELECT' })
  assert.deepEqual(revoke.removed, ['SELECT'])
  assert.deepEqual(revoke.preserved, [])
  for (const fields of [{ right: 'SELECT' }, { operation: 'revoke' }]) {
    const noop = await call(fields)
    assert.equal(noop.status, 'noop')
    assert.equal(noop.proof, null)
    assert.deepEqual(noop.preserved, ['SELECT'])
  }
  await call({ user: fixture.username }, null, 403)
  await call({ table: 'orders;' }, null, 400)
  await call({ sql: 'SELECT 1' }, null, 400)
  for (const role of [operator, viewer]) await call({}, null, 403, role)
  for (const fields of [
    { table: 'backup' },
    { operation: 'revoke' },
    { right: 'UPDATE' },
    schema ? { schema: 'plan_neighbor' } : { host: 'localhost' },
  ]) {
    const plan = await call()
    await call(fields, plan.proof, 409)
    await call({}, plan.proof, 409)
  }
  await call({}, (await call()).proof, 409, owner)
  await call({}, (await call()).proof, 409, admin, { ...connection, revision: 'old' })
  assert.equal(snapshot(), first)
  const writer = new DatabaseSync(file)
  const pending = await call()
  try {
    writer.exec("UPDATE user_roles SET role='viewer' WHERE user_id=2")
    await call({}, pending.proof, 403)
  } finally {
    writer.exec("UPDATE user_roles SET role='admin' WHERE user_id=2")
    writer.close()
  }
  await call({}, pending.proof, 409)
  const drift = async (before, after, expected) => {
    const plan = await call()
    sql(before)
    try {
      const changed = snapshot()
      await call({}, plan.proof, expected)
      assert.equal(snapshot(), changed)
    } finally {
      sql(after)
    }
    await call({}, plan.proof, 409)
  }
  await drift(ctx.drift, ctx.undo, 409)
  await drift(ctx.member, ctx.detach, 403)
  await drift(ctx.opaque, ctx.restore, 403)
  if (schema)
    await drift(
      'ALTER TABLE plan_data.orders OWNER TO plan_other',
      'ALTER TABLE plan_data.orders OWNER TO db_control_test_admin',
      409,
    )
  const audit = db.prepare("SELECT * FROM audit_events WHERE action='inventory.grantPlan'").all()
  redacted(JSON.stringify(audit))
  assert.doesNotMatch(JSON.stringify(audit), /plan_target|plan_data|plan_neighbor|orders/)
  assert.ok(!JSON.stringify(audit).includes(preview.proof))
  const events = audit.map((e) => JSON.parse(e.message)).filter((m) => m.engine === fixture.engine)
  for (const reason of ['stale', 'denied']) {
    assert.ok(
      events.some(
        (e) =>
          e.reason === reason &&
          e.plan &&
          events.some((p) => p.plan === e.plan && p.reason === 'preview'),
      ),
    )
  }
  console.log(
    fixture.engine +
      ' grant plan, no-op, isolated scope, protected targets, drift and audit passed.',
  )
  const aging = schema ? await call() : null
  const start = Date.now()
  if (aging)
    return async () => {
      await delay(Math.max(0, 121000 - (Date.now() - start)))
      await call({}, aging.proof, 409)
      console.log('Expired grant review rejected.')
    }
}
