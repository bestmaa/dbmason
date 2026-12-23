import assert from 'node:assert/strict'
import { redacted } from '../identity/fixture.mjs'

export async function workspaceShell({ page, field, button, choose }, fixtures) {
  const tab = (name) => page.getByRole('tab', { name, exact: true })
  const key = (value) => page.keyboard.press(value)
  const active = async (locator) =>
    assert.ok(await locator.evaluate((el) => el === document.activeElement))
  const fit = async () => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    assert.ok(
      await page.getByRole('tab').evaluateAll((items) =>
        items.every((item) => {
          const box = item.getBoundingClientRect()
          return box.left >= 0 && box.right <= window.innerWidth
        }),
      ),
    )
  }
  const selector = page.getByRole('combobox', { name: 'Connection', exact: true })
  const find = field('Find a server')
  await page.getByRole('treeitem', { name: /Imported/ }).waitFor()
  for (const width of [1150, 375]) {
    await page.setViewportSize({ width, height: 840 })
    await button('My account').focus()
    await key('Tab')
    if (width === 375) {
      await active(button('Open navigation'))
      await key('Enter')
      await page.waitForFunction(() => document.activeElement?.id === 'navigation-close')
      await active(button('Close navigation'))
      await key('Tab')
    }
    await active(selector)
    await key('Home')
    await page
      .locator('.server-panel h1')
      .filter({ hasText: /^Imported$/ })
      .waitFor()
    assert.match(await page.locator('.environment').first().innerText(), /Production/)
    await key('Tab')
    await key('Tab')
    await key('Tab')
    await active(find)
    await find.fill('missing server')
    await page.getByText('No matching servers.').waitFor()
    await find.fill('mysql fixture')
    await key('Tab')
    const mysql = page.getByRole('treeitem', { name: /mysql fixture/ })
    await active(mysql)
    await key('ArrowLeft')
    await key('ArrowRight')
    await key('ArrowRight')
    await key('ArrowDown')
    await key('Enter')
    await page.locator('#tab-read[aria-selected=true]').waitFor()
    await key('Tab')
    await active(button('Favorites and recent databases'))
    if (width === 375) {
      await key('Escape')
      await page.waitForFunction(() => document.activeElement?.id === 'navigation-toggle')
      await active(button('Open navigation'))
    }
    await key('Tab')
    await active(tab('Data'))
    await key('ArrowRight')
    await active(tab('Structure'))
    await field('Table').waitFor()
    await key('End')
    await active(tab('Activity'))
    await button('Refresh activity').click()
    await page.getByText('Connected sessions').waitFor()
    await fit()
    await key('Shift+Tab')
    await tab('Activity').press('ArrowLeft')
    await page.getByText('Workspace permissions').waitFor()
    await tab('Permissions').press('Home')
    await active(tab('Overview'))
    if (width === 375) await button('Open navigation').click()
    await find.fill('')
    if (width === 375) await button('Close navigation').click()
    await fit()
  }
  await page.setViewportSize({ width: 1150, height: 860 })
  const fill = async (fixture, table) => {
    await field('Database').fill(fixture.database)
    await field('Database login').fill(fixture.user)
    if (fixture.engine === 'mysql') await field('Account host').fill('%')
    await field('Table').fill(table)
    await field('Temporary password').fill(fixture.password)
    assert.ok((await page.locator('.db-identity').innerText()).includes(fixture.user))
  }
  for (const fixture of fixtures) {
    const other = fixture.engine === 'mysql' ? 'postgresql' : 'mysql'
    await choose(fixture.engine)
    await tab('Structure').click()
    await fill(fixture, 'read_items')
    await button('Run read').click()
    await page.getByRole('cell', { name: 'label', exact: true }).waitFor()
    await tab('Relationships').click()
    await fill(fixture, 'read_links')
    await button('Run read').click()
    await page.getByRole('cell', { name: 'visible_parent', exact: true }).waitFor()
    assert.ok(!(await page.locator('main').innerText()).includes('hidden_parent'))
    await tab('Data').click()
    await page.getByRole('combobox', { name: 'Read mode', exact: true }).selectOption('rows')
    await fill(fixture, 'read_items')
    await button('Run read').click()
    await page.getByRole('cell', { name: 'item_19', exact: true }).waitFor()
    await choose(fixture.engine)
    assert.equal(await page.locator('.read-grid').count(), 1)
    await choose(other)
    assert.equal(await page.locator('.read-grid').count(), 0)
    await tab('Data').click()
    assert.equal(await field('Database login').inputValue(), '')
    assert.equal(await field('Temporary password').inputValue(), '')
    assert.equal(
      await page.getByRole('combobox', { name: 'Read mode', exact: true }).inputValue(),
      'catalog',
    )
    await page.getByRole('combobox', { name: 'Read mode', exact: true }).selectOption('rows')
    await fill(
      fixtures.find((f) => f.engine === other),
      'hidden_parent',
    )
    await button('Run read').click()
    await page.getByText(/Access denied/).waitFor()
    await field('Temporary password').fill(fixture.password)
    await choose(fixture.engine)
    assert.equal(await page.getByText(/Access denied/).count(), 0)
    assert.equal(await page.locator('input[type=password]').count(), 0)
    redacted(await page.locator('main').innerText())
  }
  await choose('postgresql')
  await button('Databases and logins').click()
  await page.getByRole('combobox', { name: 'Operation', exact: true }).selectOption('createLogin')
  await field('Role name').fill('workspace_preview_only')
  await button('Preview operation').click()
  await button('Confirm operation').waitFor()
  await choose('mysql')
  assert.equal(await button('Confirm operation').count(), 0)
  await choose('postgresql')
  await button('Databases and logins').click()
  assert.equal(await button('Confirm operation').count(), 0)
  await button('Back to connection').click()
  console.log(
    'Desktop and narrow keyboard navigation, visible metadata, activity and cross-server reset passed.',
  )
}
