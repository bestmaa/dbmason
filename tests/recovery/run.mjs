import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  constants,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { migrate } from '../../scripts/control-store/migrate.mjs'
import { begin, finish, image } from '../../scripts/native/sandbox.mjs'
import { provision } from '../../scripts/native/database.mjs'
import { baseline } from '../release/matrix.mjs'
import { boot, origin, resolve } from './runtime.mjs'
import { bootstrap, candidateLogin, legacyLogin } from './login.mjs'
import { compare, state, seed, unknown } from './records.mjs'

const checksum = (file) => createHash('sha256').update(readFileSync(file)).digest('hex')
const copy = (from, to) => copyFileSync(from, to, constants.COPYFILE_EXCL)
const release =
  'ghcr.io/bestmaa/dbmason@sha256:5721f21d9460f8691161d43316f3b3a6273b00780870242497aa98e97af729e3'

async function rehearse(root, name, legacy, fixtures, unchanged) {
  const enrolled = name === 'ce664e6'
  const initial = join(root, 'initial')
  const source = join(initial, 'control.db')
  const output = join(root, 'native')
  const volume = join(root, 'active')
  const candidate = join(volume, 'control.sqlite')
  const previous = join(output, 'previous.sqlite')
  mkdirSync(initial)
  await boot(initial, legacy, () => bootstrap(enrolled))
  seed(source, enrolled, fixtures)
  const before = state(source, enrolled)
  assert.equal(before.migrations.length, baseline(name))
  const original = checksum(source)
  unchanged()
  const report = await migrate({ source, output })
  assert.equal(report.version, 3)
  assert.equal(report.connections, 2)
  assert.equal(report.users, 2)
  assert.equal(report.events, before.events.length)
  mkdirSync(volume)
  copy(join(output, 'control.sqlite'), candidate)
  const saved = checksum(previous)
  compare(before, state(previous, enrolled))
  compare(before, state(candidate, enrolled, true), true)
  await assert.rejects(migrate({ source, output }), { code: 'EEXIST' })
  const corrupt = join(root, 'unknown.db')
  copy(previous, corrupt)
  unknown(corrupt)
  const rejected = join(root, 'rejected')
  await assert.rejects(migrate({ source: corrupt, output: rejected }), /Unknown migration history/)
  assert.ok(!existsSync(join(rejected, 'control.sqlite')))
  unchanged()

  async function restore(stage, started) {
    const destination = join(root, stage)
    const file = join(destination, 'control.db')
    mkdirSync(destination)
    assert.equal(checksum(previous), saved)
    copy(previous, file)
    assert.equal(checksum(file), saved)
    compare(before, state(file, enrolled))
    let elapsed
    await boot(destination, legacy, async () => {
      await legacyLogin(enrolled)
      compare(before, state(file, enrolled), false, true)
      unchanged()
      elapsed = Math.ceil(performance.now() - started)
    })
    compare(before, state(file, enrolled), false, true)
    assert.equal(checksum(previous), saved)
    assert.equal(checksum(source), original)
    console.log('Recovered', name, stage, elapsed, 'ms')
  }

  await boot(volume, image, null, true)
  await restore('before-cutover', performance.now())
  // Check the verified copy privately before exposing the rehearsal port.
  await boot(volume, image, null)
  compare(before, state(candidate, enrolled, true), true)
  unchanged()
  const ids = before.connections.map((row) => row.public_id).sort()
  let failedAt
  await boot(volume, image, async () => {
    await candidateLogin(enrolled, ids)
    compare(before, state(candidate, enrolled, true), true, true)
    unchanged()
    // Inject a service outage after a successful cutover on the same port.
    failedAt = performance.now()
  })
  await assert.rejects(fetch(origin + '/api/health', { signal: AbortSignal.timeout(3000) }))
  await restore('after-cutover', failedAt)
  compare(before, state(candidate, enrolled, true), true, true)
  unchanged()
}

async function run() {
  assert.ok(process.getuid() > 0)
  begin()
  const old = process.argv[3]
  assert.match(old, /^sha256:[a-f0-9]{64}$/)
  assert.equal(resolve(old), old)
  assert.equal(resolve(image), image)
  const fixtures = [await provision('postgres'), await provision('mysql')]
  const snapshot = fixtures.map((db) => db.grants())
  assert.ok(snapshot.every(Boolean))
  const unchanged = () => {
    for (const [index, db] of fixtures.entries()) {
      db.verify()
      assert.ok(snapshot[index] === db.grants(), 'Unexpected remote grant change')
    }
  }
  for (const [name, ref] of [
    ['v0.2.1', resolve(release)],
    ['ce664e6', old],
  ]) {
    const root = mkdtempSync(join(tmpdir(), 'dbmason-recovery-'))
    try {
      await rehearse(root, name, ref, fixtures, unchanged)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  }
}

try {
  await run()
} catch (error) {
  console.error(
    'Recovery failed',
    ['roles', 'users', 'connections', 'factor'].includes(error.message) ? error.message : '',
    error.stack?.match(/(?:native|recovery|control-store)\/[a-z]+\.mjs:\d+/gu),
  )
  process.exitCode = 1
} finally {
  finish()
}
