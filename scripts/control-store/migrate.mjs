import { backup, DatabaseSync } from 'node:sqlite'
import {
  chmodSync,
  linkSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  unlinkSync,
  rmSync,
} from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { copyRecords, verifyRecords } from './copy.mjs'
import { inspectSource, integrity, shape } from './source.mjs'

const schema = readFileSync(new URL('../../apps/api/control/v1.sql', import.meta.url), 'utf8')
const flags = { readOnly: true, allowExtension: false }

function privateDatabase(path) {
  const db = new DatabaseSync(path)
  chmodSync(path, 0o600)
  db.exec(
    'PRAGMA trusted_schema=OFF; PRAGMA foreign_keys=ON; PRAGMA synchronous=FULL; PRAGMA journal_mode=DELETE',
  )
  return db
}

export function verifyStore(path) {
  const db = new DatabaseSync(path, flags)
  const reference = new DatabaseSync(':memory:')
  try {
    db.exec('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON')
    reference.exec(schema)
    if (
      db.prepare('PRAGMA user_version').get().user_version !== 1 ||
      db.prepare('PRAGMA application_id').get().application_id !== 1145195859 ||
      JSON.stringify(shape(reference)) !== JSON.stringify(shape(db))
    )
      throw new Error('Unexpected store layout')
    integrity(db)
    verifyRecords(db)
    const entry = db.prepare('SELECT * FROM migration_history WHERE version=1').get()
    const users = db.prepare('SELECT count(*) n FROM users').get().n
    if (
      !entry ||
      Boolean(entry.setup_completed) !== Boolean(users) ||
      (users && !db.prepare("SELECT 1 FROM user_roles WHERE role='owner'").get())
    )
      throw new Error('Invalid setup state')
    return {
      version: 1,
      users,
      connections: db.prepare('SELECT count(*) n FROM connections').get().n,
      events: db.prepare('SELECT count(*) n FROM audit_events').get().n,
    }
  } finally {
    db.close()
    reference.close()
  }
}

async function snapshot(path, destination) {
  if (!lstatSync(path).isFile()) throw new Error('Expected a regular source file')
  const source = new DatabaseSync(path, flags)
  try {
    source.exec('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON')
    await backup(source, destination)
    chmodSync(destination, 0o600)
  } finally {
    source.close()
  }
}

async function build(folder, sourcePath) {
  const previous = join(folder, 'previous.sqlite')
  const staged = join(folder, 'pending.sqlite')
  const output = join(folder, 'control.sqlite')
  if (sourcePath) await snapshot(sourcePath, previous)
  const source = sourcePath ? new DatabaseSync(previous, flags) : null
  try {
    const revision = source ? await inspectSource(source) : 'fresh'
    const db = privateDatabase(staged)
    try {
      db.exec('BEGIN IMMEDIATE')
      db.exec(schema)
      if (source) copyRecords(source, db)
      db.prepare(
        'INSERT INTO migration_history(version,source_revision,setup_completed) VALUES(1,?,?)',
      ).run(revision, source ? 1 : 0)
      integrity(db)
      db.exec('COMMIT')
    } finally {
      db.close()
    }
  } finally {
    source?.close()
  }
  const report = verifyStore(staged)
  linkSync(staged, output)
  unlinkSync(staged)
  return report
}

export async function migrate({ source, output, fresh = false }) {
  if (!/^[0-9a-f]{64}$/iu.test(process.env.CONNECTION_ENCRYPTION_KEY ?? ''))
    throw new Error('Missing key')
  if (Boolean(source) === fresh || (!output && fresh))
    throw new Error('Specify migration or fresh installation')
  const folder = output ? resolve(output) : mkdtempSync(join(tmpdir(), 'dbmason-preflight-'))
  if (output) mkdirSync(folder, { mode: 0o700 })
  try {
    return await build(folder, source)
  } finally {
    if (!output) rmSync(folder, { recursive: true, force: true })
  }
}
