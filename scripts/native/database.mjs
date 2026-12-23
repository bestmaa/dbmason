import { seed as postgresSeed } from '../../tests/postgres/nativeImage.mjs'
import { seed as mysqlSeed } from '../../tests/mysql/nativeImage.mjs'
import { create, databaseImage, docker, random, waitFor } from './sandbox.mjs'
import { postgresFixture } from '../../tests/postgres/catalogFixture.mjs'
import { mysqlFixture } from '../../tests/mysql/catalogFixture.mjs'

export async function provision(engine) {
  const pg = engine === 'postgres'
  const username = pg ? 'db_control_test_admin' : 'root'
  const database = 'dbmason_test_' + random().slice(0, 8)
  const user = 'reader_' + random().slice(0, 8)
  const password = random()
  const admin = random()
  const login = pg
    ? { POSTGRES_PASSWORD: admin, POSTGRES_USER: username }
    : { MYSQL_ROOT_PASSWORD: admin, MYSQL_ROOT_HOST: '%' }
  const host = engine + '-test'
  const mount = pg ? '/var/lib/postgresql/data' : '/var/lib/mysql'
  const id = create(
    ['--network-alias', host, '--tmpfs', mount + ':size=768m', databaseImage(engine)],
    login,
  )
  docker(['start', id])
  const execute = (args, sql) => docker(['exec', '-i', id, ...args], sql)
  await waitFor(() => {
    try {
      if (pg) execute(['pg_isready', '-h', '127.0.0.1', '-U', username, '-d', 'postgres'])
      else
        execute([
          'sh',
          '-ec',
          'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -h127.0.0.1 -uroot -N -e "SELECT 1"',
        ])
      return true
    } catch {
      return false
    }
  })
  const seed = pg ? postgresSeed : mysqlSeed
  const setup = pg ? postgresFixture : mysqlFixture
  setup(execute, database, user, password)
  const sql = (q) =>
    execute(
      pg
        ? ['psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-U', username, '-d', database]
        : ['sh', '-ec', 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot -NB ' + database],
      q,
    )

  return {
    id,
    engine: pg ? 'postgresql' : 'mysql',
    user,
    password,
    database,
    admin,
    ...seed(sql, user),
    target: {
      host,
      port: pg ? 5432 : 3306,
      sslMode: pg ? 'disable' : 'require',
      database,
      username,
    },
  }
}
