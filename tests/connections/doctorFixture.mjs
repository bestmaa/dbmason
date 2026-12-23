import assert from 'node:assert/strict'
import pg from 'pg'
export const account = 'startup_user'
export const sequence = 'startup_counter'
export const dbName = 'startup_test'
export async function postgresCases(f) {
  const sql = (q, database = f.database) =>
    f.execute(['psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-U', f.username, '-d', database], q)
  sql(`CREATE ROLE ${account} LOGIN PASSWORD '${f.password}';
 CREATE DATABASE ${dbName};
 CREATE DATABASE startup_denied;
 REVOKE CONNECT ON DATABASE startup_denied FROM PUBLIC;
 CREATE DATABASE startup_hidden;`)
  sql(
    `GRANT USAGE,CREATE ON SCHEMA public TO ${account};
 CREATE SEQUENCE public.${sequence};
 GRANT USAGE ON SEQUENCE public.${sequence} TO ${account};
 CREATE SEQUENCE public.restricted_counter;
 CREATE SCHEMA private_schema;`,
    dbName,
  )
  sql('REVOKE SELECT ON pg_catalog.pg_namespace FROM PUBLIC;', 'startup_hidden')
  const client = new pg.Client({
    host: '127.0.0.1',
    port: f.port,
    user: account,
    password: f.password,
    database: dbName,
  })
  await client.connect()
  try {
    await client.query('BEGIN')
    await client.query('CREATE TABLE public.startup_check(id int)')
    await assert.rejects(client.query('CREATE SCHEMA application'), (e) => e.code === '42501')
    await client.query('ROLLBACK')
  } finally {
    await client.end()
  }
  assert.equal(
    sql(
      "SELECT to_regclass('public.startup_check'),to_regnamespace('application'),last_value,is_called FROM public.startup_counter",
      dbName,
    ),
    '||1|f',
  )
  const snapshot = () =>
    sql(
      `SELECT current_setting('server_version_num')::int / 10000,
    has_database_privilege('startup_user',current_database(),'CONNECT'),
    has_database_privilege('startup_user',current_database(),'CREATE'),
    has_schema_privilege('startup_user','public','CREATE'),
    has_sequence_privilege('startup_user','startup_counter','USAGE');
    SELECT datacl FROM pg_database WHERE datname='startup_denied';
    SELECT nspacl FROM pg_namespace WHERE nspname='public';
    SELECT relacl FROM pg_class WHERE oid='startup_counter'::regclass;`,
      dbName,
    )
  const before = snapshot()
  assert.ok(before.startsWith('17|t|f|t|t\n') && before.includes('startup_user'))
  console.log(
    'Startup reproduced. Login and public table creation succeeded, new schema denied, transaction rolled back.',
  )
  return () => assert.ok(snapshot() === before, 'PostgreSQL startup grants changed')
}
export function mysqlCases(f) {
  const sql = (text) =>
    f.execute(
      ['sh', '-ec', 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql --user=root --batch'],
      text,
    )
  sql(`CREATE DATABASE ${dbName};
 CREATE DATABASE startup_denied;
 CREATE USER '${account}'@'%' IDENTIFIED BY '${f.password}';
 GRANT CREATE,ALTER,INSERT,INDEX ON \`startup\\_test\`.* TO '${account}'@'%';`)
  const snapshot = () => sql("SELECT VERSION(); SHOW GRANTS FOR 'startup_user'@'%';")
  const before = snapshot()
  assert.match(before, /\n8\.4\./)
  assert.ok(
    before.includes('INSERT') &&
      before.includes('CREATE') &&
      before.includes('INDEX') &&
      before.includes('ALTER'),
  )
  return () => assert.ok(snapshot() === before, 'MySQL startup grants changed')
}
