import { mysqlFixture } from './infrastructure/mysql.mjs'
import { postgresFixture } from './infrastructure/postgresql.mjs'

export async function fixture() {
  const results = await Promise.allSettled([
    postgresFixture('pg-east', 'Postgres East', true),
    postgresFixture('pg-west', 'Postgres West', false),
    mysqlFixture('mysql-east', 'MySQL East', true),
    mysqlFixture('mysql-west', 'MySQL West', false),
  ])
  const engines = results.filter((item) => item.status === 'fulfilled').map((item) => item.value)
  const close = async () => {
    const stopped = await Promise.allSettled(engines.map((engine) => engine.close()))
    if (stopped.some((result) => result.status === 'rejected')) {
      throw new Error('Could not clean up every disposable display group container.')
    }
  }
  if (engines.length !== results.length) {
    await close()
    throw new Error('Unable to start the disposable PostgreSQL and MySQL fixture.')
  }
  const catalog = async (actor) => {
    const reads = await Promise.allSettled(engines.map((engine) => engine.catalog(actor)))
    return reads.flatMap((item) => (item.status === 'fulfilled' ? item.value : []))
  }
  return { engines, catalog, close }
}
