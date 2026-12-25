import { recordScreen } from '../workspace/recordScreen.mjs'
import { inspectScreen } from '../workspace/inspectScreen.mjs'
import { doctorScreen } from './doctorScreen.mjs'
import { profileScreen } from './profileScreen.mjs'
import { schemaScreen } from '../postgres/schemaScreen.mjs'
import { mysqlGrantScreen } from '../mysql/scopedScreen.mjs'
import { scopedScreen } from '../postgres/scopedScreen.mjs'
import { grantScreen } from './grantScreen.mjs'
import { matrixScreen } from './matrixScreen.mjs'
import { actionScreen } from './actionScreen.mjs'
import { mysqlPermissionsScreen } from '../mysql/permissionsScreen.mjs'
import { permissionsScreen } from '../postgres/permissionsScreen.mjs'
import { workspaceShell } from '../workspace/shell.mjs'
import { localeShell, localeSwitch } from '../workspace/localeShell.mjs'
import { localePermissions } from './localePermissions.mjs'
import { localeReader } from '../workspace/localeReader.mjs'
import { auditScreen } from './audit.mjs'
import { pageScreen } from '../workspace/pageScreen.mjs'
import { searchScreen } from '../workspace/searchScreen.mjs'
import { readScreen } from '../workspace/browser.mjs'
import { exportScreen } from '../workspace/exportScreen.mjs'
import { qualificationScreen } from '../workspace/qualificationScreen.mjs'
import { locationsScreen } from '../workspace/locationsScreen.mjs'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { credentials } from '../identity/client.mjs'
import { origin, password, protect, redacted } from '../identity/fixture.mjs'

async function signedIn(browser, index) {
  const page = await browser.newPage({ viewport: { width: 1150, height: 860 } })
  page.setDefaultTimeout(10000)
  const logs = []
  page.on('console', (line) => logs.push(line.text()))
  page.on('request', (request) => logs.push(request.url()))
  await page.addInitScript(() => {
    const copied = []
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (value) => {
          copied.push(value)
        },
        readText: async () => copied.at(-1),
      },
    })
  })
  const field = (name) => page.getByLabel(name, { exact: true })
  const button = (name) => page.getByRole('button', { name, exact: true })
  await page.goto(origin)
  await field('Email').fill(credentials(index).email)
  await field('Password').fill(password)
  await button('Sign in').click()
  await auditScreen(page, button, index)
  await button('Saved connections').click()
  const choose = async (engine) => {
    const open = page.locator('#navigation-toggle')
    const close = page.locator('#navigation-close')
    if ((await open.isVisible()) && (await open.getAttribute('aria-expanded')) !== 'true')
      await open.click()
    await page.getByRole('treeitem', { name: new RegExp('^' + engine + ' fixture') }).click()
    if (await close.isVisible()) await close.click()
  }
  const finish = async () => {
    await page.close()
    redacted(logs.join('\n'))
  }
  return { page, field, button, choose, finish }
}

