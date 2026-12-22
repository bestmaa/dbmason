import { mysqlRecovery } from './lifecycleRecovery.mjs'
import assert from 'node:assert/strict'
import mysql from 'mysql2/promise'
export function mysqlLifecycle(fixture) {
  const { execute, user, port, database } = fixture
  const sql = (text) =>
    execute(
      ['sh', '-ec', 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql --user=root --batch -N'],
      text,
    )
  return {
    snapshot: () => sql(`SHOW CREATE DATABASE ${database}; SHOW GRANTS FOR '${user}'@'%';`),
    checkSchema: (schema) => assert.ok(sql(`SHOW CREATE DATABASE ${schema}`).includes('utf8mb4')),
    async login(name, password, ok) {
      const open = () =>
        mysql.createConnection({
          host: '127.0.0.1',
          port,
          user: name,
          password,
          ssl: { rejectUnauthorized: false },
        })
      if (ok) await (await open()).end()
      else await assert.rejects(open(), (e) => [1045, 3118].includes(e.errno))
    },
    async safety(context) {
      const { name, schema, call, rotate, remove } = context
      await mysqlRecovery(fixture, context)
      const id = `'${name}'@'%'`
      await call({ ...rotate, host: 'localhost' }, null, 409)
      sql(`GRANT SELECT ON ${schema}.* TO ${id} WITH GRANT OPTION`)
      await call(rotate, null, 403)
      sql(`REVOKE GRANT OPTION ON ${schema}.* FROM ${id}`)
      const refusal = await call(remove)
      assert.equal(refusal.status, 'blocked')
      assert.ok(refusal.dependencies.some((s) => s.includes(schema)))
      sql(
        `REVOKE SELECT ON ${schema}.* FROM ${id}; CREATE ROLE '${name}_role'; GRANT '${name}_role' TO ${id};`,
      )
      await call(rotate, null, 403)
      sql(`REVOKE '${name}_role' FROM ${id}; GRANT PROXY ON ${id} TO '${user}'@'%'`)
      await call(rotate, null, 403)
      sql(`REVOKE PROXY ON ${id} FROM '${user}'@'%'; GRANT PROCESS ON *.* TO ${id}`)
      await call(rotate, null, 403)
      sql(`REVOKE PROCESS ON *.* FROM ${id}`)
    },
  }
}
