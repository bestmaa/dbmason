import assert from 'node:assert/strict'
import { pbkdf2Sync } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { DatabaseSync } from 'node:sqlite'
import { migrate } from '../control-store/migrate.mjs'
import { installLegacy } from '../control-store/source.mjs'
import { encryptConnectionSecret } from '../../src/modules/database-manager/infrastructure/security/credentialVault.ts'
import { create, databaseImage, docker, random } from './sandbox.mjs'

export function importStore(name, bytes) {
  const writer = create([
    '-i',
    '--volume',
    name + ':/store',
    '--entrypoint',
    'sh',
    databaseImage('postgres'),
    '-ec',
    'umask 077; set -C; cat >/store/control.sqlite; chown 1001:1001 /store /store/control.sqlite; chmod 700 /store',
  ])
  // Only a new, labeled rehearsal volume can be passed here.
  docker(['start', '--attach', '--interactive', writer], bytes)
  assert.equal(docker(['wait', writer]), '0')
}

export async function upgrade(name, failed, password, fixtures) {
  const folder = mkdtempSync(join(tmpdir(), 'dbmason-native-'))
  const source = join(folder, 'original.sqlite')
  const output = join(folder, 'export')
  try {
    const db = new DatabaseSync(source)
    try {
      await installLegacy(db, 3)
      const salt = random()
      const hash = pbkdf2Sync(password, salt, 25000, 512, 'sha256').toString('hex')
      db.prepare(
        "INSERT INTO users (id,name,email,salt,hash) VALUES (1,'Owner','owner@fixture.test',?,?)",
      ).run(salt, hash)
      db.exec('INSERT INTO users_roles ("order",parent_id,value) VALUES (1,1,\'owner\')')
      for (const { engine, target, admin } of fixtures) {
        const sealed = encryptConnectionSecret(engine, { ...target, password: admin })
        db.prepare(
          `INSERT INTO database_connections
        (public_id,name,engine,host,port,username,maintenance_database,ssl_mode,encrypted_secret,created_by_id)
        VALUES (?,?,?,?,?,?,?,?,?,1)`,
        ).run(
          engine,
          engine + ' fixture',
          engine,
          target.host,
          target.port,
          target.username,
          target.database,
          target.sslMode,
          sealed,
        )
      }
    } finally {
      db.close()
    }
    const before = readFileSync(source)
    const report = await migrate({ source, output })
    assert.equal(report.version, 2)
    assert.equal(report.connections, 2)
    assert.ok(readFileSync(source).equals(before))
    const candidate = join(output, 'control.sqlite')
    importStore(name, readFileSync(candidate))
    const incomplete = new DatabaseSync(candidate)
    try {
      incomplete.exec('UPDATE migration_history SET setup_completed=0')
    } finally {
      incomplete.close()
    }
    importStore(failed, readFileSync(candidate))
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}
