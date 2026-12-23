import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { backup, DatabaseSync } from 'node:sqlite'

export async function preflight(binary, env, db, redacted) {
  const saved = db.prepare('SELECT envelope FROM credential_envelopes').get()
  if (!saved && !db.prepare('SELECT 1 FROM users WHERE two_factor_enabled=1').get()) return
  const reject = (settings) => {
    const failed = spawnSync(binary, [], { env: settings, timeout: 3000, encoding: 'utf8' })
    assert.equal(failed.status, 1)
    const output = failed.stdout + failed.stderr
    redacted(output)
    assert.ok(output.includes('Invalid control store or account configuration'))
    assert.ok(!output.includes(settings.CONNECTION_ENCRYPTION_KEY))
    if (saved) assert.ok(!output.includes(saved.envelope))
  }
  reject({ ...env, CONNECTION_ENCRYPTION_KEY: randomBytes(32).toString('hex') })
  if (!saved) return
  const file = env.DBMASON_CONTROL_STORE + '.invalid'
  await backup(db, file)
  const copy = new DatabaseSync(file)
  try {
    const { host } = copy.prepare('SELECT host FROM connections').get()
    const broken = { ...env, DBMASON_CONTROL_STORE: file }
    copy.exec("UPDATE connections SET host='changed.invalid'")
    reject(broken)
    copy.prepare('UPDATE connections SET host=?').run(host)
    copy.exec('DELETE FROM credential_envelopes')
    reject(broken)
  } finally {
    copy.close()
  }
}
