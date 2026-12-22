export function postgresFixture(execute, database, user, password) {
  const sql = (statement, target = 'postgres') =>
    execute(
      ['psql', '-Xq', '-v', 'ON_ERROR_STOP=1', '-U', 'db_control_test_admin', '-d', target],
      statement,
    )
  sql(`CREATE DATABASE ${database};`)
  sql(`CREATE ROLE ${user} LOGIN PASSWORD '${password}';`)
  sql(
    `CREATE TABLE public.projects (id integer);
       CREATE TABLE public.private_items (id integer);
       GRANT SELECT ON public.projects TO ${user};`,
    database,
  )
}
