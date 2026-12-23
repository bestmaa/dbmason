import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { createCipheriv, hkdfSync, randomBytes } from 'node:crypto'
import { once } from 'node:events'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { backup, DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { isDeepStrictEqual } from 'node:util'

import { installLegacy } from '../scripts/control-store/source.mjs'
import { migrate, verifyStore } from '../scripts/control-store/migrate.mjs'
import { copyRecords } from '../scripts/control-store/copy.mjs'
import { schemaV1 } from '../scripts/control-store/native.mjs'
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
  assert.equal(verifyStore(file).version, 2)
  await assert.rejects(migrate({ fresh: true, output }))
  assert.equal(verifyStore(file).users, 0)
})

for (const count of [1, 2, 3, 4])
  test(
    'upgrade through migration ' + count + ' includes WAL and preserves stable IDs',
    async (t) => {
      const { db, source, output, folder } = await fixture(t, count)
      const expected = { version: 2, users: 2, connections: 1, events: 2 }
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
        assert.equal(store.prepare('SELECT count(*) n FROM query_items').get().n, 0)
        assert.equal(store.prepare('SELECT count(*) n FROM query_preferences').get().n, 0)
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

async function nativeFixture(t, schema = schemaV1) {
  const { db: legacy, folder } = await fixture(t, 4)
  const source = join(folder, 'native-v1.sqlite')
  const db = new DatabaseSync(source)
  try {
    db.exec('PRAGMA foreign_keys=ON; BEGIN IMMEDIATE')
    db.exec(schema)
    copyRecords(legacy, db)
    db.prepare(
      'INSERT INTO migration_history(version,source_revision,setup_completed) VALUES(1,?,1)',
    ).run('20261222_201624_add_password_request_timestamp')
    db.prepare(
      'INSERT INTO sessions(token_digest,user_id,created_at,expires_at) VALUES(?,9,10,20)',
    ).run(randomBytes(32))
    db.exec('COMMIT')
  } finally {
    db.close()
  }
  return { source, folder }
}

test('native v1 upgrade keeps every durable row and leaves a v1 rollback snapshot', async (t) => {
  const { source, folder } = await nativeFixture(t)
  const output = join(folder, 'native-upgrade')
  const bytes = readFileSync(source)
  const expected = { version: 1, users: 2, connections: 1, events: 2 }
  assert.deepEqual(verifyStore(source), expected)
  assert.deepEqual(await migrate({ source, output }), { ...expected, version: 2 })
  assert.ok(readFileSync(source).equals(bytes))
  const previous = join(output, 'previous.sqlite')
  const file = join(output, 'control.sqlite')
  assert.deepEqual(verifyStore(previous), expected)
  const original = new DatabaseSync(source, { readOnly: true })
  const rollback = new DatabaseSync(previous, { readOnly: true })
  const store = new DatabaseSync(file, { readOnly: true })
  try {
    for (const table of [
      'migration_history',
      'users',
      'user_roles',
      'connections',
      'credential_envelopes',
      'access_profiles',
      'audit_events',
    ]) {
      const statement = `SELECT * FROM ${table} ORDER BY rowid`
      assert.ok(
        isDeepStrictEqual(store.prepare(statement).all(), original.prepare(statement).all()),
        'Durable record changed: ' + table,
      )
      assert.ok(
        isDeepStrictEqual(rollback.prepare(statement).all(), original.prepare(statement).all()),
        'Rollback record changed: ' + table,
      )
    }
    assert.equal(original.prepare('SELECT count(*) n FROM sessions').get().n, 1)
    assert.equal(rollback.prepare('SELECT count(*) n FROM sessions').get().n, 1)
    assert.equal(store.prepare('SELECT count(*) n FROM sessions').get().n, 0)
    assert.equal(store.prepare('SELECT count(*) n FROM query_items').get().n, 0)
    assert.equal(store.prepare('SELECT count(*) n FROM query_preferences').get().n, 0)
  } finally {
    original.close()
    rollback.close()
    store.close()
  }
  await assert.rejects(
    migrate({ source: file, output: join(folder, 'already-v2') }),
    /Unknown source version/,
  )
  const partial = join(folder, 'partial')
  mkdirSync(partial)
  writeFileSync(join(partial, 'pending.sqlite'), 'incomplete')
  await assert.rejects(migrate({ source, output: partial }), { code: 'EEXIST' })
  assert.equal(existsSync(join(partial, 'control.sqlite')), false)
  assert.ok(readFileSync(source).equals(bytes))
})

test('native v1 upgrade accepts Windows and Linux schema line endings', async (t) => {
  const canonical = schemaV1.replaceAll('\r\n', '\n')
  for (const ending of ['\r\n', '\n']) {
    const { source, folder } = await nativeFixture(t, canonical.replaceAll('\n', ending))
    const original = readFileSync(source)
    const snapshot = join(folder, 'expected-rollback.sqlite')
    const db = new DatabaseSync(source, { readOnly: true })
    try {
      const { sql } = db.prepare("SELECT sql FROM sqlite_schema WHERE name='users'").get()
      assert.equal(sql.includes('\r\n'), ending === '\r\n')
      await backup(db, snapshot)
    } finally {
      db.close()
    }
    const rollback = readFileSync(snapshot)
    assert.equal(verifyStore(source).version, 1)
    const output = join(folder, 'candidate')
    assert.equal((await migrate({ source, output })).version, 2)
    assert.equal(verifyStore(join(output, 'control.sqlite')).version, 2)
    assert.equal(verifyStore(join(output, 'previous.sqlite')).version, 1)
    assert.ok(readFileSync(join(output, 'previous.sqlite')).equals(rollback))
    assert.ok(readFileSync(source).equals(original))
  }
})

test('native v1 migration refuses invalid layout, provenance, credentials and owner state', async (t) => {
  const { source, folder } = await nativeFixture(t)
  const bytes = readFileSync(source)
  for (const [index, statement] of [
    'ALTER TABLE users ADD COLUMN unknown_field TEXT',
    "UPDATE migration_history SET source_revision='unknown'",
    "UPDATE credential_envelopes SET envelope='v1.broken'",
    "DELETE FROM user_roles WHERE role='owner'",
  ].entries()) {
    const invalid = join(folder, 'invalid-native-' + index + '.sqlite')
    writeFileSync(invalid, bytes)
    const db = new DatabaseSync(invalid)
    db.exec(statement)
    db.close()
    const output = join(folder, 'invalid-native-' + index)
    await assert.rejects(migrate({ source: invalid, output }))
    assert.equal(existsSync(join(output, 'control.sqlite')), false)
  }
  assert.ok(readFileSync(source).equals(bytes))
})

test('native v1 fresh setup provenance stays empty after upgrading', async (t) => {
  const folder = temporary(t)
  const source = join(folder, 'fresh-v1.sqlite')
  const db = new DatabaseSync(source)
  db.exec(schemaV1)
  db.exec(
    "INSERT INTO migration_history(version,source_revision,setup_completed) VALUES(1,'fresh',0)",
  )
  db.close()
  const bytes = readFileSync(source)
  const output = join(folder, 'candidate')
  assert.deepEqual(await migrate({ source, output }), {
    version: 2,
    users: 0,
    connections: 0,
    events: 0,
  })
  assert.ok(readFileSync(source).equals(bytes))
  const candidate = new DatabaseSync(join(output, 'control.sqlite'), { readOnly: true })
  try {
    const { source_revision, setup_completed } = candidate
      .prepare('SELECT * FROM migration_history')
      .get()
    assert.equal(source_revision, 'fresh')
    assert.equal(setup_completed, 0)
  } finally {
    candidate.close()
  }
})

function encryptedQuery(row, payload) {
  const key = hkdfSync(
    'sha256',
    Buffer.from(process.env.CONNECTION_ENCRYPTION_KEY, 'hex'),
    'dbmason:query-library:v1',
    'query-item-encryption',
    32,
  )
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  cipher.setAAD(
    Buffer.from(`dbmason:query-library:v1:${row.kind}:${row.owner_id}:${row.id}:${row.version}`),
  )
  const data = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()])
  return [
    'v1',
    iv.toString('base64url'),
    cipher.getAuthTag().toString('base64url'),
    data.toString('base64url'),
  ].join('.')
}

