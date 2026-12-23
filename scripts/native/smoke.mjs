import assert from 'node:assert/strict'
import {
  begin,
  create,
  docker,
  finish,
  image,
  origin,
  random,
  volume,
  waitFor,
} from './sandbox.mjs'
import { visit } from './browser.mjs'
import { provision } from './database.mjs'
import { drain } from './drain.mjs'
import { importStore, upgrade } from './upgrade.mjs'

const settings = {
  DBMASON_PUBLIC_URL: origin,
  DATABASE_HOST_ALLOWLIST: 'postgres-test,mysql-test',
  DBMASON_BIND: '0.0.0.0',
  CONNECTION_ENCRYPTION_KEY: random(),
}
Object.assign(process.env, settings, { DATABASE_URL: 'file::memory:', PAYLOAD_SECRET: random() })
const password = random()
const key = random()
const fresh = { ...settings, DBMASON_SETUP_KEY: key }
const inspect = (id, field) => docker(['inspect', '--format', '{{.' + field + '}}', id])

function start(name, env, command, publish = false) {
  const ports = publish ? ['--publish', '127.0.0.1:39156:39150'] : []
  const id = create(
    [
      '--read-only',
      '--cap-drop',
      'ALL',
      '--security-opt',
      'no-new-privileges',
      '--memory',
      '192m',
      '--cpus',
      '1',
      '--pids-limit',
      '96',
      '--volume',
      name + ':/app/data',
      ...ports,
      image,
      command,
    ],
    env,
  )
  docker(['start', id])
  return id
}

function exit(name, env = {}, command = 'serve', expected = '1') {
  const id = start(name, env, command)
  assert.equal(docker(['wait', id]), expected)
  assert.equal(inspect(id, 'State.OOMKilled'), 'false')
  assert.notEqual(inspect(id, 'State.Health.Status'), 'healthy')
}

async function serve(name, env) {
  const id = start(name, env, 'serve', true)
  await waitFor(() => {
    assert.equal(inspect(id, 'State.Running'), 'true')
    return inspect(id, 'State.Health.Status') === 'healthy'
  })
  assert.equal(inspect(id, 'HostConfig.Memory'), String(192 * 1024 * 1024))
  assert.equal(inspect(id, 'Config.User'), '1001:1001')
  assert.equal((await fetch(origin + '/api/health')).status, 200)
  assert.equal(inspect(id, 'HostConfig.ReadonlyRootfs'), 'true')
  assert.equal(inspect(id, 'HostConfig.NanoCpus'), '1000000000')
  assert.equal(inspect(id, 'HostConfig.PidsLimit'), '96')
  for (const headers of [{}, { Origin: 'https://foreign.invalid' }]) {
    const result = await fetch(origin + '/api/v1/identity', { method: 'POST', headers, body: '{}' })
    assert.equal(result.status, 403)
  }
  return id
}

async function run() {
  begin()
  const first = volume('fresh')
  exit(first, fresh)
  exit(first, {}, 'init', '0')
  exit(first, {}, 'init')
  exit(first, settings)
  exit(first, { ...fresh, DATABASE_HOST_ALLOWLIST: '' })
  exit(first, { ...fresh, DBMASON_BIND: '::' })
  const { CONNECTION_ENCRYPTION_KEY: _unused, ...missing } = fresh
  exit(first, missing)
  exit(first, { ...fresh, DBMASON_PUBLIC_URL: 'http://foreign.invalid' })
  console.log('Empty volume, duplicate initialization, key and origin checks passed.')
  const initial = await serve(first, fresh)
  exit(first, fresh)
  await visit(password, [], key)
  docker(['stop', '--timeout', '20', initial])
  assert.equal(docker(['wait', initial]), '0')
  const restarted = await serve(first, settings)
  await visit(password)
  await drain(restarted, password)
  console.log('Persistent owner, single writer, navigation, restart and shutdown passed.')
  const fixtures = [await provision('postgres'), await provision('mysql')]
  const grants = fixtures.map((db) => db.grants())
  const damaged = volume('failed')
  importStore(damaged, Buffer.from('incomplete migration'))
  exit(damaged, fresh)
  const upgraded = volume('upgrade')
  const incomplete = volume('incomplete')
  await upgrade(upgraded, incomplete, password, fixtures)
  exit(incomplete, fresh)
  exit(upgraded, { ...settings, CONNECTION_ENCRYPTION_KEY: random() })
  const id = await serve(upgraded, settings)
  await visit(password, fixtures)
  await drain(id, password)
  for (const [index, db] of fixtures.entries()) {
    db.verify()
    assert.ok(grants[index] && grants[index] === db.grants(), 'Remote permissions changed')
  }
  console.log('Migrated owner, catalog permissions, read limits, drain and session cleanup passed.')
}

try {
  await run()
} catch (error) {
  const location = error.stack?.match(/(?:native|control-store)\/[a-z]+\.mjs:\d+/gu)
  console.error('Rehearsal failed', location)
  process.exitCode = 1
} finally {
  finish()
}