export async function screens(browser, fixtures, db, file) {
  const { page, field, button, choose, finish } = await signedIn(browser, 1)
  await localeShell({ page, field, button })
  await workspaceShell({ page, field, button, choose }, fixtures)
  await permissionsScreen(
    { page, field, button, choose },
    fixtures.find((f) => f.engine === 'postgresql'),
  )
  await mysqlPermissionsScreen({ page, field, button, choose })
  await grantScreen({ page, field, button, choose }, fixtures)
  await localePermissions({ page, field, button, choose }, fixtures)
  await scopedScreen({ page, button, choose }, fixtures)
  await schemaScreen({ page, choose }, fixtures)
  await mysqlGrantScreen({ page, choose }, db, file)
  await profileScreen({ page, choose }, fixtures, file)
  await doctorScreen({ page, choose }, fixtures)
  const restricted = 'a&bc:' + randomBytes(18).toString('hex')
  protect(restricted)
  const sent = []
  page.on('request', (request) => sent.push(request.postData() ?? ''))
  for (const { engine, port, database, user, secret } of fixtures) {
    await choose(engine)
    await button('Databases and logins').click()
    await page.getByRole('combobox', { name: 'Operation', exact: true }).selectOption('createLogin')
    const localName = 'screen_' + randomBytes(5).toString('hex')
    const pg = engine === 'postgresql'
    await field(pg ? 'Role name' : 'User name').fill(localName)
    if (!pg) await field('Exact account host').fill('%')
    await button('Preview operation').click()
    await page.getByText(pg ? localName : localName + '@%', { exact: true }).waitFor()
    await button('Confirm operation').click()
    await page.getByText('Change verified on the server.').waitFor()
    const once = await page.locator('code.once').innerText()
    assert.ok(once.length >= 12)
    protect(once)
    await button('Done').click()
    assert.equal(await page.locator('code.once').count(), 0)
    await page.getByRole('combobox', { name: 'Operation', exact: true }).selectOption('dropLogin')
    await field(pg ? 'Role name' : 'User name').fill(user)
    if (!pg) await field('Exact account host').fill('%')
    await button('Preview operation').click()
    await page.getByText('Removal blocked by dependencies').waitFor()
    assert.equal(await button('Confirm operation').count(), 0)
    await button('Back to connection').click()
    await button('Edit connection').click()
    await field('Management password').fill(secret)
    await field('Host').fill('127.0.0.1')
    assert.ok((await field('Management password').inputValue()) === '')
    await button('Review changes').click()
    await page.getByText(/Enter a fresh management password/).waitFor()
    await field('Host').fill('localhost')
    await field('Management password').fill(secret)
    await button('Review changes').click()
    await page.getByRole('columnheader', { name: 'After' }).waitFor()
    assert.equal(await page.locator('input[type=password]').count(), 0)
    redacted(await page.locator('main').innerText())
    await button('Verify and save').click()
    await page.getByText('Verified and saved. The remote login is unchanged.').waitFor()
    await button('Connection URLs').click()
    await page.getByRole('combobox', { name: 'Standard login' }).selectOption(user)
    await field('Login password').fill(restricted)
    await page.getByRole('combobox', { name: 'Destination' }).selectOption('external')
    assert.ok((await field('Login password').inputValue()) === '')
    await button('Copy template').click()
    const clip = () => page.evaluate(() => navigator.clipboard.readText())
    const suffix = engine === 'postgresql' ? '?sslmode=verify-full' : ''
    assert.ok(
      (await clip()) ===
        engine + '://' + user + ':PASSWORD@external.invalid:' + port + '/' + database + suffix,
    )
    await page.getByRole('combobox', { name: 'Destination' }).selectOption('internal')
    await field('Login password').fill(restricted)
    await button('Copy URL once').click()
    assert.ok(
      (await clip()) ===
        engine +
          '://' +
          user +
          ':' +
          encodeURIComponent(restricted) +
          '@localhost:' +
          port +
          '/' +
          database +
          suffix,
    )
    assert.ok((await field('Login password').inputValue()) === '')
    await field('Login password').fill(restricted)
    await choose(engine === 'mysql' ? 'postgresql' : 'mysql')
    assert.equal(await page.locator('input[type=password]').count(), 0)
    await choose(engine)
    await button('Connection URLs').click()
    assert.ok((await field('Login password').inputValue()) === '')
    await button('Close').click()
    await button('Remove locally').click()
    await button('Cancel').click()
  }
  assert.ok(sent.every((body) => !body.includes(restricted)))
  await page.setViewportSize({ width: 375, height: 820 })
  await button('Edit connection').click()
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await page.setViewportSize({ width: 1150, height: 860 })
  await exportScreen({ page, field, button, choose }, fixtures, true)
  await qualificationScreen({ page, field, button, choose }, fixtures)
  await localeReader(
    { page, field, button, choose },
    fixtures.find((f) => f.engine === 'postgresql'),
    localeSwitch(page),
  )
  await locationsScreen(
    { page, field, button, choose },
    fixtures.find((f) => f.engine === 'postgresql'),
    true,
  )
  await finish()
  for (const id of [3, 4]) {
    const role = await signedIn(browser, id)
    if (id === 3) {
      await readScreen(role, fixtures)
      await pageScreen(role, fixtures)
      await searchScreen(role, fixtures)
      await inspectScreen(role, fixtures)
      await recordScreen(role, fixtures)
      await exportScreen(role, fixtures, false)
      await locationsScreen(
        role,
        fixtures.find((f) => f.engine === 'postgresql'),
        false,
      )
    }
    if (id === 3) await actionScreen(role, fixtures)
    await matrixScreen(role, fixtures, id === 4)
    await role.choose('mysql')
    await role.page.getByRole('tab', { name: 'Permissions', exact: true }).click()
    assert.equal(await role.page.getByText('Change MySQL permissions', { exact: true }).count(), 0)
    await role.page.getByRole('tab', { name: 'Overview', exact: true }).click()
    await role.choose('postgresql')
    assert.equal(await role.page.getByRole('tab', { name: 'Structure' }).count(), id === 3 ? 1 : 0)
    assert.equal(
      await role.page.getByRole('tab', { name: 'Relationships' }).count(),
      id === 3 ? 1 : 0,
    )
    assert.equal(await role.button('Databases and logins').count(), 0)
    assert.equal(await role.button('Read data').count(), id === 3 ? 1 : 0)
    assert.equal(await role.button('Edit connection').count(), 0)
    assert.equal(await role.button('Connection URLs').count(), 0)
    assert.equal(await role.page.locator('details.doctor').count(), 0)
    assert.equal(await role.button('Remove locally').count(), 0)
    assert.equal(await role.button('Check login').count(), id === 3 ? 1 : 0)
    assert.equal(await role.button('Add connection').count(), id === 3 ? 1 : 0)
    await role.page.getByRole('tab', { name: 'Permissions', exact: true }).click()
    assert.equal(
      await role.page.getByText('Change PostgreSQL permissions', { exact: true }).count(),
      0,
    )
    assert.equal(await role.page.getByText('PostgreSQL schemas', { exact: true }).count(), 0)
    assert.equal(await role.field('PostgreSQL role').count(), 0)
    assert.equal(await role.page.getByText('Preview a table grant', { exact: true }).count(), 0)
    assert.equal(
      await role.page.getByText('Check one action', { exact: true }).count(),
      id === 3 ? 1 : 0,
    )
    await role.page.getByRole('tab', { name: 'Overview', exact: true }).click()
    assert.ok(!(await role.page.locator('main').innerText()).includes('external.invalid'))
    await role.finish()
  }
}
