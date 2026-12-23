import assert from 'node:assert/strict'
import pg from 'pg'
import mysql from 'mysql2/promise'

export function setupProfiles(f) {
  const { execute, username, database, password } = f
  const postgres = f.engine === 'postgresql'
  const accounts = ['app_ddl', 'app_dml', 'app_maint', 'app_review', 'app_ui', 'app_audit']
  if (postgres) {
    const sql = (text) =>
      execute(['psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-U', username, '-d', database], text)
    sql(
      accounts.map((user) => `CREATE ROLE ${user} LOGIN PASSWORD '${password}';`).join('\n') +
        'CREATE SCHEMA billing;CREATE TABLE public.profile_test(id int); GRANT SELECT ON pg_authid TO app_audit;',
    )
  } else {
    execute(
      ['sh', '-ec', 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql --user=root'],
      accounts.map((user) => `CREATE USER '${user}'@'%' IDENTIFIED BY '${password}';`).join('\n') +
        'CREATE DATABASE profile_data; CREATE TABLE profile_data.profile_test(id int); GRANT SELECT,PROCESS ON *.* TO app_audit;',
    )
  }
}
async function connect(f, user) {
  const config = {
    host: '127.0.0.1',
    port: f.port,
    user,
    password: f.password,
    database: f.engine === 'mysql' ? 'profile_data' : f.database,
  }
  if (f.engine === 'postgresql') {
    const client = new pg.Client(config)
    await client.connect()
    return client
  }
  return mysql.createConnection({ ...config, ssl: { rejectUnauthorized: false } })
}
export async function migrate(f, late) {
  const client = await connect(f, 'app_ddl')
  try {
    const pg = f.engine === 'postgresql'
    const table = (pg ? 'billing.' : '') + (late ? 'later' : 'orders')
    await client.query(
      'CREATE TABLE ' + table + '(id ' + (pg ? 'serial' : 'int auto_increment') + ' primary key)',
    )
    await client.query('ALTER TABLE ' + table + ' ADD COLUMN amount integer')
  } finally {
    await client.end()
  }
}
export async function runtime(f) {
  const pg = f.engine === 'postgresql'
  const client = await connect(f, 'app_dml')
  const test = (sql) => client.query(sql)
  const deny = (sql) =>
    assert.rejects(test(sql), (e) =>
      pg ? e.code === '42501' : [1142, 1044, 1143].includes(e.errno),
    )
  try {
    for (const table of pg ? ['billing.orders', 'billing.later'] : ['orders']) {
      await test('INSERT INTO ' + table + '(amount) VALUES(21)')
      await test('UPDATE ' + table + ' SET amount=42 WHERE id=1')
      const rows = await test('SELECT amount FROM ' + table)
      assert.equal((pg ? rows.rows : rows[0])[0].amount, 42)
      await test('DELETE FROM ' + table + ' WHERE id=1')
      await deny('ALTER TABLE ' + table + ' ADD COLUMN invalid integer')
    }
    await deny('CREATE TABLE ' + (pg ? 'billing.' : '') + 'invalid(id int)')
    await deny('SELECT * FROM ' + (pg ? 'public.' : '') + 'profile_test')
    if (pg) await deny('CREATE SCHEMA unrestricted')
    else await deny('SELECT * FROM later')
  } finally {
    await client.end()
  }
}
