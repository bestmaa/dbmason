import assert from 'node:assert/strict'
import { credentials } from './client.mjs'
import { origin, password, redacted } from './fixture.mjs'

async function screen(browser, run) {
  const page = await browser.newPage()
  page.setDefaultTimeout(12000)
  const recorded = []
  page.on('request', (request) => recorded.push(request.url()))
  page.on('console', (line) => recorded.push(line.text()))
  const button = (name) => page.getByRole('button', { name, exact: true })
  const field = (name) => page.getByLabel(name, { exact: true })
  const language = async (value) => {
    await page.getByRole('combobox', { name: 'Language / भाषा', exact: true }).selectOption(value)
    await page.locator(`html[lang="${value}"]`).waitFor()
  }
  try {
    await page.goto(origin)
    await run({ page, button, field, language })
  } finally {
    await page.close()
    redacted(recorded.join(' '))
  }
}

export async function localeSetupScreen(browser) {
  await screen(browser, async ({ page, button, field, language }) => {
    await button('Create owner').waitFor()
    await field('Full name').fill('Fixture owner')
    await language('hi')
    await button('owner खाता बनाएँ').waitFor()
    assert.equal(await field('पूरा नाम').inputValue(), 'Fixture owner')
    assert.ok(await field('सेटअप कुंजी').isVisible())
    await page.getByRole('heading', { name: 'पहला owner खाता बनाएँ' }).waitFor()
    await language('en')
    assert.equal(await field('Full name').inputValue(), 'Fixture owner')
  })
}

async function account({ page, button, field, language }) {
  await button('Sign in').waitFor()
  await field('Email').fill(credentials(1).email)
  await field('Password').fill(password)
  await language('hi')
  assert.equal(await field('ईमेल').inputValue(), credentials(1).email)
  assert.ok((await field('पासवर्ड').inputValue()) === password)
  await button('साइन इन करें').click()
  await button('साइन आउट करें').waitFor()
  await page.getByRole('heading', { name: 'owner', exact: true }).waitFor()
  await button('खातों का प्रबंधन करें').click()
  await page.getByRole('button', { name: /user3@fixture\.test.*operator/ }).click()
  assert.ok(await field('operator').isChecked())
  assert.equal(await field('operator').getAttribute('value'), 'operator')
  await field('viewer').check()
  await language('en')
  await page.getByRole('heading', { name: 'Edit access', exact: true }).waitFor()
  assert.ok(await field('viewer').isChecked())
  await language('hi')
  assert.ok(await field('viewer').isChecked())
  await button('रद्द करें').click()
  await button('साइन आउट करें').waitFor()
}

async function catalog({ page, button, language }) {
  await button('कैटलॉग देखें').click()
  await page.getByRole('cell', { name: 'projects', exact: true }).waitFor()
  await page.getByRole('columnheader', { name: 'ऑब्जेक्ट', exact: true }).waitFor()
  const filter = page.getByRole('searchbox', { name: 'ऑब्जेक्ट फ़िल्टर करें', exact: true })
  await filter.fill('missing-fixture-object')
  await page.getByText('इस व्यू में कोई मेल खाने वाला ऑब्जेक्ट दिखाई नहीं देता।').waitFor()
  await filter.fill('projects')
  await language('en')
  assert.equal(
    await page.getByRole('searchbox', { name: 'Filter objects' }).inputValue(),
    'projects',
  )
  await page.getByRole('cell', { name: 'projects', exact: true }).waitFor()
  await button('MySQL').click()
  await page.getByRole('cell', { name: 'invoices', exact: true }).waitFor()
  await language('hi')
  await page.getByRole('cell', { name: 'invoices', exact: true }).waitFor()
  await button('मेरा खाता').click()
}

async function audit({ page, button, language }) {
  await button('ऑडिट रिकॉर्ड').click()
  const entry = page.locator('.audit details').filter({ hasText: 'identity.login' }).first()
  await entry.locator('summary').click()
  const request = entry.locator('p code').first()
  const requestId = await request.innerText()
  assert.match(requestId, /^[a-f0-9]{32,64}$/u)
  assert.ok((await entry.innerText()).includes('अनुरोध'))
  assert.ok((await entry.locator('summary').innerText()).includes('UTC'))
  await language('en')
  await page.getByRole('heading', { name: 'Audit trail', exact: true }).waitFor()
  assert.equal(await request.innerText(), requestId)
  assert.match(await entry.locator('summary').innerText(), /\d{4}-\d\d-\d\d \d\d:\d\d:\d\d UTC/u)
  await language('hi')
  await button('पूरा होने का रिकॉर्ड नहीं है').click()
  assert.equal(await button('पूरा होने का रिकॉर्ड नहीं है').getAttribute('aria-pressed'), 'true')
  await button('मेरा खाता').click()
}

export async function localeScreens(browser) {
  await screen(browser, async (state) => {
    const { page, button, field, language } = state
    await account(state)
    await catalog(state)
    await audit(state)
    await page.reload()
    await button('साइन आउट करें').waitFor()
    assert.equal(await page.locator('html').getAttribute('lang'), 'hi')
    await button('साइन आउट करें').click()
    await field('ईमेल').fill('missing-locale-fixture@fixture.test')
    await field('पासवर्ड').fill(password)
    await button('साइन इन करें').click()
    await page
      .getByText('यह अनुरोध पूरा नहीं हो सका। अपनी लॉगिन जानकारी जाँचें और दोबारा प्रयास करें।')
      .waitFor()
    await language('en')
    await page
      .getByText('Could not complete this request. Check your credentials and try again.')
      .waitFor()
    await button('Sign in').waitFor()
  })
}
