import { mysqlActions } from './actionCheck.mjs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { protect } from '../identity/fixture.mjs'

export async function mysqlPrivileges(
  request,
  fixture,
  record,
  [owner, admin, operator, viewer],
  profile,
) {
  const { execute, engine, user, password } = fixture
  const { id, revision } = record
  const base = {
    action: 'privileges',
    connection: { id, revision },
    database: 'access_demo',
    user: 'grant_demo',
    host: '%',
    table: 'orders',
    column: 'label',
    routine: 'order_count',
    routineType: 'PROCEDURE',
  }
  if (engine !== 'mysql') {
    await request(owner, base, 400)
    return
  }
  const sql = (text) =>
    execute(
      ['sh', '-ec', 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql --user=root --batch -N'],
      text,
    )
  sql(`CREATE DATABASE access_demo;
 CREATE DATABASE accessXdemo;
 USE access_demo;
 CREATE TABLE orders(id int,label varchar(60));
 CREATE PROCEDURE order_count() SELECT count(*) FROM orders;
 CREATE USER 'grant_demo'@'%', 'grant_demo'@'localhost', 'column_demo'@'%', 'routine_demo'@'%',
 'wild_demo'@'%', 'role_demo'@'%', 'proxy_demo'@'%', 'global_demo'@'%', 'auth_demo'@'%' ACCOUNT LOCK;
 ALTER USER 'grant_demo'@'localhost' IDENTIFIED BY '${password}' ACCOUNT UNLOCK;
 ALTER USER 'auth_demo'@'%' IDENTIFIED BY '${password}' ACCOUNT UNLOCK;
 GRANT SELECT ON access_demo.orders TO 'grant_demo'@'%' WITH GRANT OPTION;
 GRANT ALL PRIVILEGES ON \`access\\_demo\`.* TO 'grant_demo'@'localhost';
 GRANT UPDATE(label) ON access_demo.orders TO 'column_demo'@'%';
 GRANT EXECUTE ON PROCEDURE access_demo.order_count TO 'routine_demo'@'%';
 GRANT SELECT ON \`access%\`.* TO 'wild_demo'@'%';
 CREATE ROLE 'hidden_access_role'@'%';
 GRANT SELECT ON access_demo.orders TO 'hidden_access_role'@'%';
 GRANT 'hidden_access_role'@'%' TO 'role_demo'@'%' WITH ADMIN OPTION;
 SET DEFAULT ROLE ALL TO 'role_demo'@'%';
 GRANT PROXY ON 'grant_demo'@'localhost' TO 'proxy_demo'@'%' WITH GRANT OPTION;
 GRANT PROCESS ON *.* TO 'global_demo'@'%';`)
  protect('hidden_access_role')
  const fingerprint = () =>
    createHash('sha256')
      .update(
        sql(`SHOW GRANTS FOR 'grant_demo'@'%';
 SHOW GRANTS FOR 'grant_demo'@'localhost';
 SHOW GRANTS FOR 'column_demo'@'%';
 SHOW GRANTS FOR 'routine_demo'@'%';
 SHOW GRANTS FOR 'role_demo'@'%';
 SHOW GRANTS FOR 'proxy_demo'@'%';
 SHOW GRANTS FOR 'wild_demo'@'%';
 SELECT COUNT(*) FROM access_demo.orders;
 SHOW TABLES IN access_demo;`),
      )
      .digest('hex')
  const before = fingerprint()
  const inspect = (fields = {}, status = 200) => request(admin, { ...base, ...fields }, status)
  for (const session of [operator, viewer]) await request(session, base, 403)
  await inspect({ connection: { id, revision: 'stale' } }, 409)
  await inspect({ host: '' }, 400)
  await inspect({ table: '' }, 400)
  await inspect({ schema: 'access_demo' }, 400)
  assert.deepEqual(await inspect({ host: '127.0.0.1' }), { status: 'unknown' })
  const remote = await inspect()
  assert.equal(remote.status, 'observed')
  assert.equal(remote.account.inspector, 'root@%')
  assert.equal(remote.account.same, false)
  assert.equal(remote.account.sessionRoles, null)
  assert.equal(remote.database.privileges, '')
  assert.equal(remote.objects.table, 'SELECT,GRANT')
  const local = await inspect({ host: 'localhost' })
  assert.equal(local.database.privileges.split(',').length, 18)
  assert.equal(local.database.wildcard, false)
  assert.equal(local.objects.table, '')
  assert.equal(local.account.proxied, true)
  const actual = execute(
    ['sh', '-ec', 'read -r MYSQL_PWD; export MYSQL_PWD; exec mysql --user=grant_demo -NB'],
    password + '\nSELECT CURRENT_USER()',
  )
  assert.equal(actual, 'grant_demo@localhost')
  assert.equal(
    (await inspect({ host: 'localhost', database: 'accessXdemo' })).database.privileges,
    '',
  )
  const role = await inspect({ user: 'role_demo' })
  assert.ok(role.account.roles && role.account.defaultRole && role.account.adminOption)
  assert.equal(role.objects.table, '')
  const proxy = await inspect({ user: 'proxy_demo' })
  assert.ok(proxy.account.proxy && proxy.account.proxyGrant)
  const wild = await inspect({ user: 'wild_demo' })
  assert.ok(wild.database.wildcard)
  assert.equal(wild.database.privileges, '')
  const column = await inspect({ user: 'column_demo' })
  assert.equal(column.objects.column, 'UPDATE')
  assert.equal(column.objects.anyTable, false)
  assert.equal(column.objects.anyColumn, true)
  assert.equal((await inspect({ user: 'column_demo', column: 'id' })).objects.column, '')
  const routine = await inspect({ user: 'routine_demo' })
  assert.equal(routine.objects.routine, 'EXECUTE')
  assert.equal(routine.objects.anyRoutine, true)
  assert.equal(
    (await inspect({ user: 'routine_demo', routineType: 'FUNCTION' })).objects.routine,
    '',
  )
  assert.equal((await inspect({ user: 'global_demo' })).account.global, 'PROCESS')
  const self = await inspect({ user: 'root' })
  assert.equal(self.account.same, true)
  assert.equal(self.account.sessionRoles, false)
  const limited = profile(fixture)
  limited.name = 'Limited inspection'
  limited.target.username = user
  const { connection } = await request(owner, {
    action: 'save',
    profile: limited,
    previous: null,
    replacement: password,
  })
  const temporary = { id: connection.id, revision: connection.revision }
  try {
    await mysqlActions(request, base, sql, password, operator, viewer, temporary, fixture.database)
    assert.deepEqual(await inspect({ connection: temporary, database: fixture.database }), {
      status: 'unknown',
    })
  } finally {
    await request(owner, { action: 'remove', ...temporary })
  }
  assert.equal(fingerprint(), before)
  console.log(
    'MySQL exact hosts, database patterns, grants by scope, limited access and unchanged state passed.',
  )
}
