import assert from 'node:assert/strict'
import { setup, account, interrupt } from './scopedFixture.mjs'
const step = (scope, right, object = '', column = '') => ({
  scope,
  right,
  object,
  column,
  operation: 'grant',
})
const revoke = (s) => ({ ...s, operation: 'revoke' })
export async function mysqlScoped(
  request,
  db,
  file,
  fixture,
  { id, revision },
  [owner, admin, operator, viewer],
) {
  const { sql, unrelated, snapshot, direct } = setup(fixture)
  const baseline = snapshot()
  const neighbors = unrelated()
  const action = 'mysqlGrants'
  const call = (steps, confirm = null, status = 200, fields = {}, session = admin) =>
    request(
      session,
      {
        action,
        connection: { id, revision },
        database: 'exact_data',
        user: 'exact_target',
        host: '%',
        steps,
        confirm,
        ...fields,
      },
      status,
    )
  const insert = step('table', 'INSERT', 'orders')
  const remove = step('table', 'DELETE', 'orders')
  const keep = step('table', 'DELETE', 'backup')
  const plan = [insert, keep, remove]
  const apply = async (steps) => {
    const preview = await call(steps)
    assert.equal(preview.status, 'preview')
    assert.equal(preview.proof.length, 64)
    const reply = await call(steps, preview.proof)
    await call(steps, preview.proof, 409)
    return reply
  }
  for (const session of [operator, viewer]) await call(plan, null, 403, {}, session)
  await call(plan, null, 403, { user: 'root' })
  await call(plan, null, 400, { host: 'local%' })
  await call(plan, null, 400, { sql: 'SELECT 1' })
  for (const bad of [
    [],
    [insert, insert],
    [insert, step('global', 'SELECT')],
    [insert, step('column', 'DELETE', 'orders', 'id')],
    [{ ...insert, object: 'orders;' }],
    [insert, step('column', 'INSERT', 'orders', 'id')],
  ])
    await call(bad, null, 400)
  await call([insert, revoke(step('table', 'SELECT', 'orders'))], null, 403)
  await call(plan, (await call(plan)).proof, 409, { host: 'localhost' })
  await call(plan, (await call(plan)).proof, 409, {}, owner)
  await call([remove, keep, insert], (await call(plan)).proof, 409)
  await call(plan, (await call(plan)).proof, 409, { connection: { id, revision: 'old' } })
  for (const [grant, revokeGrant, status] of [
    ['GRANT DELETE ON exact_data.orders TO', 'REVOKE DELETE ON exact_data.orders FROM', 409],
    ['GRANT SELECT ON exact_data.* TO', 'REVOKE SELECT ON exact_data.* FROM', 403],
    ['GRANT SELECT ON *.* TO', 'REVOKE SELECT ON *.* FROM', 403],
    ["GRANT 'exact_role'@'%' TO", "REVOKE 'exact_role'@'%' FROM", 403],
    [
      "GRANT PROXY ON 'exact_target'@'localhost' TO",
      "REVOKE PROXY ON 'exact_target'@'localhost' FROM",
      403,
    ],
  ]) {
    const pending = await call(plan)
    sql(grant + ' ' + account)
    try {
      const current = snapshot()
      await call(plan, pending.proof, status)
      assert.equal(snapshot(), current)
      await call(plan, pending.proof, 409)
    } finally {
      sql(revokeGrant + ' ' + account)
    }
  }
  sql('GRANT SELECT ON exactXdata.orders TO ' + account + ' WITH GRANT OPTION')
  await call(plan, null, 403)
  sql('REVOKE SELECT, GRANT OPTION ON exactXdata.orders FROM ' + account)
  assert.equal(snapshot(), baseline)
  const partial = await interrupt(file, () => apply(plan))
  assert.equal(partial.status, 'partial')
  assert.equal(partial.proof, null)
  assert.deepEqual(
    partial.rows.map((r) => r.outcome),
    ['applied', 'unchanged', 'remaining'],
  )
  assert.deepEqual(
    partial.rows.map((r) => r.direct),
    [true, true, false],
  )
  assert.equal(direct(), 'Insert')
  assert.equal(unrelated(), neighbors)
  const retry = await apply(plan)
  assert.equal(retry.status, 'verified')
  assert.deepEqual(
    retry.rows.map((r) => r.outcome),
    ['unchanged', 'unchanged', 'applied'],
  )
  assert.equal(direct(), 'Insert,Delete')
  assert.equal(unrelated(), neighbors)
  assert.equal((await call(plan)).proof, null)
  const reductions = [revoke(insert), revoke(remove)]
  const interrupted = await interrupt(file, () => apply(reductions))
  assert.equal(interrupted.status, 'partial')
  assert.deepEqual(
    interrupted.rows.map((r) => r.direct),
    [false, true],
  )
  assert.equal(direct(), 'Delete')
  assert.equal(unrelated(), neighbors)
  assert.equal((await apply(reductions)).status, 'verified')
  assert.equal(snapshot(), baseline)
  const more = [
    step('database', 'SELECT'),
    step('column', 'UPDATE', 'backup', 'id'),
    step('procedure', 'EXECUTE', 'runjob'),
    step('function', 'EXECUTE', 'total'),
  ]
  const granted = await apply(more)
  assert.equal(granted.status, 'verified')
  assert.equal((await call([step('table', 'SELECT', 'orders')])).rows[0].broader, true)
  assert.equal(
    sql("SELECT HEX(Db) FROM mysql.db WHERE User='exact_target' AND Select_priv='Y'"),
    Buffer.from('exact\\_data').toString('hex').toUpperCase(),
  )
  assert.match(snapshot(), /runjob/)
  assert.match(snapshot(), /total/)
  assert.match(snapshot(), /UPDATE .*id/i)
  assert.equal((await apply(more.map(revoke))).status, 'verified')
  assert.equal(snapshot(), baseline)
  const audit = db
    .prepare("SELECT * FROM audit_events WHERE action LIKE 'permissions.mysql%'")
    .all()
  assert.doesNotMatch(JSON.stringify(audit), /exact_target|exact_data|orders|backup|runjob/)
  const events = audit
    .filter((e) => e.action === 'permissions.mysql')
    .map((e) => JSON.parse(e.message))
  for (const reason of ['stale', 'denied', 'partial', 'verified'])
    assert.ok(events.some((e) => e.reason === reason))
  const failed = events.find((e) => e.reason === 'partial')
  assert.ok(events.some((e) => e.reason === 'preview' && e.plan === failed.plan))
  assert.equal(
    audit.filter(
      (e) =>
        e.action === 'permissions.mysqlStep' &&
        e.outcome === 'succeeded' &&
        JSON.parse(e.message).plan === failed.plan,
    ).length,
    1,
  )
  console.log(
    'MySQL scoped grants, exact hosts, adjacent rights, stale plans, partial results and retry passed.',
  )
}
