import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { encryptTotpSecret, hashRecoveryCode } from '../../src/auth/two-factor/vault.ts'
import { encryptConnectionSecret } from '../../src/modules/database-manager/infrastructure/security/credentialVault.ts'
import { random } from '../../scripts/native/sandbox.mjs'
import { secret } from './login.mjs'

function open(file, readOnly, work) {
  const db = new DatabaseSync(file, { readOnly })
  try {
    db.exec('PRAGMA trusted_schema=OFF; PRAGMA foreign_keys=ON')
    return work(db)
  } finally {
    db.close()
  }
}

export function seed(file, enrolled, fixtures) {
  open(file, false, (db) => {
    const { id } = db.prepare('SELECT id FROM users').get()
    db.exec('BEGIN IMMEDIATE')
    if (enrolled) {
      db.prepare(
        `UPDATE users SET two_factor_enabled=1,two_factor_secret=?,
         two_factor_recovery_code_hashes=? WHERE id=?`,
      ).run(
        encryptTotpSecret('user:' + id, secret),
        JSON.stringify([hashRecoveryCode(random().slice(0, 20))]),
        id,
      )
    }
    const extra = db
      .prepare(
        `INSERT INTO users(name,email,hash,salt)
      SELECT 'Review','review@fixture.test',hash,salt FROM users WHERE id=?`,
      )
      .run(id)
    db.prepare(`INSERT INTO users_roles ("order",parent_id,value) VALUES(1,?,'viewer')`).run(
      extra.lastInsertRowid,
    )
    for (const { engine, user, password, target } of fixtures) {
      const publicId = random().slice(0, 24)
      const envelope = encryptConnectionSecret(publicId, { ...target, username: user, password })
      const saved = db
        .prepare(
          `INSERT INTO database_connections
        (public_id,name,engine,host,port,username,maintenance_database,ssl_mode,encrypted_secret,created_by_id)
        VALUES(?,?,?,?,?,?,?,?,?,?)`,
        )
        .run(
          publicId,
          engine,
          engine,
          target.host,
          target.port,
          user,
          target.database,
          target.sslMode,
          envelope,
          id,
        )
      for (const outcome of ['requested', 'succeeded']) {
        db.prepare(
          `INSERT INTO audit_events(request_id,action,outcome,target,actor_id,connection_id)
        VALUES(?,'read',?,'catalog',?,?)`,
        ).run(engine, outcome, id, saved.lastInsertRowid)
      }
    }
    if (enrolled)
      db.exec(
        "UPDATE database_connections SET external_host='external.invalid',external_port=6543,external_ssl_mode='verify-full' WHERE engine='postgresql'",
      )
    db.exec('COMMIT')
  })
}

export function unknown(file) {
  open(file, false, (db) =>
    db.exec("INSERT INTO payload_migrations(name,batch) VALUES('unrecognized',99)"),
  )
}

export function state(file, enrolled, native = false) {
  return open(file, true, (db) => {
    const rows = (q) => db.prepare(q).all()
    assert.equal(rows('PRAGMA integrity_check')[0].integrity_check, 'ok')
    assert.equal(rows('PRAGMA foreign_key_check').length, 0)
    assert.equal(rows('PRAGMA user_version')[0].user_version, native ? 3 : 0)
    if (native) {
      assert.equal(rows('SELECT count(*) n FROM query_items')[0].n, 0)
      assert.equal(rows('SELECT count(*) n FROM query_preferences')[0].n, 0)
      assert.equal(rows('SELECT count(*) n FROM workspace_locations')[0].n, 0)
      assert.equal(rows('SELECT count(*) n FROM workspace_location_preferences')[0].n, 0)
    }
    const migrations = native
      ? rows('SELECT version,source_revision,setup_completed FROM migration_history')
      : rows('SELECT id,name,batch FROM payload_migrations ORDER BY id')
    const roles = rows(
      native
        ? 'SELECT user_id,role FROM user_roles ORDER BY user_id,position'
        : 'SELECT parent_id AS user_id,value AS role FROM users_roles ORDER BY parent_id,"order"',
    )
    const users = rows('SELECT id,name,email FROM users ORDER BY id')
    const fields =
      'id,public_id,engine,host,port,username,ssl_mode,maintenance_database,created_by_id'
    const external = 'external_host,external_port,external_ssl_mode'
    const absent = 'NULL AS external_host,NULL AS external_port,NULL AS external_ssl_mode'
    const connections = rows(
      native
        ? `SELECT ${fields},${external},envelope FROM connections JOIN credential_envelopes USING(public_id) ORDER BY id`
        : `SELECT ${fields},${enrolled ? external : absent},encrypted_secret AS envelope FROM database_connections ORDER BY id`,
    )
    const factor = rows(
      enrolled || native
        ? 'SELECT id,two_factor_enabled AS enabled,two_factor_secret AS secret,two_factor_recovery_code_hashes AS codes FROM users ORDER BY id'
        : "SELECT id,0 AS enabled,NULL AS secret,'[]' AS codes FROM users ORDER BY id",
    )
    for (const user of factor) {
      user.enabled ??= 0
      user.codes ??= '[]'
    }
    const events = rows('SELECT * FROM audit_events ORDER BY id')
    assert.equal(users.length, 2)
    assert.deepEqual(roles.map((row) => row.role).sort(), ['owner', 'viewer'])
    assert.equal(connections.length, 2)
    assert.equal(factor[0].enabled, Number(enrolled))
    assert.ok(events.length >= 4)
    return { migrations, roles, users, connections, factor, events }
  })
}

export function compare(before, after, native = false, loggedIn = false) {
  const { migrations, events, ...records } = before
  const { migrations: history, events: audit, ...actual } = after
  for (const key of Object.keys(records)) assert.deepEqual(actual[key], records[key], key)
  if (native) {
    assert.equal(history.length, 1)
    assert.equal(history[0].version, 1)
    assert.equal(history[0].source_revision, migrations.at(-1).name)
    assert.equal(history[0].setup_completed, 1)
  } else assert.deepEqual(history, migrations)
  if (!loggedIn) assert.equal(audit.length, events.length)
  assert.deepEqual(audit.slice(0, events.length), events)
}
