import { postgresRecovery } from './lifecycleRecovery.mjs'
import assert from 'node:assert/strict'
import pg from 'pg'
export function postgresLifecycle(fixture) {
  const { execute, username, port, database } = fixture
  const sql = (text) =>
    execute(['psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-U', username, '-d', database], text)
  return {
    snapshot: () =>
      sql(
        "SELECT datname,datdba,datacl FROM pg_database WHERE datname=current_database(); SELECT relname,relacl FROM pg_class WHERE relnamespace='public'::regnamespace ORDER BY 1;",
      ),
    checkSchema: (schema) =>
      assert.equal(sql(`SELECT count(*) FROM pg_database WHERE datname='${schema}'`), '1'),
    async login(name, password, ok) {
      const client = new pg.Client({
        host: '127.0.0.1',
        port,
        database,
        user: name,
        password,
        ssl: false,
      })
      try {
        if (ok) await client.connect()
        else await assert.rejects(client.connect(), (e) => ['28000', '28P01'].includes(e.code))
      } finally {
        await client.end()
      }
    },
    async safety(context) {
      const { name, schema, call, apply, rotate, remove, create } = context
      await postgresRecovery(fixture, sql, context)
      const other = name + '_owner'
      sql(`CREATE ROLE ${other} CREATEDB; GRANT ${other} TO ${name} WITH INHERIT FALSE, SET TRUE;`)
      await call(rotate, null, 403)
      sql(
        `REVOKE ${other} FROM ${name}; GRANT CONNECT ON DATABASE ${schema} TO ${name} WITH GRANT OPTION;`,
      )
      await call(rotate, null, 403)
      sql(
        `REVOKE ALL ON DATABASE ${schema} FROM ${name}; GRANT SELECT ON public.projects TO ${name}`,
      )
      await call(rotate)
      sql(`GRANT SELECT ON public.projects TO ${name} WITH GRANT OPTION`)
      await call(rotate, null, 403)
      sql(`REVOKE GRANT OPTION FOR SELECT ON public.projects FROM ${name}`)
      const refusal = await call(remove)
      assert.equal(refusal.status, 'blocked')
      assert.ok(refusal.dependencies.some((s) => s.includes(database)))
      sql(`REVOKE SELECT ON public.projects FROM ${name}`)
      await call({ ...create, name: name + '_missing', connect: ['absent_database'] }, null, 409)
      await apply({ ...create, name: name + '_connected', connect: [schema] })
      assert.equal(
        sql(
          `SELECT count(*) FROM pg_database d,aclexplode(d.datacl) a JOIN pg_roles r ON r.oid=a.grantee WHERE d.datname='${schema}' AND r.rolname='${name}_connected'`,
        ),
        '1',
      )
      sql(`CREATE ROLE ${name}_owner2 NOLOGIN`)
      await apply({ kind: 'createDatabase', name: schema + '_owned', owner: name + '_owner2' })
      assert.equal(
        sql(`SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname='${schema}_owned'`),
        name + '_owner2',
      )
      await call({ ...rotate, name: name + '_owner2' }, null, 403)
    },
  }
}
