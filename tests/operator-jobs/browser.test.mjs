import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { apiPath } from '../../scripts/operator-jobs/contract.mjs'
import { check, fixture, primary, project, secondary } from './fixture.mjs'

const require = createRequire(import.meta.url)
const { chromium } = require('@playwright/test')

test('same-origin Chromium and CLI share decisions for an identical service identity', async (t) => {
  const { origin, credentials, approved, request, advance, cli } = await fixture(t)
  const executablePath = process.env.DBMASON_TEST_CHROMIUM
  const browser = await chromium.launch(executablePath ? { executablePath } : {})
  t.after(() => browser.close())
  const page = await browser.newPage()
  const destinations = []
  page.on('request', (entry) => destinations.push(new URL(entry.url()).origin))
  await page.route(origin + '/', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Operator jobs test</title>',
    }),
  )
  await page.goto(origin)
  const call = (actor, input) =>
    page.evaluate(
      async ({ path, credential, input }) => {
        const { createClient } = await import(path)
        return createClient(location.origin, credential)(input)
      },
      { path: apiPath + '/client.mjs', credential: credentials.get(actor), input },
    )

  const plan = await approved()
  const submit = request(plan)
  const queued = await call(primary, submit)
  const { job } = check(queued)
  assert.deepEqual(await cli(primary, submit), queued)
  const status = { action: 'status', project, jobId: job.id }
  assert.deepEqual(await cli(primary, status), await call(primary, status))
  const cancel = { ...status, action: 'cancel' }
  const denied = await call(secondary, cancel)
  check(denied, 'not_found')
  assert.deepEqual(await cli(secondary, cancel), denied)
  const cancelled = await cli(primary, cancel)
  assert.equal(check(cancelled).job.state, 'cancelled')
  assert.deepEqual(await call(primary, cancel), cancelled)
  advance(1000)
  assert.equal(check(await call(primary, status)).job.state, 'cancelled')
  const query = { action: 'audit', project, after: null, limit: 25 }
  assert.deepEqual(await cli(primary, query), await call(primary, query))
  assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0])
  assert.deepEqual([...new Set(destinations)], [origin])
})
