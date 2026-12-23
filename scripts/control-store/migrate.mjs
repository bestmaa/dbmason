import { backup, DatabaseSync } from 'node:sqlite'
import { chmodSync, linkSync, lstatSync, mkdirSync, mkdtempSync, unlinkSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { copyRecords } from './copy.mjs'
import { inspectSource, integrity } from './source.mjs'
import { schemaV1, schemaV2, schemaV3, verifyNative } from './native.mjs'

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
  try {
    return verifyNative(db, db.prepare('PRAGMA user_version').get().user_version)
  } finally {
    db.close()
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
    const version = source?.prepare('PRAGMA user_version').get().user_version ?? 0
    const native = version === 1 || version === 2
    if (native) {
      verifyNative(source, version)
      await backup(source, staged)
      chmodSync(staged, 0o600)
    }
    const revision = !native && source ? await inspectSource(source) : 'fresh'
    const db = privateDatabase(staged)
    try {
      db.exec('BEGIN IMMEDIATE')
      if (native) {
        db.exec('DELETE FROM sessions')
      } else {
        db.exec(schemaV1)
        if (source) copyRecords(source, db)
        db.prepare(
          'INSERT INTO migration_history(version,source_revision,setup_completed) VALUES(1,?,?)',
        ).run(revision, source ? 1 : 0)
      }
      if (version < 2) db.exec(schemaV2)
      db.exec(schemaV3)
      integrity(db)
      db.exec('COMMIT')
    } finally {
      db.close()
    }
  } finally {
    source?.close()
  }
  const report = verifyStore(staged)
  if (report.version !== 3) throw new Error('Unexpected store layout')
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
