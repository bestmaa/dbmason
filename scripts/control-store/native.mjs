import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { verifyRecords } from './copy.mjs'
import { integrity, knownRevisions } from './source.mjs'
import { verifyQueryItems } from './query-vault.mjs'

export const schemaV1 = readFileSync(
  new URL('../../apps/api/control/v1.sql', import.meta.url),
  'utf8',
)
export const schemaV2 = readFileSync(
  new URL('../../apps/api/control/v2.sql', import.meta.url),
  'utf8',
)
export const schemaV3 = readFileSync(
  new URL('../../apps/api/control/v3.sql', import.meta.url),
  'utf8',
)

function objects(db) {
  return db
    .prepare(
      "SELECT type,name,sql FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' ORDER BY type,name",
    )
    .all()
    .map(({ type, name, sql }) => ({ type, name, sql: sql.replaceAll('\r\n', '\n') }))
}

function count(db, table) {
  return db.prepare('SELECT count(*) n FROM ' + table).get().n
}

function setup(db) {
  const entry = db.prepare('SELECT * FROM migration_history WHERE version=1').get()
  const users = count(db, 'users')
  if (
    !entry ||
    Boolean(entry.setup_completed) !== Boolean(users) ||
    (entry.source_revision !== 'fresh' &&
      (!users || !knownRevisions.includes(entry.source_revision))) ||
    (users &&
      !db
        .prepare(
          "SELECT 1 FROM users u JOIN user_roles r ON u.id=r.user_id WHERE r.role='owner' AND u.suspended_at IS NULL",
        )
        .get())
  ) {
    throw new Error('Invalid setup state')
  }
  return users
}

export function verifyNative(db, version) {
  if (![1, 2, 3].includes(version)) throw new Error('Unexpected store layout')
  const reference = new DatabaseSync(':memory:')
  try {
    db.exec('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON')
    reference.exec(schemaV1)
    if (version >= 2) reference.exec(schemaV2)
    if (version === 3) reference.exec(schemaV3)
    if (
      db.prepare('PRAGMA user_version').get().user_version !== version ||
      db.prepare('PRAGMA application_id').get().application_id !== 1145195859 ||
      JSON.stringify(objects(reference)) !== JSON.stringify(objects(db))
    ) {
      throw new Error('Unexpected store layout')
    }
    integrity(db)
    verifyRecords(db)
    if (version >= 2) verifyQueryItems(db)
    return {
      version,
      users: setup(db),
      connections: count(db, 'connections'),
      events: count(db, 'audit_events'),
    }
  } finally {
    reference.close()
  }
}
