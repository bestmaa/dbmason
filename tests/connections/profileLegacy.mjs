import assert from 'node:assert/strict'
import { PostgresEngine } from '../../src/modules/database-manager/infrastructure/postgresql/PostgresEngine.ts'
import { MysqlEngine } from '../../src/modules/database-manager/infrastructure/mysql/MysqlEngine.ts'
const levels = ['connect', 'read', 'write', 'developer']
export function seedProfiles(db) {
  for (const engine of ['postgresql', 'mysql']) {
    for (const level of levels) {
      db.prepare(
        'INSERT INTO access_profiles (name,code,engine,level,description) VALUES (?,?,?,?,?)',
      ).run('Saved ' + level, engine + '_' + level, engine, level, 'Prior version')
    }
  }
}
export async function legacyProfiles(fixtures) {
  const checks = []
  for (const f of fixtures) {
    const pg = f.engine === 'postgresql'
    const engine = pg ? new PostgresEngine() : new MysqlEngine()
    const config = {
      host: '127.0.0.1',
      port: f.port,
      username: f.username,
      password: f.secret,
      database: f.database,
      sslMode: pg ? 'disable' : 'require',
    }
    const database = 'legacy_access_test'
    await engine.createDatabase(config, { name: database, owner: null })
    if (pg)
      f.execute(
        ['psql', '-Xq', '-v', 'ON_ERROR_STOP=1', '-U', f.username, '-d', database],
        'CREATE TABLE public.entries(id serial primary key)',
      )
    else
      f.execute(
        ['sh', '-ec', 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql --user=root'],
        'CREATE TABLE legacy_access_test.entries(id int primary key)',
      )
    for (const level of levels) {
      const name = 'legacy_' + level + (pg ? '' : '@%')
      await engine.createPrincipal(config, { name, access: [{ database, level }] })
      const read = async () =>
        (await engine.getPrincipalAccess(config, name)).databases.find(
          (row) => row.database === database,
        )
      const before = await read()
      assert.ok(before && before.effectivePreset)
      assert.equal(before.directPreset, !pg && level === 'connect' ? 'none' : level)
      checks.push(async () => assert.deepEqual(await read(), before))
    }
  }
  return async () => {
    for (const check of checks) await check()
    console.log(
      'All four legacy presets retained their direct and effective grants on both engines.',
    )
  }
}
