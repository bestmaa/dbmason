import assert from 'node:assert/strict'
import { checkRights, setup } from './scopedFixture.mjs'

function step(scope, right, schema = '', object = '', creator = '', operation = 'grant') {
  return { scope, right, schema, object, creator, operation }
}
const revoke = (s) => ({ ...s, operation: 'revoke' })
export async function scoped(
  request,
  db,
  fixture,
  { id, revision },
  [owner, admin, operator, viewer],
) {
  const { database } = fixture
  const { sql, neighbors, canCreate } = setup(fixture)
  const unchanged = neighbors()
  const user = 'scope_target'
  const call = (steps, confirm = null, status = 200, options = {}, actor = admin) =>
    request(
      actor,
      {
        action: 'postgresGrants',
        connection: { id, revision },
        database,
        user,
        steps,
        confirm,
        allowCreate: false,
        ...options,
      },
      status,
    )
  const apply = async (steps, allowCreate = false) => {
    const preview = await call(steps)
    assert.equal(preview.status, 'preview')
    assert.equal(preview.create, allowCreate)
    const reply = await call(steps, preview.proof, 200, { allowCreate })
    await call(steps, preview.proof, 409, { allowCreate })
    return reply
  }
  const table = step('table', 'SELECT', 'scope_a', 'orders')
  const create = step('database', 'CREATE')
  const all = [
    step('database', 'CONNECT'),
    step('schema', 'USAGE', 'scope_a'),
    table,
    step('sequence', 'USAGE', 'scope_a', 'numbers'),
    step('futureTables', 'SELECT', 'scope_a', '', 'maker_a'),
    step('futureSequences', 'USAGE', 'scope_a', '', 'maker_b'),
  ]
  for (const actor of [operator, viewer]) await call(all, null, 403, {}, actor)
  await call(all, null, 403, { user: fixture.username })
  await call(all, null, 403, { user: 'scope_other' })
  await call(all, null, 400, { sql: 'SELECT 1' })
  for (const bad of [
    [...all, create],
    [table, revoke(table)],
    [],
    [step('database', 'CREATEDB')],
    [{ ...table, object: 'orders;' }],
    [step('futureTables', 'SELECT', 'scope_a')],
  ])
    await call(bad, null, 400)
  await call([step('futureTables', 'SELECT', 'scope_a', '', 'scope_target')], null, 403)
  sql('ALTER DEFAULT PRIVILEGES FOR ROLE maker_a GRANT SELECT ON TABLES TO scope_target')
  await call(all, null, 403)
  sql('ALTER DEFAULT PRIVILEGES FOR ROLE maker_a REVOKE SELECT ON TABLES FROM scope_target')
  sql('GRANT SELECT(id) ON scope_a.orders TO scope_other')
  await call(all, null, 403)
  sql('REVOKE SELECT(id) ON scope_a.orders FROM scope_other')
  await call(
    [...all.slice(0, 4), { ...all[4], creator: 'maker_b' }, all[5]],
    (await call(all)).proof,
    409,
  )
  const stale = await call(all)
  sql('GRANT UPDATE ON scope_a.orders TO scope_other;')
  await call(all, stale.proof, 409)
  sql('REVOKE UPDATE ON scope_a.orders FROM scope_other;')
  await call([table], (await call(all)).proof, 409)
  await call(all, (await call(all)).proof, 409, {}, owner)
  await call(all, (await call(all)).proof, 409, { connection: { id, revision: 'old' } })
  assert.equal(canCreate(), 'f|f|f')
  const result = await apply(all)
  assert.equal(result.status, 'verified')
  assert.ok(result.rows.every((row) => row.outcome === 'applied'))
  assert.equal((await call(all)).proof, null)
  checkRights(sql)
  assert.equal(canCreate(), 'f|f|f')
  assert.equal(neighbors(), unchanged)
  const preview = await call([create])
  assert.equal(preview.create, true)
  await call([create], preview.proof, 400)
  await call([create], preview.proof, 409, { allowCreate: true })
  assert.equal(canCreate(), 'f|f|f')
  assert.equal((await apply([create], true)).status, 'verified')
  assert.equal(canCreate(), 't|f|f')
  assert.equal((await apply([revoke(create)])).status, 'verified')
  assert.equal(canCreate(), 'f|f|f')
  sql(`CREATE FUNCTION scope_a.interrupt() RETURNS event_trigger LANGUAGE plpgsql AS $$
 BEGIN IF current_query() LIKE '%"blocked"%' THEN RAISE EXCEPTION 'later failure'; END IF; END $$;
 CREATE EVENT TRIGGER scope_stop ON ddl_command_start WHEN TAG IN ('GRANT') EXECUTE FUNCTION scope_a.interrupt();`)
  try {
    const failure = await apply([
      { ...table, right: 'INSERT' },
      table,
      { ...table, object: 'blocked' },
      { ...table, right: 'UPDATE' },
    ])
    assert.equal(failure.status, 'partial')
    assert.deepEqual(
      failure.rows.map((r) => r.outcome),
      ['applied', 'skipped', 'outstanding', 'outstanding'],
    )
    assert.deepEqual(
      failure.rows.map((r) => r.direct),
      [true, true, false, false],
    )
    assert.equal(
      sql(`SET ROLE scope_target;
 SELECT has_table_privilege('scope_a.orders','INSERT'),has_table_privilege('scope_a.orders','UPDATE'),has_table_privilege('scope_a.blocked','SELECT');`),
      't|f|f',
    )
  } finally {
    sql('DROP EVENT TRIGGER scope_stop; DROP FUNCTION scope_a.interrupt();')
  }
  assert.equal(
    (await apply([...all.map(revoke), revoke({ ...table, right: 'INSERT' })])).status,
    'verified',
  )
  sql(
    'SET ROLE maker_a; CREATE TABLE scope_a.next_table(id int); RESET ROLE; SET ROLE maker_b; CREATE SEQUENCE scope_a.next_seq;',
  )
  assert.equal(
    sql(`SELECT has_table_privilege('scope_target','scope_a.next_table','SELECT'),
 has_sequence_privilege('scope_target','scope_a.next_seq','USAGE'),
 has_table_privilege('scope_target','scope_a.orders','SELECT'),
 has_table_privilege('scope_target','scope_a.later_a','SELECT');`),
    'f|f|f|t',
  )
  assert.equal(neighbors(), unchanged)
  const audit = db.prepare("SELECT * FROM audit_events WHERE action='permissions.postgres'").all()
  assert.doesNotMatch(JSON.stringify(audit), /scope_target|maker_a|orders|scope_a|later failure/)
  assert.ok(!JSON.stringify(audit).includes(stale.proof))
  for (const reason of ['verified', 'partial', 'stale', 'denied'])
    assert.ok(audit.some((r) => JSON.parse(r.message).reason === reason))
  console.log(
    'PostgreSQL scoped grants, creator defaults, explicit CREATE and partial reconciliation passed.',
  )
}
