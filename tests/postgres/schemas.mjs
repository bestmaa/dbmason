import assert from 'node:assert/strict'
import { origin, redacted } from '../identity/fixture.mjs'
const reference = ({ id, revision }) => ({ id, revision })
export async function schemas(
  request,
  db,
  fixture,
  record,
  [owner, admin, operator, viewer],
  profile,
) {
  const { database, username, password, execute } = fixture
  const connection = reference(record)
  const create = { name: 'invoice_space', owner: 'invoice_owner' }
  const base = { action: 'schemas', database, connection }
  const send = (fields = {}, status = 200, actor = admin) =>
    request(actor, { ...base, ...fields }, status)
  if (fixture.engine !== 'postgresql') {
    await send({}, 400)
    await send({ create }, 400)
    return
  }
  const sql = (text) =>
    execute(['psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-U', username, '-d', database], text)
  sql(`CREATE ROLE invoice_owner;
 CREATE ROLE invoice_other;
 CREATE ROLE invoice_runtime LOGIN;
 CREATE ROLE invoice_manager LOGIN PASSWORD '${password}';
 CREATE SCHEMA invoice_taken AUTHORIZATION invoice_other;
 CREATE TABLE invoice_taken.items(id integer);
 INSERT INTO invoice_taken.items VALUES(17);
 GRANT USAGE ON SCHEMA invoice_taken TO invoice_runtime;
 GRANT SELECT ON invoice_taken.items TO invoice_runtime;`)
  const neighbors = () =>
    sql(`SELECT n.oid,n.nspowner,n.nspacl,c.oid,c.relowner,c.relacl,i.id
 FROM pg_namespace n JOIN pg_class c ON c.relnamespace=n.oid CROSS JOIN invoice_taken.items i
 WHERE n.nspname='invoice_taken' AND c.relname='items';`)
  const before = neighbors()
  const absent = (name) =>
    assert.equal(sql(`SELECT count(*) FROM pg_namespace WHERE nspname='${name}'`), '0')
  for (const actor of [operator, viewer]) {
    await send({}, 403, actor)
    await send({ create }, 403, actor)
  }
  for (const name of [
    '',
    'pg_admin',
    'PG_temp',
    'public',
    'information_schema',
    'a'.repeat(64),
    'x;commit',
  ]) {
    await send({ create: { ...create, name } }, 400)
  }
  await send({ create: { ...create, owner: username } }, 403)
  await send({ create: { ...create, owner: 'missing_owner' } }, 403)
  await send({ create: { ...create, sql: 'SELECT 1' } }, 400)
  await send({ create: { ...create, name: 'invoice_taken' } }, 409)
  const current = await send()
  assert.equal(current.status, 'listed')
  assert.equal(current.canCreate, true)
  assert.ok(
    !current.schemas.some((s) => s.name.startsWith('pg_') || s.name === 'information_schema'),
  )
  const taken = current.schemas.find((s) => s.name === 'invoice_taken')
  assert.equal(taken.owner, 'invoice_other')
  assert.ok(
    taken.acl.some((a) => a.role === 'invoice_runtime' && a.privilege === 'USAGE' && !a.grantable),
  )
  const preview = async (target = create) => (await send({ create: target })).proof
  const bad = await preview()
  await send({ create: { ...create, owner: 'invoice_other' }, confirm: bad }, 409)
  await send({ create, confirm: bad }, 409)
  await send({ create, confirm: await preview() }, 409, owner)
  await send(
    { create, confirm: await preview(), connection: { ...connection, revision: 'old' } },
    409,
  )
  const stale = await preview()
  sql('ALTER DEFAULT PRIVILEGES FOR ROLE invoice_owner GRANT USAGE ON SCHEMAS TO PUBLIC;')
  await send({ create, confirm: stale }, 403)
  await send({ create }, 403)
  sql('ALTER DEFAULT PRIVILEGES FOR ROLE invoice_owner REVOKE USAGE ON SCHEMAS FROM PUBLIC;')
  absent(create.name)
  const p = profile(fixture)
  const limited = await request(owner, {
    action: 'save',
    previous: null,
    replacement: password,
    profile: { ...p, name: 'schema manager', target: { ...p.target, username: 'invoice_manager' } },
  })
  const manager = reference(limited.connection)
  const limitedCall = (fields, status) => send({ ...fields, connection: manager }, status)
  try {
    assert.equal((await limitedCall({})).canCreate, false)
    await limitedCall({ create }, 403)
    sql(`GRANT CREATE ON DATABASE ${database} TO invoice_manager`)
    await limitedCall({ create }, 403)
    sql('GRANT invoice_owner TO invoice_manager WITH SET TRUE, INHERIT FALSE')
    const pending = await limitedCall({ create })
    sql('REVOKE invoice_owner FROM invoice_manager')
    await limitedCall({ create, confirm: pending.proof }, 403)
    absent(create.name)
    sql('GRANT invoice_owner TO invoice_manager WITH SET TRUE, INHERIT FALSE')
    const plan = await limitedCall({ create })
    assert.equal(plan.status, 'preview')
    assert.equal(plan.ownerCanCreate, false)
    assert.equal(plan.ownerLogin, false)
    absent(create.name)
    const result = await limitedCall({ create, confirm: plan.proof })
    assert.equal(result.status, 'verified')
    assert.equal(result.schema.name, create.name)
    assert.equal(result.schema.owner, create.owner)
    assert.deepEqual(result.schema.acl.map((a) => a.privilege).sort(), ['CREATE', 'USAGE'])
    assert.ok(result.schema.acl.every((a) => a.role === create.owner && a.grantor === create.owner))
    assert.deepEqual(
      (await limitedCall({})).schemas.find((s) => s.name === create.name),
      result.schema,
    )
    await limitedCall({ create, confirm: plan.proof }, 409)
  } finally {
    await request(owner, { action: 'remove', ...manager })
  }
  assert.equal(
    sql(`SELECT nspowner::regrole,has_database_privilege('invoice_runtime',current_database(),'CREATE'),
 has_schema_privilege('invoice_runtime',oid,'CREATE'),has_schema_privilege('invoice_runtime',oid,'USAGE')
 FROM pg_namespace WHERE nspname='invoice_space';
 SET ROLE invoice_runtime;
 DO $$ BEGIN CREATE SCHEMA runtime_extra; RAISE EXCEPTION 'unexpected create';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;`),
    'invoice_owner|f|f|f',
  )
  absent('runtime_extra')
  await races(sql, send, preview, base, admin)
  sql(Array.from({ length: 31 }, (_, i) => `CREATE SCHEMA z_invoice_${i};`).join('\n'))
  await send({ create, after: 'public' }, 400)
  const page = await send()
  assert.ok(page.truncated)
  assert.equal(page.schemas.length, 25)
  const names = new Set(page.schemas.map((s) => s.name))
  const next = await send({ after: page.schemas.at(-1).name })
  assert.ok(next.schemas.length > 0)
  assert.ok(next.schemas.every((s) => !names.has(s.name)))
  assert.equal(neighbors(), before)
  const events = db.prepare("SELECT * FROM audit_events WHERE action='database.createSchema'").all()
  assert.doesNotMatch(JSON.stringify(events), /invoice_|runtime_extra/)
  assert.ok(!JSON.stringify(events).includes(bad))
  const history = events.map((e) => JSON.parse(e.message))
  for (const reason of ['verified', 'stale', 'denied', 'invalid'])
    assert.ok(history.some((e) => e.reason === reason))
  console.log(
    'PostgreSQL schema inventory, explicit owner, default ACLs, runtime denial and concurrent creation passed.',
  )
}
async function races(sql, send, preview, base, admin) {
  const create = { name: 'invoice_race', owner: 'invoice_owner' }
  const existing = { ...create, name: 'invoice_external' }
  const confirm = await preview(existing)
  sql('CREATE SCHEMA invoice_external AUTHORIZATION invoice_other')
  await send({ create: existing, confirm }, 409)
  assert.equal(
    sql("SELECT nspowner::regrole FROM pg_namespace WHERE nspname='invoice_external'"),
    'invoice_other',
  )
  const proofs = [await preview(create), await preview(create)]
  const statuses = await Promise.all(
    proofs.map(async (confirm) => {
      const response = await fetch(origin + '/api/v1/connections', {
        method: 'POST',
        headers: { Origin: origin, Cookie: admin, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...base, create, confirm }),
      })
      redacted(await response.text())
      return response.status
    }),
  )
  assert.deepEqual(statuses.sort(), [200, 409])
  assert.equal(
    sql("SELECT nspowner::regrole FROM pg_namespace WHERE nspname='invoice_race'"),
    'invoice_owner',
  )
  const unsafe = { ...create, name: 'invoice_rollback' }
  const proof = await preview(unsafe)
  sql(`CREATE FUNCTION invoice_taken.alter_access() RETURNS event_trigger LANGUAGE plpgsql AS $$
 BEGIN GRANT USAGE ON SCHEMA invoice_rollback TO PUBLIC; END $$;
 CREATE EVENT TRIGGER invoice_acl ON ddl_command_end WHEN TAG IN ('CREATE SCHEMA') EXECUTE FUNCTION invoice_taken.alter_access();`)
  try {
    await send({ create: unsafe, confirm: proof }, 409)
    assert.equal(sql("SELECT count(*) FROM pg_namespace WHERE nspname='invoice_rollback'"), '0')
  } finally {
    sql('DROP EVENT TRIGGER invoice_acl; DROP FUNCTION invoice_taken.alter_access();')
  }
}
