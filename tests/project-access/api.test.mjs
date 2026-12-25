import assert from 'node:assert/strict'
import { test } from 'node:test'
import { execFile, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, writeFile, rm, stat, readFile } from 'node:fs/promises'
import { createInterface } from 'node:readline'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fixture, grant } from './fixture.mjs'

const status = { action: 'status' }
const orchard = { action: 'read', project: 'orchard' }
const harbor = { action: 'read', project: 'harbor' }

test(
  'only an explicit evaluation starts a loopback service and its temporary keys are removed',
  {
    skip: process.platform === 'win32',
    timeout: 10000,
  },
  async (t) => {
    const script = 'scripts/project-access/start.mjs'
    const denied = spawn(process.execPath, [script])
    assert.equal((await once(denied, 'exit'))[0], 1)
    const child = spawn(process.execPath, [script, '--evaluate'])
    t.after(() => {
      if (child.exitCode === null) child.kill()
    })
    const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]()
    const origin = (await lines.next()).value.split(' ').at(-1)
    assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/u)
    const directory = (await lines.next()).value.slice('Private login key files in '.length)
    const file = join(directory, 'p1')
    assert.equal((await stat(directory)).mode & 0o077, 0)
    assert.equal((await stat(file)).mode & 0o077, 0)
    const response = await fetch(origin + '/api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'login', actor: 'p1', key: await readFile(file, 'utf8') }),
    })
    assert.equal(response.status, 200)
    const ended = once(child, 'exit')
    child.kill('SIGINT')
    assert.equal((await ended)[0], 0)
    await assert.rejects(stat(directory), { code: 'ENOENT' })
  },
)

test('competing requests are invalidated and due reviews block report access', async (t) => {
  const { approve, login, advance } = await fixture(t)
  const first = await approve()
  const competing = await approve(grant('p5', { capability: 'review' }))
  const owner = await login('p1')
  await owner({ action: 'execute', id: first })
  await owner({ action: 'execute', id: competing }, 409)
  advance(60)
  const user = await login('p5')
  await user(orchard, 403)
  const result = await user(status)
  assert.equal(result.grants.length, 1)
  assert.equal(result.grants[0].status, 'reviewDue')
})

test('strict commands, authentication, scoped reads, expiry and revocation', async (t) => {
  const { send, login, issue, advance } = await fixture(t)
  await send(null, status, 401)
  await send(null, { action: 'login', actor: 'p1', key: 'invalid' }, 401)
  const owner = await login('p1')
  await owner(status, 403, 'https://unrelated.invalid')
  await owner(grant('p5', { minutes: 241 }), 400)
  await owner(grant('p5', { emergency: true, minutes: 16 }), 400)
  await owner(grant('p5', { password: 'outside-input' }), 400)
  const before = await login('p5')
  await before(orchard, 403)
  await before(grant('p6'), 403)
  const first = await issue(grant('p5', { minutes: 1 }))
  await before(status, 401)
  const unused = await login('p5')
  await unused(harbor, 403)
  const second = await issue(grant('p5', { project: 'harbor' }))
  await unused(status, 401)
  const user = await login('p5')
  const concurrent = await login('p5')
  assert.match((await user(orchard)).report, /Orchard/)
  assert.match((await user(harbor)).report, /Harbor/)
  assert.deepEqual((await user(status)).plans, [])
  advance(1)
  await user(orchard, 401)
  await concurrent(harbor, 401)
  const restricted = await login('p5')
  await restricted(orchard, 403)
  assert.match((await restricted(harbor)).report, /Harbor/)
  const reviewer = await login('p4')
  assert.deepEqual(
    (await reviewer(status)).projects.map(({ id }) => id),
    ['harbor'],
  )
  await reviewer({ action: 'revoke', id: second })
  await restricted(status, 401)
  await (
    await login('p5')
  )(harbor, 403)
  const result = await owner(status)
  assert.deepEqual(
    result.grants.map(({ id, status }) => [id, status]),
    [
      [first, 'expired'],
      [second, 'revoked'],
    ],
  )
  const decisions = result.events.filter(
    (item) => item.id === first && item.decision === 'approved',
  )
  assert.deepEqual(decisions.map(({ actor }) => actor).sort(), ['p2', 'p3'])
  for (const item of result.events)
    assert.deepEqual(Object.keys(item).sort(), ['actor', 'at', 'decision', 'id', 'project'])
  assert.doesNotMatch(JSON.stringify(result.events), /outside-input|Orchard ·|password|token/)
  await reviewer({ action: 'logout' })
  await reviewer(status, 401)
})