test('v2 verification authenticates query ciphertext and its owner binding even when expired', async (t) => {
  const folder = temporary(t)
  const output = join(folder, 'fresh')
  await migrate({ fresh: true, output })
  const file = join(output, 'control.sqlite')
  const db = new DatabaseSync(file)
  try {
    db.exec(`PRAGMA foreign_keys=ON;
      INSERT INTO users(id,name,email,password_format,hash,created_at,updated_at) VALUES
      (1,'One','one@fixture.test','argon2id','hash','now','now'),
      (2,'Two','two@fixture.test','argon2id','hash','now','now');
      INSERT INTO user_roles(id,user_id,position,role) VALUES (1,1,1,'owner'),(2,2,1,'viewer');
      UPDATE migration_history SET setup_completed=1;`)
    const row = { kind: 'history', owner_id: 1, id: randomBytes(16).toString('hex'), version: 1 }
    const payload = {
      name: 'Fixture query',
      target: {
        connection: { id: 'removed', revision: randomBytes(32).toString('hex') },
        engine: 'postgresql',
        database: 'app',
        user: 'viewer',
        host: null,
      },
      sql: 'SELECT id FROM sample',
    }
    const envelope = encryptedQuery(row, payload)
    db.prepare(
      'INSERT INTO query_items(id,owner_id,kind,version,envelope,created_at,updated_at,expires_at) VALUES(?,?,?,?,?,1,1,2)',
    ).run(row.id, row.owner_id, row.kind, row.version, envelope)
    assert.equal(verifyStore(file).version, 2)
    db.exec('UPDATE query_items SET owner_id=2')
    assert.throws(() => verifyStore(file), /Invalid private query envelope/)
    db.exec('UPDATE query_items SET owner_id=1,version=2')
    assert.throws(() => verifyStore(file), /Invalid private query envelope/)
    db.exec('UPDATE query_items SET version=1')
    const key = process.env.CONNECTION_ENCRYPTION_KEY
    try {
      process.env.CONNECTION_ENCRYPTION_KEY = random()
      assert.throws(() => verifyStore(file), /Invalid private query envelope/)
    } finally {
      process.env.CONNECTION_ENCRYPTION_KEY = key
    }
    assert.equal(verifyStore(file).version, 2)
    db.prepare('UPDATE query_items SET envelope=?').run(
      encryptedQuery(row, { ...payload, password: 'fixture' }),
    )
    assert.throws(() => verifyStore(file), /Invalid private query envelope/)
  } finally {
    db.close()
  }
})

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
