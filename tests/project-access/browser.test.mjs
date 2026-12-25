import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chromium } from '@playwright/test'
import { fixture, grant } from './fixture.mjs'

async function setup(t) {
  const app = await fixture(t)
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const errors = []
  t.after(() => assert.deepEqual(errors, []))
  async function open(actor) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
    page.setDefaultTimeout(4000)
    page.on('pageerror', (error) => errors.push(error.message))
    const button = (name) => page.getByRole('button', { name, exact: true })
    const label = (name) => page.getByLabel(name, { exact: true })
    async function click(name, status = 200) {
      const [response] = await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().endsWith('/api') &&
            (res.request().postDataJSON().action !== 'status' || name === 'Refresh'),
        ),
        button(name).click(),
      ])
      assert.equal(response.status(), status)
      await page.locator('body[aria-busy="false"]').waitFor()
    }
    async function login() {
      await label('Account').fill(actor)
      await label('Login key').fill(app.keys.get(actor))
      await click('Sign in')
      await button('Sign out').waitFor()
    }
    await page.goto(app.origin)
    await login()
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
    )
    return { page, button, label, click, login }
  }
  return { ...app, open }
}

test('browser requires two separate approvals and clears stale sessions across projects', async (t) => {
  const { open, login, issue, advance } = await setup(t)
  const owner = await open('p1')
  await owner.page.getByRole('combobox', { name: 'Member', exact: true }).selectOption('p5')
  await owner.label('Minutes').fill('1')
  await owner.click('Submit request')
  await owner.button('Edit request').waitFor()
  assert.equal(await owner.button('Approve').count(), 0)
  assert.equal(await owner.button('Apply membership').count(), 0)
  const first = await open('p2')
  await first.click('Approve')
  await first.button('Approve').waitFor({ state: 'detached' })
  await owner.click('Refresh')
  await owner.page.getByText(/Reviewers p2$/).waitFor()
  assert.equal(await owner.button('Apply membership').count(), 0)
  const second = await open('p3')
  await second.click('Approve')
  await owner.click('Refresh')
  await owner.click('Apply membership')
  await owner.page.getByText('executed', { exact: true }).waitFor()
  const id = await issue(grant('p5', { project: 'harbor' }))
  const user = await open('p5')
  await user.click('Read orchard report')
  await user.page.getByText(/Orchard · 24/).waitFor()
  await user.click('Read harbor report')
  await user.page.getByText(/Harbor · 12/).waitFor()
  assert.deepEqual(
    await user.page.evaluate(() => [localStorage.length, sessionStorage.length]),
    [0, 0],
  )
  advance(1)
  await user.click('Refresh', 401)
  await user.button('Sign in').waitFor()
  assert.equal(await user.page.locator('#report').textContent(), '')
  await user.login()
  assert.equal(await user.button('Read orchard report').count(), 0)
  await user.click('Read harbor report')
  await (
    await login('p4')
  )({ action: 'revoke', id })
  await user.click('Read harbor report', 401)
  await user.login()
  assert.equal(await user.button('Read harbor report').count(), 0)
  await user.page.getByText('revoked', { exact: true }).waitFor()
  await user.page.getByText('expired', { exact: true }).waitFor()
})

test('a replacement in the browser drops both votes and can be rejected', async (t) => {
  const { approve, open } = await setup(t)
  await approve()
  const owner = await open('p1')
  await owner.button('Apply membership').waitFor()
  await owner.button('Edit request').click()
  await owner.page.getByRole('combobox', { name: 'Member', exact: true }).selectOption('p6')
  await owner.click('Replace and reset approvals')
  await owner.page.getByText('superseded', { exact: true }).waitFor()
  assert.equal(await owner.button('Apply membership').count(), 0)
  const reviewer = await open('p2')
  await reviewer.click('Reject')
  await owner.click('Refresh')
  await owner.page.getByText('rejected', { exact: true }).waitFor()
  assert.equal(await owner.page.locator('#grants article').count(), 0)
})

test('browser emergency review suspends access and allows an independent retain or revoke decision', async (t) => {
  const { issue, advance, open } = await setup(t)
  await issue(grant('p6', { emergency: true, minutes: 10 }))
  const user = await open('p6')
  const reviewer = await open('p3')
  await user.click('Read orchard report')
  advance(2)
  await reviewer.click('Refresh')
  await reviewer.page.getByText('Review due · suspended', { exact: true }).waitFor()
  await user.click('Refresh', 401)
  await user.login()
  assert.equal(await user.button('Read orchard report').count(), 0)
  await reviewer.click('Retain access')
  await user.click('Refresh', 401)
  await user.login()
  await user.click('Read orchard report')
  await reviewer.click('Revoke access')
  await user.click('Refresh', 401)
  await user.button('Sign in').waitFor()
})
