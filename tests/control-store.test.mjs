import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { existsSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'

import { installLegacy } from '../scripts/control-store/source.mjs'
import { migrate, verifyStore } from '../scripts/control-store/migrate.mjs'
import {
  decryptConnectionSecret,
  encryptConnectionSecret,
} from '../src/modules/database-manager/infrastructure/security/credentialVault.ts'
import {
  encryptTotpSecret,
  decryptTotpSecret,
  hashRecoveryCode,
} from '../src/auth/two-factor/vault.ts'

const random = () => randomBytes(32).toString('hex')
Object.assign(process.env, {
  PAYLOAD_SECRET: random(),
  CONNECTION_ENCRYPTION_KEY: random(),
  DATABASE_URL: 'file::memory:',
})
const cli = ['--import', 'tsx', 'scripts/control-store.mjs']
const config = {
  database: 'app',
  username: 'viewer',
  password: random(),
  host: 'offline.invalid',
  port: 5432,
  sslMode: 'verify-full',
}
const factor = random()
const recovery = hashRecoveryCode('12345123451234512345')

function temporary(t) {
  const folder = mkdtempSync(join(tmpdir(), 'dbmason-store-'))
  t.after(() => rmSync(folder, { recursive: true, force: true }))
  return folder
}

async function fixture(t, count) {
  const folder = temporary(t)
  const source = join(folder, 'original.sqlite')
  const db = new DatabaseSync(source)
  t.after(() => db.close())
  db.exec('PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0')
  await installLegacy(db, count)
  db.exec(`INSERT INTO users (id,name,email,salt,hash) VALUES
    (9,'One','one@fixture.test','salt','hash'),(11,'Two','two@fixture.test','salt','hash');
    INSERT INTO users_roles ("order",parent_id,value) VALUES (1,9,'owner'),(1,11,'viewer');
    INSERT INTO users_sessions (_order,_parent_id,id,expires_at) VALUES (1,9,'expired','2030-01-01');
    INSERT INTO access_profiles (id,name,code,level,description) VALUES (21,'read','read','read','test');`)
  db.prepare(
    `INSERT INTO database_connections
    (id,public_id,name,host,username,maintenance_database,encrypted_secret,created_by_id)
    VALUES (15,'stable','Fixture','offline.invalid','viewer','app',?,9)`,
  ).run(encryptConnectionSecret('stable', config))
  if (count >= 2)
    db.prepare(
      'UPDATE users SET two_factor_enabled=1,two_factor_secret=?,two_factor_recovery_code_hashes=? WHERE id=9',
    ).run(encryptTotpSecret('user:9', factor), JSON.stringify([recovery]))
  if (count >= 3)
    db.exec(
      "UPDATE database_connections SET external_host='outside.invalid',external_port=6543,external_ssl_mode='require'",
    )
  db.exec(`PRAGMA wal_checkpoint(TRUNCATE);
    INSERT INTO audit_events(id,request_id,action,outcome,target,actor_id,connection_id) VALUES
    (10,'paired','read','requested','catalog',9,15),(12,'paired','read','succeeded','catalog',9,15);`)
  assert.ok(statSync(source + '-wal').size > 0)
  return { db, source, folder, output: join(folder, 'candidate') }
}

test('only explicit fresh mode can produce an empty first-owner state', async (t) => {
  const folder = temporary(t)
  const output = join(folder, 'fresh')
  await assert.rejects(migrate({ output }))
  await migrate({ fresh: true, output })
  const file = join(output, 'control.sqlite')
  assert.equal(verifyStore(file).users, 0)
  assert.equal(verifyStore(file).version, 1)
  await assert.rejects(migrate({ fresh: true, output }))
  assert.equal(verifyStore(file).users, 0)
})

for (const count of [1, 2, 3, 4])
  test(
    'upgrade through migration ' + count + ' includes WAL and preserves stable IDs',
    async (t) => {
      const { db, source, output, folder } = await fixture(t, count)
      const expected = { version: 1, users: 2, connections: 1, events: 2 }
      assert.deepEqual(await migrate({ source }), expected)
      assert.deepEqual(await migrate({ source, output }), expected)
      const file = join(output, 'control.sqlite')
      assert.deepEqual(verifyStore(file), expected)
      if (process.platform !== 'win32') assert.equal(statSync(file).mode & 0o777, 0o600)
      const store = new DatabaseSync(file, { readOnly: true })
      try {
        assert.deepEqual(
          store
            .prepare('SELECT user_id,role FROM user_roles ORDER BY user_id')
            .all()
            .map((r) => [r.user_id, r.role]),
          [
            [9, 'owner'],
            [11, 'viewer'],
          ],
        )
        assert.equal(store.prepare('SELECT count(*) n FROM sessions').get().n, 0)
        assert.equal(store.prepare('SELECT id FROM access_profiles').get().id, 21)
        const row = store
          .prepare('SELECT * FROM connections JOIN credential_envelopes USING(public_id)')
          .get()
        assert.equal(row.id, 15)
        assert.equal(row.public_id, 'stable')
        assert.equal(row.external_port, count >= 3 ? 6543 : null)
        assert.equal(row.external_host, count >= 3 ? 'outside.invalid' : null)
        assert.equal(row.external_ssl_mode, count >= 3 ? 'require' : null)
        assert.ok(decryptConnectionSecret(row.public_id, row.envelope).password === config.password)
        const owner = store.prepare('SELECT * FROM users WHERE id=9').get()
        if (count >= 2) {
          assert.ok(decryptTotpSecret('user:9', owner.two_factor_secret) === factor)
          assert.ok(JSON.parse(owner.two_factor_recovery_code_hashes)[0] === recovery)
        }
        assert.deepEqual(
          store.prepare('SELECT * FROM audit_events ORDER BY id').all(),
          db.prepare('SELECT * FROM audit_events ORDER BY id').all(),
        )
      } finally {
        store.close()
      }
      const restored = new DatabaseSync(join(output, 'previous.sqlite'), { readOnly: true })
      try {
        assert.equal(restored.prepare('SELECT count(*) n FROM audit_events').get().n, 2)
        assert.equal(restored.prepare('SELECT count(*) n FROM users_sessions').get().n, 1)
      } finally {
        restored.close()
      }
      assert.equal(db.prepare('SELECT count(*) n FROM users_sessions').get().n, 1)
      await assert.rejects(migrate({ source, output }))
      assert.deepEqual(await migrate({ source, output: join(folder, 'repeat') }), expected)
      await assert.rejects(migrate({ source: file, output: join(folder, 'already-upgraded') }))
    },
  )

test('reject invalid records, missing owner, schema drift and unknown versions', async (t) => {
  const { db, source, folder } = await fixture(t, 4)
  for (const [i, statement] of [
    "UPDATE database_connections SET encrypted_secret='v1.broken'",
    "UPDATE database_connections SET host='wrong.invalid'",
    "UPDATE users SET two_factor_secret='broken' WHERE id=9",
    "DELETE FROM users_roles WHERE value='owner'",
    'ALTER TABLE users ADD unknown_field TEXT',
    "INSERT INTO payload_migrations(name,batch) VALUES ('future',10)",
    'PRAGMA user_version=42',
  ].entries()) {
    const output = join(folder, 'invalid' + i)
    const snapshot = join(folder, 'bad' + i)
    db.prepare('VACUUM INTO ?').run(snapshot)
    const corrupt = new DatabaseSync(snapshot)
    corrupt.exec(statement)
    corrupt.close()
    await assert.rejects(migrate({ source: snapshot, output }))
    assert.equal(existsSync(join(output, 'control.sqlite')), false)
  }
  assert.equal((await migrate({ source })).users, 2)
})

test('wrong and missing keys fail without printing a credential', async (t) => {
  const { source, folder } = await fixture(t, 4)
  for (const [i, key] of ['', random()].entries()) {
    const output = join(folder, 'badkey' + i)
    const result = spawnSync(process.execPath, [...cli, '--source', source, '--output', output], {
      encoding: 'utf8',
      env: { ...process.env, CONNECTION_ENCRYPTION_KEY: key },
    })
    assert.equal(result.status, 1)
    assert.ok(result.stderr.includes('Control store check failed'))
    assert.ok(!result.stderr.includes(config.password) && !result.stderr.includes(factor))
    assert.equal(existsSync(join(output, 'control.sqlite')), false)
  }
})

test(
  'interrupted copy cannot publish a partial database',
  { skip: process.platform === 'win32' },
  async (t) => {
    const { source, db, folder, output } = await fixture(t, 1)
    db.exec(`WITH RECURSIVE numbers(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM numbers WHERE i<30000)
    INSERT INTO audit_events(request_id,action,outcome,target,actor_id)
    SELECT 'read-'||i,'read','succeeded','catalog',9 FROM numbers`)
    const child = spawn(process.execPath, [...cli, '--source', source, '--output', output], {
      stdio: 'ignore',
    })
    const closed = once(child, 'close')
    for (
      let i = 0;
      i < 2000 && child.exitCode === null && !existsSync(join(output, 'pending.sqlite'));
      i++
    )
      await wait(10)
    child.kill('SIGKILL')
    const [, signal] = await closed
    assert.equal(signal, 'SIGKILL')
    assert.equal(existsSync(join(output, 'control.sqlite')), false)
    assert.equal((await migrate({ source, output: join(folder, 'retry') })).events, 30002)
  },
)

test('reopening rejects a lost envelope and a changed schema', async (t) => {
  const { source, output } = await fixture(t, 4)
  await migrate({ source, output })
  const file = join(output, 'control.sqlite')
  const db = new DatabaseSync(file)
  try {
    db.exec('DELETE FROM credential_envelopes')
    assert.throws(() => verifyStore(file))
    db.exec('PRAGMA user_version=9')
    assert.throws(() => verifyStore(file), /layout/)
  } finally {
    db.close()
  }
})
