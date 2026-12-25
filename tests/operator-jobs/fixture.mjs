import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient, errorStatus } from '../../scripts/operator-jobs/contract.mjs'
import { evaluation } from '../../scripts/operator-jobs/server.mjs'

const cliPath = fileURLToPath(new URL('../../scripts/operator-jobs/cli.mjs', import.meta.url))
export const primary = 'orchard-runner'
export const secondary = 'orchard-secondary'
export const project = 'orchard'
export const propose = {
  action: 'propose',
  project,
  service: primary,
  target: 'p5',
  capability: 'read',
  minutes: 120,
  emergency: false,
}

export const check = (reply, code) => {
  assert.equal(reply.version, 1)
  if (code) assert.deepEqual(reply.error, { code, status: errorStatus[code] })
  else assert.equal(reply.error, undefined)
  return reply.data
}

export async function fixture(t) {
  let now = Date.UTC(2026, 0, 1)
  const app = await evaluation(() => now)
  t.after(app.close)
  const credentialFiles = await mkdtemp(join(tmpdir(), 'dbmason-job-test-'))
  t.after(() => rm(credentialFiles, { recursive: true, force: true }))
  const send = (actor, command) => createClient(app.origin, app.credentials.get(actor))(command)
  const advance = (ms) => {
    now += ms
    app.tick()
  }
  async function approve(plan) {
    for (const reviewer of ['p2', plan.project === project ? 'p3' : 'p4']) {
      check(await send(reviewer, { action: 'approve', project: plan.project, planId: plan.id }))
    }
  }
  async function approved(overrides = {}) {
    const { plan } = check(await send('p1', { ...propose, ...overrides }))
    await approve(plan)
    return plan
  }
  const request = (plan, idempotencyKey = randomUUID()) => ({
    action: 'submit',
    project: plan.project,
    planId: plan.id,
    idempotencyKey,
  })
  async function cli(actor, command, env = process.env) {
    const file = join(credentialFiles, actor)
    await writeFile(file, app.credentials.get(actor), { mode: 0o600 })
    const child = spawn(process.execPath, [cliPath, app.origin, file], { env, windowsHide: true })
    child.stdin.end(JSON.stringify(command))
    const chunks = []
    const errors = []
    child.stdout.on('data', (chunk) => chunks.push(chunk))
    child.stderr.on('data', (chunk) => errors.push(chunk))
    const exit = await new Promise((resolve, reject) => {
      child.on('error', reject)
      child.on('close', resolve)
    })
    assert.equal(Buffer.concat(errors).toString(), '')
    const output = Buffer.concat(chunks).toString()
    for (const value of app.credentials.values()) assert.equal(output.includes(value), false)
    const reply = JSON.parse(output)
    assert.equal(exit, reply.error ? 1 : 0)
    return reply
  }
  return { ...app, send, request, approve, approved, advance, cli }
}