test('independent approval binds the exact immutable request and expires before execution', async (t) => {
  const { login, advance, approve } = await fixture(t)
  const [owner, second, third, other] = await Promise.all(['p1', 'p2', 'p3', 'p4'].map(login))
  const { id } = await owner(grant())
  await owner({ action: 'approve', id }, 403)
  await other({ action: 'approve', id }, 403)
  await second({ action: 'approve', id })
  await second({ action: 'approve', id }, 403)
  await owner({ action: 'execute', id }, 403)
  await third({ action: 'approve', id })
  await owner({ action: 'execute', id, target: 'p6' }, 400)
  const replacement = await owner({ ...grant('p6', { minutes: 20 }), action: 'replace', id })
  await owner({ action: 'execute', id }, 409)
  await owner({ action: 'execute', id: replacement.id }, 403)
  await second({ action: 'reject', id: replacement.id })
  await third({ action: 'approve', id: replacement.id }, 409)
  const expired = await approve()
  advance(5)
  await owner({ action: 'execute', id: expired }, 409)
  const result = await owner(status)
  assert.deepEqual(
    result.plans.map(({ status }) => status),
    ['superseded', 'rejected', 'expired'],
  )
  assert.deepEqual(result.grants, [])
  const accepted = await approve()
  await second({ action: 'execute', id: accepted }, 403)
  await owner({ action: 'execute', id: accepted })
  await owner({ action: 'execute', id: accepted }, 409)
  assert.equal((await owner(status)).grants.length, 1)
})

test('reviewer loss invalidates approvals and emergency review suspends access without extending expiry', async (t) => {
  const { login, issue, advance } = await fixture(t)
  const reviewerId = await issue(grant('p5', { capability: 'review' }))
  const [owner, reviewer, temporary] = await Promise.all(['p1', 'p2', 'p5'].map(login))
  await temporary(orchard, 403)
  const { id } = await owner(grant('p6'))
  await temporary({ action: 'approve', id })
  await reviewer({ action: 'approve', id })
  await reviewer({ action: 'revoke', id: reviewerId })
  await owner({ action: 'execute', id }, 409)
  assert.equal((await owner(status)).plans.at(-1).status, 'invalidated')
  await temporary(status, 401)
  const emergency = await issue(grant('p6', { emergency: true, minutes: 3 }))
  const user = await login('p6')
  const first = (await user(status)).grants[0]
  advance(2)
  await user(orchard, 401)
  const suspended = await login('p6')
  await suspended(orchard, 403)
  await suspended({ action: 'review', id: emergency }, 403)
  assert.equal((await suspended(status)).grants[0].status, 'reviewDue')
  const reviewed = await reviewer({ action: 'review', id: emergency })
  assert.equal(reviewed.grants.at(-1).expires, first.expires)
  await suspended(status, 401)
  const restored = await login('p6')
  await restored(orchard)
  advance(1)
  await restored(status, 401)
  await reviewer({ action: 'review', id: emergency }, 409)
  advance(12)
  await reviewer(status, 401)
})

test('CLI uses the same scoped API and does not print login material', async (t) => {
  const { origin, keys, issue } = await fixture(t)
  await issue(grant())
  const dir = await mkdtemp(join(tmpdir(), 'access-test-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = join(dir, 'p5')
  await writeFile(file, keys.get('p5'), { mode: 0o600 })
  const output = await new Promise((resolve, reject) => {
    const child = execFile(
      process.execPath,
      ['scripts/project-access/client.mjs', origin, file],
      (error, stdout) => (error ? reject(error) : resolve(stdout)),
    )
    child.stdin.end(JSON.stringify(orchard) + '\n')
  })
  assert.match(JSON.parse(output).report, /Orchard/)
  assert.ok(!output.includes(keys.get('p5')))
  assert.ok(!output.includes('"token"'))
})
