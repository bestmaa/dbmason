import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'

const images = {
  postgresql:
    'postgres:17-alpine@sha256:742f40ea20b9ff2ff31db5458d127452988a2164df9e17441e191f3b72252193',
  mysql: 'mysql:8.4.10@sha256:c592c15aaf4a1961e15d82eb31ea5987dda862d1c4b1e93424438c0e91dc1f8d',
}
function docker(args, options = {}) {
  return execFileSync('docker', args, {
    stdio: 'pipe',
    encoding: 'utf8',
    timeout: 25_000,
    ...options,
  }).trim()
}

export async function isolated(engine, test) {
  const pg = engine === 'postgresql'
  const key = pg ? 'POSTGRES_PASSWORD' : 'MYSQL_ROOT_PASSWORD'
  const database = pg ? 'POSTGRES_DB=workshop' : 'MYSQL_DATABASE=workshop'
  const env = { ...process.env, [key]: randomBytes(24).toString('hex') }
  const id = docker(
    [
      'run',
      '--pull=never',
      '--rm',
      '--detach',
      '--network',
      'none',
      '--env',
      key,
      '--env',
      database,
      '--env',
      'MYSQL_INITDB_SKIP_TZINFO=1',
      images[engine],
    ],
    { env },
  )
  if (!/^[a-f0-9]{64}$/.test(id)) throw new Error('Unexpected container identifier')
  try {
    const command = pg
      ? 'PGPASSWORD="$POSTGRES_PASSWORD" exec psql -h 127.0.0.1 -U postgres -d workshop -XqAt -v schema=workshop -v ON_ERROR_STOP=1'
      : 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -h127.0.0.1 -uroot --batch --raw --skip-column-names workshop'
    const sql = (input) => docker(['exec', '-i', id, 'sh', '-ec', command], { input })
    for (let i = 0; i < 120; i++) {
      let ready = false
      try {
        ready = sql('SELECT 1;') === '1'
      } catch (error) {
        if (i === 119) throw error
      }
      if (ready) return await run(test, sql, pg)
      await wait(500)
    }
    throw new Error('Database unavailable')
  } finally {
    docker(['rm', '--force', '--volumes', id])
  }
}

async function run(test, sql, pg) {
  sql(
    (pg ? 'CREATE SCHEMA workshop; SET search_path TO workshop; CREATE ROLE next_owner;' : '') +
      `CREATE TABLE parent (a integer, b integer, PRIMARY KEY(a,b));
     CREATE TABLE child (a integer, b integer, CONSTRAINT child_pair FOREIGN KEY (a,b) REFERENCES parent(a,b));
     CREATE VIEW parent_view AS SELECT a,b FROM parent;
     CREATE TABLE items (id integer, obsolete integer);
     CREATE TABLE untouched (id integer);
     INSERT INTO untouched VALUES (13);`,
  )
  await test(sql)
}
