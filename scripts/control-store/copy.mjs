import { decryptConnectionSecret } from '../../src/modules/database-manager/infrastructure/security/credentialVault.ts'
import { decryptTotpSecret } from '../../src/auth/two-factor/vault.ts'

const counts = [
  ['users', 'users'],
  ['users_roles', 'user_roles'],
  ['database_connections', 'connections'],
  ['database_connections', 'credential_envelopes'],
  ['access_profiles', 'access_profiles'],
  ['audit_events', 'audit_events'],
]

function insert(db, table) {
  const columns = db
    .prepare('PRAGMA table_info(' + table + ')')
    .all()
    .map(({ name }) => name)
  const statement = db.prepare(
    'INSERT INTO ' + table + ' VALUES (' + columns.map(() => '?').join(',') + ')',
  )
  return (row) =>
    statement.run(
      ...columns.map((key) => {
        if (!Object.hasOwn(row, key)) throw new Error('Missing required field')
        return row[key]
      }),
    )
}

function copyUsers(source, target) {
  const save = insert(target, 'users')
  for (const row of source.prepare('SELECT * FROM users ORDER BY id').iterate()) {
    const { enabled, recovery } = verifyFactor(row)
    save({
      ...row,
      password_format: 'payload',
      suspended_at: null,
      login_attempts: row.login_attempts ?? 0,
      two_factor_enabled: enabled,
      two_factor_secret: row.two_factor_secret ?? null,
      two_factor_recovery_code_hashes: recovery,
      two_factor_last_counter: row.two_factor_last_counter ?? null,
      two_factor_failed_attempts: row.two_factor_failed_attempts ?? 0,
      two_factor_locked_until: row.two_factor_locked_until ?? null,
    })
  }
  const role = insert(target, 'user_roles')
  for (const row of source.prepare('SELECT * FROM users_roles').iterate()) {
    role({ id: row.id, position: row.order, user_id: row.parent_id, role: row.value })
  }
  if (
    !target.prepare("SELECT 1 FROM user_roles WHERE role='owner'").get() ||
    target.prepare('SELECT 1 FROM users WHERE id NOT IN (SELECT user_id FROM user_roles)').get()
  )
    throw new Error('Missing owner or roles')
}

function copyConnections(source, target) {
  const save = insert(target, 'connections')
  const seal = insert(target, 'credential_envelopes')
  for (const row of source.prepare('SELECT * FROM database_connections ORDER BY id').iterate()) {
    verifyCredential(row)
    save({ external_host: null, external_port: null, external_ssl_mode: null, ...row })
    seal({ public_id: row.public_id, envelope: row.encrypted_secret })
  }
}

export function copyRecords(source, target) {
  copyUsers(source, target)
  copyConnections(source, target)
  for (const table of ['access_profiles', 'audit_events']) {
    const save = insert(target, table)
    for (const row of source.prepare('SELECT * FROM ' + table + ' ORDER BY id').iterate()) save(row)
  }
  for (const [before, after] of counts) {
    if (
      source.prepare('SELECT count(*) n FROM ' + before).get().n !==
      target.prepare('SELECT count(*) n FROM ' + after).get().n
    )
      throw new Error('Count mismatch')
  }
}

function verifyFactor(row) {
  const enabled = row.two_factor_enabled ?? 0
  const recovery = row.two_factor_recovery_code_hashes ?? '[]'
  const hashes = JSON.parse(recovery)
  if (
    !Array.isArray(hashes) ||
    hashes.some((value) => typeof value !== 'string' || !/^[a-zA-Z0-9_-]{43}$/u.test(value))
  )
    throw new Error('Invalid recovery data')
  if (row.two_factor_secret) {
    if (!enabled || !decryptTotpSecret('user:' + row.id, row.two_factor_secret))
      throw new Error('Invalid second factor')
  } else if (enabled || hashes.length) throw new Error('Missing second factor')
  return { enabled, recovery }
}

function verifyCredential(row) {
  const secret = decryptConnectionSecret(row.public_id, row.encrypted_secret)
  if (
    secret.host !== row.host ||
    secret.port !== row.port ||
    secret.database !== row.maintenance_database ||
    secret.username !== row.username ||
    secret.sslMode !== row.ssl_mode
  )
    throw new Error('Mismatched endpoint')
}

export function verifyRecords(db) {
  for (const row of db.prepare('SELECT * FROM users').iterate()) verifyFactor(row)
  if (db.prepare('SELECT 1 FROM users WHERE id NOT IN (SELECT user_id FROM user_roles)').get())
    throw new Error('Missing role')
  for (const row of db
    .prepare(
      'SELECT connections.*, envelope AS encrypted_secret FROM connections LEFT JOIN credential_envelopes USING(public_id)',
    )
    .iterate())
    verifyCredential(row)
}
