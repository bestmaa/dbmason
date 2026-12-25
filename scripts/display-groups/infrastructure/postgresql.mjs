import { docker, secret, startContainer, stopContainer } from './docker.mjs'

const image =
  'postgres:17-alpine@sha256:742f40ea20b9ff2ff31db5458d127452988a2164df9e17441e191f3b72252193'
const identifier = (value) => '"' + value.replaceAll('"', '""') + '"'

export async function postgresFixture(id, label, readerAccess) {
  const name = 'dbmason-groups-' + secret()
  const admin = secret()
  const passwords = { owner: secret(), reader: secret() }
  const query = (sql, actor = 'admin', database = 'postgres') =>
    docker(
      [
        'exec',
        '-i',
        '-e',
        'PGPASSWORD',
        name,
        'psql',
        '-XqAt',
        '-v',
        'ON_ERROR_STOP=1',
        '-h',
        '127.0.0.1',
        '-U',
        actor === 'admin' ? 'postgres' : 'group_' + actor,
        '-d',
        database,
      ],
      { PGPASSWORD: actor === 'admin' ? admin : passwords[actor] },
      sql + ';\n',
    )
  const close = () => stopContainer(name)
  await startContainer({
    image,
    name,
    secretName: 'POSTGRES_PASSWORD',
    password: admin,
    processName: 'postgres',
    ping: () => query('SELECT 1'),
  })
  try {
    await query(`CREATE ROLE group_owner LOGIN PASSWORD '${passwords.owner}';
      CREATE ROLE group_reader LOGIN PASSWORD '${passwords.reader}';
      ALTER ROLE group_owner SET default_transaction_read_only = on;
      ALTER ROLE group_reader SET default_transaction_read_only = on;
      ALTER ROLE group_owner SET statement_timeout = 3000;
      ALTER ROLE group_reader SET statement_timeout = 3000;`)
    for (const database of ['warehouse', 'archive']) {
      await query('CREATE DATABASE ' + identifier(database))
      await query(`REVOKE ALL ON DATABASE ${identifier(database)} FROM PUBLIC;
        GRANT CONNECT ON DATABASE ${identifier(database)} TO group_owner;
        ${readerAccess && database === 'warehouse' ? 'GRANT CONNECT ON DATABASE warehouse TO group_reader;' : ''}`)
      await query(
        `REVOKE ALL ON SCHEMA public FROM PUBLIC;
        CREATE SCHEMA reporting; CREATE SCHEMA private_data;
        CREATE TABLE reporting.sample(id integer PRIMARY KEY); INSERT INTO reporting.sample VALUES (1);
        CREATE TABLE private_data.sample(id integer PRIMARY KEY); INSERT INTO private_data.sample VALUES (2);
        GRANT USAGE ON SCHEMA reporting, private_data TO group_owner;
        GRANT SELECT ON ALL TABLES IN SCHEMA reporting, private_data TO group_owner;
        ${
          readerAccess && database === 'warehouse'
            ? `GRANT USAGE ON SCHEMA reporting TO group_reader;
          GRANT SELECT ON reporting.sample TO group_reader;`
            : ''
        }`,
        'admin',
        database,
      )
    }
    const catalog = async (actor) => {
      const rows = JSON.parse(
        await query(
          `SELECT coalesce(json_agg(db), '[]') FROM (
        SELECT oid::text AS oid, datname AS database FROM pg_database
        WHERE NOT datistemplate AND datallowconn AND datname <> 'postgres'
          AND has_database_privilege(oid, 'CONNECT')
        ORDER BY datname LIMIT 33
      ) db`,
          actor,
        ),
      )
      if (rows.length > 32) return []
      const lists = await Promise.all(
        rows.map(async (database) => {
          const schemas = JSON.parse(
            await query(
              `SELECT coalesce(json_agg(ns), '[]') FROM (
          SELECT oid::text AS oid, nspname AS schema FROM pg_namespace
          WHERE nspname !~ '^pg_' AND nspname <> 'information_schema'
            AND has_schema_privilege(oid, 'USAGE')
            AND (SELECT oid::text FROM pg_database WHERE datname = current_database()) = '${database.oid}'
          ORDER BY nspname LIMIT 65
        ) ns`,
              actor,
              database.database,
            ),
          )
          if (schemas.length > 64) return []
          const entry = {
            server: id,
            environment: label,
            engine: 'PostgreSQL',
            database: database.database,
          }
          return [
            { ...entry, kind: 'database', identity: [database.oid] },
            ...schemas.map((schema) => ({
              ...entry,
              kind: 'schema',
              schema: schema.schema,
              identity: [database.oid, schema.oid],
            })),
          ]
        }),
      )
      return lists.flat()
    }
    const snapshot = async () => ({
      databases: await query(`SELECT datname, datacl FROM pg_database
        WHERE NOT datistemplate ORDER BY datname`),
      relations: await Promise.all(
        ['warehouse', 'archive'].map((database) =>
          query(
            `
        SELECT nspname, nspacl FROM pg_namespace WHERE nspname IN ('reporting', 'private_data') ORDER BY nspname;
        SELECT schemaname, tablename, tableowner FROM pg_tables
          WHERE schemaname IN ('reporting', 'private_data') ORDER BY 1, 2;
        SELECT oid::regclass, relacl FROM pg_class WHERE oid IN ('reporting.sample'::regclass, 'private_data.sample'::regclass)
          ORDER BY 1;
        SELECT * FROM reporting.sample; SELECT * FROM private_data.sample;`,
            'admin',
            database,
          ),
        ),
      ),
    })
    return {
      catalog,
      close,
      snapshot,
      probe: (actor, database, schema) =>
        query('SELECT * FROM ' + identifier(schema) + '.sample', actor, database),
      renameSchema: () =>
        query('ALTER SCHEMA reporting RENAME TO renamed_report', 'admin', 'warehouse'),
      revokeReporting: () =>
        query('REVOKE USAGE ON SCHEMA reporting FROM group_reader', 'admin', 'warehouse'),
    }
  } catch (error) {
    await close()
    throw error
  }
}
