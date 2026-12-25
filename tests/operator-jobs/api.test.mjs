import assert from 'node:assert/strict'
import { test } from 'node:test'
import { apiPath } from '../../scripts/operator-jobs/contract.mjs'
import { check, fixture, primary, project, propose, secondary } from './fixture.mjs'

test('only two current approvals permit a single effect across concurrent retries', async (t) => {
  const { send, request, advance } = await fixture(t)
  const { plan } = check(await send('p1', propose))
  const submit = request(plan)
  const vote = { action: 'approve', project, planId: plan.id }

  check(await send(primary, submit), 'approval_required')
  check(await send(primary, vote), 'forbidden')
  check(await send('p1', vote), 'forbidden')
  check(await send('p4', vote), 'forbidden')
  check(await send('p2', vote))
  check(await send('p2', vote), 'forbidden')
  check(await send(primary, submit), 'approval_required')
  check(await send('p3', vote))
  const responses = await Promise.all(Array.from({ length: 8 }, () => send(primary, submit)))
  const { job } = check(responses[0])
  assert.equal(job.state, 'queued')
  for (const response of responses) assert.deepEqual(check(response), { job })
  check(await send(primary, request(plan)), 'plan_submitted')

  const { plan: separate } = check(await send('p1', { ...propose, target: 'p6' }))
  check(await send(primary, request(separate, submit.idempotencyKey)), 'idempotency_conflict')
  check(await send('p5', { action: 'read', project }), 'forbidden')
  advance(1000)
  const status = { action: 'status', project, jobId: job.id }
  assert.equal(check(await send(primary, status)).job.state, 'succeeded')
  assert.deepEqual(check(await send(primary, submit)), check(await send(primary, status)))
  check(await send(primary, { ...status, action: 'cancel' }), 'job_final')
  assert.match(check(await send('p5', { action: 'read', project })).report, /Orchard/u)
  const { events } = check(await send('p2', { action: 'audit', project, limit: 25, after: null }))
  assert.equal(events.filter((event) => event.decision === 'succeeded').length, 1)
  assert.equal(events.filter((event) => event.decision === 'queued').length, 1)
  check(await send('p2', { action: 'revokeGrant', project, planId: plan.id }))
  check(await send('p5', { action: 'read', project }), 'forbidden')
})

test('rejects a denial, replacement and a job whose credential was revoked while queued', async (t) => {
  const { send, request, approve, approved, advance } = await fixture(t)
  const { plan: denied } = check(await send('p1', propose))
  check(await send('p2', { action: 'reject', project, planId: denied.id }))
  check(await send(primary, request(denied)), 'approval_required')
  const original = await approved()
  const { job } = check(await send(primary, request(original)))
  const { plan: changed } = check(
    await send('p1', { ...propose, action: 'replace', planId: original.id, minutes: 3 }),
  )
  assert.deepEqual(changed.reviewers, [])
  check(await send(primary, request(changed)), 'approval_required')
  advance(1000)
  const status = { action: 'status', project, jobId: job.id }
  assert.deepEqual(check(await send(primary, status)).job, {
    ...job,
    state: 'failed',
    error: 'plan_changed',
  })
  check(await send('p5', { action: 'read', project }), 'forbidden')
  await approve(changed)
  check(await send(primary, request(changed)))
  check(await send('p1', { action: 'revokeIdentity', project, service: primary }))
  check(await send(primary, status), 'revoked_credential')
  advance(1000)
  check(await send('p5', { action: 'read', project }), 'forbidden')
  const { events } = check(await send('p2', { action: 'audit', project, limit: 25, after: null }))
  assert.ok(
    events.some(({ decision, error }) => decision === 'failed' && error === 'revoked_credential'),
  )
  assert.ok(!events.some(({ decision }) => decision === 'succeeded'))
})

test('checks project scope and expiry on submission and again before effect', async (t) => {
  const { send, request, approved, advance } = await fixture(t)
  const plan = await approved({ project: 'harbor', service: 'harbor-runner' })
  check(await send(primary, request(plan)), 'forbidden')
  check(await send(primary, { ...request(plan), project }), 'not_found')
  advance(299_500)
  check(await send('harbor-runner', request(plan)))
  advance(1000)
  check(await send('harbor-runner', request(plan)), 'expired_credential')
  check(await send('p5', { action: 'read', project: 'harbor' }), 'forbidden')
  const { events } = check(
    await send('p4', {
      action: 'audit',
      project: 'harbor',
      after: null,
      limit: 25,
    }),
  )
  assert.equal(events.at(-1).error, 'expired_credential')
})

test('audit is redacted, bounded, and cursor access follows the current caller', async (t) => {
  const { send, approved, request, credentials } = await fixture(t)
  const first = await approved()
  const other = await approved({ service: secondary, target: 'p6' })
  await approved({ service: 'harbor-runner', project: 'harbor' })
  const submit = request(first)
  check(await send(primary, submit))
  const query = { action: 'audit', project, limit: 2, after: null }
  check(await send('p5', query), 'forbidden')
  check(await send(primary, { ...query, project: 'harbor' }), 'forbidden')
  check(await send(primary, { ...query, limit: 26 }), 'invalid_request')
  const firstPage = check(await send(primary, query))
  assert.equal(firstPage.events.length, 2)
  assert.ok(firstPage.next)
  check(await send(secondary, { ...query, after: firstPage.next }), 'invalid_cursor')
  const secondPage = check(await send(primary, { ...query, after: firstPage.next }))
  assert.equal(secondPage.events.length, 2)
  assert.equal(secondPage.next, null)
  const list = [...firstPage.events, ...secondPage.events]
  assert.deepEqual(
    list.map(({ decision }) => decision),
    ['proposed', 'approved', 'approved', 'queued'],
  )
  for (const event of list) {
    assert.equal(event.project, project)
    assert.equal(event.planId, first.id)
    assert.deepEqual(Object.keys(event).sort(), [
      'actor',
      'at',
      'decision',
      'error',
      'jobId',
      'planId',
      'project',
    ])
  }
  const serialized = JSON.stringify(list)
  for (const privateValue of [submit.idempotencyKey, other.id, ...credentials.values()]) {
    assert.equal(serialized.includes(privateValue), false)
  }
})

test('HTTP rejects foreign origins, unsupported routes, extra inputs and oversize bodies', async (t) => {
  const { origin, credentials } = await fixture(t)
  const headers = {
    Authorization: 'Bearer ' + credentials.get('p1'),
    'Content-Type': 'application/json',
  }
  async function raw(input, options = {}) {
    const response = await fetch(origin + (options.path ?? apiPath), {
      method: 'POST',
      headers: { ...headers, ...options.headers },
      body: JSON.stringify(input),
    })
    assert.equal(response.headers.get('cache-control'), 'no-store')
    const reply = await response.json()
    assert.equal(reply.error.status, response.status)
    return reply
  }
  check(await raw(propose, { headers: { Origin: 'http://127.0.0.1:1' } }), 'forbidden')
  check(await raw(propose, { path: '/operator-jobs/v2' }), 'not_found')
  check(await raw(propose, { headers: { 'Content-Type': 'text/plain' } }), 'unsupported_media_type')
  check(
    await raw(propose, { headers: { Authorization: 'Bearer oj2.invalid' } }),
    'invalid_credential',
  )
  check(await raw({ ...propose, sql: 'SELECT 1' }), 'invalid_request')
  check(await raw({ ...propose, destination: 'x'.repeat(5000) }), 'request_too_large')
})
