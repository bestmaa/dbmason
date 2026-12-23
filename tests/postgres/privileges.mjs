import { postgresActions } from './actionCheck.mjs'
import assert from 'node:assert/strict'
import { protect } from '../identity/fixture.mjs'

export async function privileges(
  request,
  fixture,
  { id, revision },
  [owner, admin, operator, viewer],
  db,
) {
  const { engine, execute, username, database } = fixture
  const base = {
    action: 'privileges',
    connection: { id, revision },
    database,
    role: 'app_developer',
    schema: 'public',
    relation: 'items',
    sequence: '',
  }
  for (const session of [operator, viewer]) await request(session, base, 403)
  if (engine !== 'postgresql') {
    await request(admin, base, 400)
    return
  }
  const sql = (statement) =>
    execute(['psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-U', username, '-d', database], statement)
  const bulk = Array.from({ length: 64 }, (_, i) => 'inventory_group_' + i)
  sql(`CREATE ROLE app_developer LOGIN;
 CREATE ROLE app_runtime LOGIN;
 CREATE ROLE app_migration LOGIN;
 CREATE ROLE report_group;
 CREATE ROLE switch_role;
 CREATE ROLE create_group;
 CREATE ROLE crowded;
 CREATE ROLE cluster_builder LOGIN CREATEDB;
 CREATE DATABASE blocked_inventory ALLOW_CONNECTIONS false;
 GRANT CREATE, USAGE ON SCHEMA public TO app_developer;
 GRANT CONNECT ON DATABASE ${database} TO app_developer;
 CREATE TABLE public.items(id int);
 GRANT SELECT ON public.items TO app_developer;
 CREATE SCHEMA app_data AUTHORIZATION app_migration;
 GRANT USAGE ON SCHEMA app_data TO app_runtime;
 SET ROLE app_migration;
 CREATE TABLE app_data.items(id serial PRIMARY KEY);
 GRANT INSERT ON app_data.items TO app_runtime;
 GRANT SELECT ON app_data.items TO report_group WITH GRANT OPTION;
 RESET ROLE;
 GRANT report_group TO app_runtime WITH INHERIT TRUE, SET FALSE;
 GRANT switch_role TO app_runtime WITH INHERIT FALSE, SET TRUE;
 GRANT create_group TO switch_role WITH INHERIT TRUE, SET FALSE;
 GRANT CREATE ON DATABASE ${database} TO create_group;
 ${bulk.map((name) => 'CREATE ROLE ' + name + ';').join('\n')}
 GRANT ${bulk.join(',')} TO crowded;`)
  assert.equal(
    sql(`SELECT has_database_privilege('app_runtime',current_database(),'CREATE'),
   pg_has_role('app_runtime','switch_role','SET'),pg_has_role('app_runtime','switch_role','USAGE'),
   has_database_privilege('switch_role',current_database(),'CREATE'),
   has_database_privilege('app_runtime',current_database(),'CONNECT'),
   (SELECT nspowner='app_migration'::regrole FROM pg_namespace WHERE nspname='app_data');`),
    'f|t|f|t|t|t',
  )
  protect('inventory_group_63', 'create_group', 'switch_role')
  const inspect = (fields = {}, code = 200) => request(admin, { ...base, ...fields }, code)
  await inspect({ connection: { id, revision: 'expired' } }, 409)
  await inspect({ schema: 'pg_catalog' }, 400)
  await inspect({ role: 'x'.repeat(64) }, 400)
  const get = (r, scope, privilege) =>
    r.rights.find((v) => v.scope === scope && v.privilege === privilege)
  await postgresActions(request, base, sql, operator, viewer, owner)
  const developer = await request(owner, base)
  assert.equal(developer.status, 'complete')
  assert.equal(get(developer, 'cluster', 'LOGIN').effective, true)
  assert.equal(get(developer, 'cluster', 'CREATEDB').effective, false)
  assert.equal(get(developer, 'database', 'CREATE').effective, false)
  assert.equal(get(developer, 'schema', 'CREATE').effective, true)
  assert.equal(get(developer, 'relation', 'SELECT').effective, true)
  assert.deepEqual(get(developer, 'database', 'CONNECT').sources, ['Direct', 'PUBLIC'])
  const builder = await inspect({ role: 'cluster_builder' })
  assert.equal(get(builder, 'cluster', 'CREATEDB').effective, true)
  assert.equal(get(builder, 'database', 'CREATE').effective, false)
  const app = { role: 'app_runtime', schema: 'app_data', sequence: 'items_id_seq' }
  const runtime = await inspect(app)
  assert.equal(runtime.status, 'complete')
  assert.equal(runtime.rights.length, 17)
  assert.equal(get(runtime, 'schema', 'USAGE').effective, true)
  assert.equal(get(runtime, 'schema', 'CREATE').effective, false)
  assert.equal(get(runtime, 'relation', 'INSERT').effective, true)
  assert.equal(get(runtime, 'sequence', 'USAGE').effective, false)
  assert.equal(get(runtime, 'relation', 'SELECT').grantable, true)
  assert.deepEqual(get(runtime, 'relation', 'SELECT').sources, ['Inherited'])
  assert.equal(get(runtime, 'database', 'CREATE').effective, false)
  assert.deepEqual(get(runtime, 'database', 'CREATE').sources, ['SET ROLE only'])
  assert.equal(
    get(await inspect({ ...app, schema: 'public', sequence: '' }), 'relation', 'INSERT').effective,
    false,
  )
  assert.equal(
    get(await inspect({ ...app, role: 'app_migration' }), 'schema', 'CREATE').ownership,
    'owner',
  )
  assert.ok(!JSON.stringify(runtime).match(/app_data|items|app_runtime|GRANT |report_group/))
  sql(
    'GRANT USAGE ON SEQUENCE app_data.items_id_seq TO app_runtime; REVOKE INSERT ON app_data.items FROM app_runtime;',
  )
  const changed = await inspect(app)
  assert.equal(get(changed, 'sequence', 'USAGE').effective, true)
  assert.equal(get(changed, 'relation', 'INSERT').effective, false)
  sql(
    'GRANT INSERT ON app_data.items TO app_runtime; REVOKE SELECT ON app_data.items FROM app_migration;',
  )
  const revoked = get(await inspect({ ...app, role: 'app_migration' }), 'relation', 'SELECT')
  assert.equal(revoked.ownership, 'owner')
  assert.equal(revoked.effective, false)
  assert.equal(revoked.grantable, true)
  const missing = await inspect({ ...app, schema: 'app_data.missing' })
  assert.equal(missing.status, 'partial')
  assert.equal(missing.rights.length, 4)
  const partial = await inspect({ ...app, relation: 'missing' })
  assert.equal(partial.status, 'partial')
  assert.equal(get(partial, 'relation', 'INSERT'), undefined)
  assert.equal(get(partial, 'sequence', 'USAGE').effective, true)
  assert.deepEqual(await inspect({ role: 'crowded' }), { status: 'limit', rights: [] })
  for (const fields of [{ database: 'blocked_inventory' }, { role: 'unknown_login' }])
    assert.deepEqual(await inspect(fields), { status: 'unavailable', rights: [] })
  const events = db.prepare("SELECT * FROM audit_events WHERE action='inventory.privileges'").all()
  assert.ok(
    events.some((e) => e.outcome === 'succeeded') &&
      events.some((e) => e.outcome === 'failed' || e.reason === 'denied'),
  )
  assert.ok(!JSON.stringify(events).includes('app_runtime'))
  console.log(
    'PostgreSQL privilege scopes, membership, ownership, live revocation and unknown coverage passed.',
  )
}
