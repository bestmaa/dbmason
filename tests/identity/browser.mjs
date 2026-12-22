import assert from 'node:assert/strict'
import { generateTotpCode } from '../../src/auth/two-factor/totp.ts'
import { origin, password, protect, redacted } from './fixture.mjs'
import { credentials, send, current } from './client.mjs'

async function visit(browser, id) {
  const page = await browser.newPage()
  page.setDefaultTimeout(12000)
  const recorded = []
  page.on('request', (request) => recorded.push(request.url()))
  page.on('console', (line) => recorded.push(line.text()))
  const check = async () => {
    await page.close()
    redacted(recorded.join(' '))
  }
  const button = (name) => page.getByRole('button', { name, exact: true })
  const fill = async (name, value) => page.getByLabel(name, { exact: true }).fill(value)
  await page.goto(origin)
  await fill('Email', credentials(id).email)
  await fill('Password', password)
  await button('Sign in').click()
  await button('Sign out').waitFor()
  return { page, button, fill, check }
}

export async function roleScreens(browser) {
  for (const [index, role] of ['owner', 'admin', 'operator', 'viewer'].entries()) {
    const { page, button, fill, check } = await visit(browser, index + 1)
    await page.getByRole('heading', { name: role, exact: true }).waitFor()
    await page.reload()
    await button('Sign out').waitFor()
    assert.equal(await button('Manage accounts').count(), index < 2 ? 1 : 0)
    assert.equal(await button('Browse catalog').count(), role === 'viewer' ? 0 : 1)
    if (index < 2) {
      await button('Manage accounts').click()
      const owner = page.getByRole('button', { name: /user1@fixture/ })
      await owner.waitFor()
      assert.equal(await owner.isDisabled(), role === 'admin')
      await page.getByRole('button', { name: /user3@fixture/ }).click()
      assert.equal(
        await page.getByLabel('owner', { exact: true }).count(),
        role === 'admin' ? 0 : 1,
      )
      assert.ok(await page.getByLabel('operator').isChecked())
      await button('Cancel').click()
      if (role === 'owner') {
        await button('Manage accounts').click()
        await button('New account').click()
        await fill('Full name', 'Additional viewer')
        await fill('Email', credentials(6).email)
        await fill('Initial password (12 characters minimum)', password)
        await fill('Your password', password)
        await button('Create viewer').click()
        await page.getByText('Viewer account created.').waitFor()
        const created = await send(credentials(6))
        assert.deepEqual((await current(created)).roles, ['viewer'])
      }
    }
    if (role !== 'viewer') {
      await button('Browse catalog').click()
      await page.getByRole('cell', { name: 'projects' }).waitFor()
      await button('MySQL').click()
      await page.getByRole('cell', { name: 'invoices' }).waitFor()
      await button('My account').click()
    }
    await button('Sign out').click()
    await button('Sign in').waitFor()
    await check()
  }
}

export async function enrollment(browser) {
  const prior = await send(credentials(4))
  const { page, button, fill, check } = await visit(browser, 4)
  await fill('Your password', password)
  await button('Set up two-factor login').click()
  const secret = await page.locator('code').innerText()
  protect(secret)
  const code = generateTotpCode(secret)
  await fill('Your password', password)
  await fill('Authenticator code', code)
  await button('Enable two-factor login').click()
  await button('I saved my codes').waitFor()
  const codes = await page.locator('li code').allInnerTexts()
  assert.equal(new Set(codes).size, 8)
  protect(...codes)
  await button('I saved my codes').click()
  assert.equal(await page.locator('code').count(), 0)
  assert.equal(await current(prior), null)
  await send(credentials(4), '', origin, 401)
  await send(credentials(4, code), '', origin, 401)
  const another = await send(credentials(4, codes[0]))
  assert.ok((await current(another)).enrolled)
  await send(credentials(4, codes[0]), '', origin, 401)
  await fill('Email', credentials(4).email)
  await fill('Password', password)
  await fill('Authenticator or recovery code (if enabled)', codes[1])
  await button('Sign in').click()
  await fill('Your password', password)
  await fill('Authenticator or recovery code', codes[2])
  await button('Disable two-factor login').click()
  await button('Sign in').waitFor()
  assert.equal(await current(another), null)
  assert.equal((await current(await send(credentials(4)))).enrolled, false)
  await check()
}
