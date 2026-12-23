import { DatabaseSync } from 'node:sqlite'
import { SQLiteSyncDialect } from '@payloadcms/db-sqlite/drizzle/sqlite-core'
import { migrations } from '../../src/migrations/index.ts'

export const knownRevisions = [
  '20260720_095859_initial',
  '20260728_115052_add_two_factor_auth',
  '20260728_173241_add_external_connection_endpoint',
  '20261222_201624_add_password_request_timestamp',
]

export async function installLegacy(db, count) {
  const dialect = new SQLiteSyncDialect()
  const run = async (statement) => {
    const query = dialect.sqlToQuery(statement)
    if (query.params.length) throw new Error('Unexpected migration parameters')
    db.exec(query.sql)
  }
  for (const [index, migration] of migrations.slice(0, count).entries()) {
    if (knownRevisions[index] !== migration.name) throw new Error('Unrecognized migration')
    await migration.up({ db: { run } })
    db.prepare('INSERT INTO payload_migrations (name,batch) VALUES (?,1)').run(migration.name)
  }
}

export function shape(db) {
  return db
    .prepare(
      "SELECT type,name,sql FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' ORDER BY type,name",
    )
    .all()
    .map(({ type, name, sql }) => [type, name, sql.replaceAll(/\s+/gu, ' ').trim()])
}

export function integrity(db) {
  if (
    db.prepare('PRAGMA integrity_check').get()?.integrity_check !== 'ok' ||
    db.prepare('PRAGMA foreign_key_check').get()
  )
    throw new Error('Integrity failure')
}

export async function inspectSource(db) {
  db.exec('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON')
  if (db.prepare('PRAGMA user_version').get().user_version !== 0)
    throw new Error('Unknown source version')
  const history = db.prepare('SELECT name FROM payload_migrations ORDER BY id').all()
  if (
    !history.length ||
    history.some(({ name }, index) => !knownRevisions[index] || name !== knownRevisions[index])
  )
    throw new Error('Unknown migration history')
  const reference = new DatabaseSync(':memory:')
  try {
    await installLegacy(reference, history.length)
    if (JSON.stringify(shape(reference)) !== JSON.stringify(shape(db)))
      throw new Error('Unknown schema')
  } finally {
    reference.close()
  }
  integrity(db)
  return history.at(-1).name
}
