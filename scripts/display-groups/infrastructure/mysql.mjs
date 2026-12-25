import { docker, secret, startContainer, stopContainer } from './docker.mjs'

const image = 'mysql:8.4.10@sha256:c592c15aaf4a1961e15d82eb31ea5987dda862d1c4b1e93424438c0e91dc1f8d'
const identifier = (value) => '`' + value.replaceAll('`', '``') + '`'

export async function mysqlFixture(id, label, readerAccess) {
  const name = 'dbmason-groups-' + secret()
  const admin = secret()
  const passwords = { owner: secret(), reader: secret() }
  const query = (sql, actor = 'admin') =>
    docker(
      [
        'exec',
        '-i',
        '-e',
        'MYSQL_PWD',
        name,
        'mysql',
        '-BN',
        '-u',
        actor === 'admin' ? 'root' : 'group_' + actor,
      ],
      { MYSQL_PWD: actor === 'admin' ? admin : passwords[actor] },
      sql + ';\n',
    )
  const close = () => stopContainer(name)
  await startContainer({
    image,
    name,
    secretName: 'MYSQL_ROOT_PASSWORD',
    password: admin,
    processName: 'mysqld',
    ping: () => query('SELECT 1'),
  })
  try {
    await query(`CREATE USER 'group_owner'@'localhost' IDENTIFIED BY '${passwords.owner}';
      CREATE USER 'group_reader'@'localhost' IDENTIFIED BY '${passwords.reader}';`)
    const create = (database) => {
      const target = identifier(database)
      return query(`CREATE DATABASE ${target};
        CREATE TABLE ${target}.sample(fixture_id CHAR(48) PRIMARY KEY, id INT NOT NULL);
        INSERT INTO ${target}.sample VALUES ('${secret()}', 1);
        GRANT SELECT ON ${target}.* TO 'group_owner'@'localhost';
        ${readerAccess && database === 'warehouse' ? `GRANT SELECT ON ${target}.* TO 'group_reader'@'localhost';` : ''}`)
    }
    for (const database of ['warehouse', 'archive']) await create(database)
    const catalog = async (actor) => {
      const rows = await query(
        `SELECT schema_name FROM information_schema.schemata
        WHERE schema_name NOT IN ('information_schema','performance_schema','mysql','sys')
        ORDER BY BINARY schema_name LIMIT 33`,
        actor,
      )
      const databases = rows ? rows.split('\n') : []
      if (databases.length > 32) return []
      const entries = await Promise.all(
        databases.map(async (database) => {
          const value = await query(
            `SELECT fixture_id FROM ${identifier(database)}.sample LIMIT 2`,
            actor,
          )
          if (!/^[a-f0-9]{48}$/.test(value)) return null
          return {
            server: id,
            environment: label,
            engine: 'MySQL',
            kind: 'database',
            database,
            identity: [value],
          }
        }),
      )
      return entries.filter(Boolean)
    }
    const snapshot = () =>
      query(`SHOW DATABASES; SHOW GRANTS FOR 'group_owner'@'localhost';
      SHOW GRANTS FOR 'group_reader'@'localhost'; SHOW CREATE TABLE warehouse.sample;
      SHOW CREATE TABLE archive.sample; SELECT * FROM warehouse.sample; SELECT * FROM archive.sample;`)
    return {
      catalog,
      close,
      snapshot,
      probe: (actor, database) => query(`SELECT id FROM ${identifier(database)}.sample`, actor),
      dropArchive: () => query('DROP DATABASE archive'),
      recreateArchive: () => create('archive'),
    }
  } catch (error) {
    await close()
    throw error
  }
}
