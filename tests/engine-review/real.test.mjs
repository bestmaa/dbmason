import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { candidate } from '../../scripts/engine-review/contract.mjs'
import { preview } from '../../scripts/engine-review/preview.mjs'
import { fixture } from './fixture.mjs'

const { chromium } = createRequire(import.meta.url)('@playwright/test')

test('only the qualified MariaDB catalog is visible, with live revocation', async (t) => {
  const db = await fixture(t)
  const app = await preview(db.adapter)
  const headers = { authorization: app.authorization }
  const api = (path, options = {}) => fetch(app.origin + path, { headers, ...options })
  try {
    assert.equal((await api('/catalog', { headers: {} })).status, 403)
    assert.equal(
      (await api('/catalog', { headers: { ...headers, origin: 'https://invalid.test' } })).status,
      403,
    )
    for (const path of [
      '/grant',
      '/delete',
      '/query',
      '/rows',
      '/catalog?table=other',
      '/backup',
    ]) {
      const denied = await api(path)
      assert.equal(denied.status, 403)
      assert.deepEqual(await denied.json(), { error: 'unavailable' })
    }
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      assert.equal((await api('/catalog', { method })).status, 403)
    }
    assert.deepEqual(await (await api('/capabilities')).json(), {
      engine: 'mariadb',
      version: candidate.version,
      operations: ['catalog'],
      supported: false,
    })
    for (const attempt of db.denied) await assert.rejects(attempt(), /Permission denied/)
    assert.deepEqual(await (await api('/catalog')).json(), { tables: ['inventory'] })

    const browser = await chromium.launch()
    try {
      const page = await browser.newPage({ extraHTTPHeaders: headers })
      page.setDefaultTimeout(5000)
      await page.route('**/*', (route) =>
        new URL(route.request().url()).origin === app.origin ? route.continue() : route.abort(),
      )
      await page.goto(app.origin)
      const button = page.getByRole('button', { name: 'List visible tables' })
      await button.click()
      await page.getByText('inventory', { exact: true }).waitFor()
      assert.deepEqual(await page.getByRole('button').allTextContents(), ['List visible tables'])
      assert.ok((await page.locator('#engine').innerText()).includes(candidate.version))
      assert.doesNotMatch(await page.content(), /private_marker|review_reader/)
      await db.revoke()
      await button.click()
      await page.getByText('Unavailable', { exact: true }).waitFor()
      assert.equal(await page.getByRole('button').count(), 0)
      assert.doesNotMatch(await page.content(), /inventory|private_marker/)
      assert.deepEqual((await (await api('/capabilities')).json()).operations, [])
      assert.equal((await api('/catalog')).status, 403)
      t.diagnostic(
        JSON.stringify({
          engine: candidate.engine,
          version: candidate.version,
          digest: candidate.image.split('@')[1],
          chromium: browser.version(),
          supported: false,
        }),
      )
    } finally {
      await browser.close()
    }
  } finally {
    await app.close()
  }
})
