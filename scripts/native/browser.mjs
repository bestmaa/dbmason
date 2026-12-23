import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
import { origin } from './sandbox.mjs'

export async function visit(password, fixtures = [], key) {
  const browser = await chromium.launch({ channel: 'chromium' })
  try {
    const page = await browser.newPage()
    page.setDefaultTimeout(15000)
    const button = (name) => page.getByRole('button', { name, exact: true })
    const fill = (name, value) => page.getByLabel(name, { exact: true }).fill(value)
    await page.goto(origin)
    const source = await page.getByRole('link', { name: 'DBMason source' }).getAttribute('href')
    assert.match(source, /\/tree\/[a-f0-9]{40}$/)
    if (key) {
      await fill('Setup key', key)
      await fill('Full name', 'Owner')
    }
    await fill('Email', 'owner@fixture.test')
    await fill(key ? 'Password (12 characters minimum)' : 'Password', password)
    await button(key ? 'Create owner' : 'Sign in').click()
    await button('Sign out').waitFor()
    await page.goto(origin)
    await button('Sign out').waitFor()
    assert.equal(await button('Browse catalog').count(), 0)
    for (const name of [
      'Manage accounts',
      'Back to account',
      'Audit trail',
      'My account',
      'Saved connections',
    ]) {
      await button(name).click()
      if (name === 'Audit trail') {
        await page
          .locator('.audit summary')
          .getByText(key ? 'identity.setup' : 'identity.login', { exact: true })
          .first()
          .waitFor()
      }
    }
    for (const fixture of fixtures) await read(page, button, fill, fixture)
    await button('My account').click()
    await button('Sign out').click()
    await button('Sign in').waitFor()
  } finally {
    await browser.close()
  }
}

async function read(page, button, fill, { engine, user, password, database, table, query, write }) {
  await page.getByRole('treeitem', { name: new RegExp('^' + engine + ' fixture') }).click()
  await button('Read data').click()
  await fill('Database', database)
  await fill('Database login', user)
  if (engine === 'mysql') await fill('Account host', '%')
  await fill('Temporary password', password)
  await button('Run read').click()
  await page.getByRole('cell', { name: table, exact: true }).waitFor()
  assert.equal(await page.getByRole('cell', { name: 'private_items' }).count(), 0)
  const [session] = await page.context().cookies()
  assert.ok(session.httpOnly && session.secure)
  const headers = { Origin: origin, Cookie: session.name + '=' + session.value }
  const list = await page.request.post(origin + '/api/v1/connections', {
    headers,
    data: { action: 'list' },
  })
  assert.equal(list.status(), 200)
  const { id, revision } = (await list.json()).connections.find((item) => item.engine === engine)
  for (const [sql, status] of [
    [query, 200],
    [write, 400],
  ]) {
    const data = {
      connection: { id, revision },
      user,
      password,
      database,
      host: engine === 'mysql' ? '%' : null,
      operation: { kind: 'query', sql },
    }
    const result = await page.request.post(origin + '/api/v1/workspace/' + engine + '/read', {
      headers,
      data,
    })
    assert.equal(result.status(), status)
    const body = await result.body()
    assert.ok(body.length <= 1048576 && !body.includes(password))
    if (status === 200) assert.ok(body.includes('17'))
  }
}
