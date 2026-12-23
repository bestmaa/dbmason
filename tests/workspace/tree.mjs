import assert from 'node:assert/strict'
import { redacted } from '../identity/fixture.mjs'
import { hideSchema } from '../postgres/explorer.mjs'

export async function treeScreen({ page, button, field, choose }, fixture) {
  const { engine, user, password, database } = fixture
  const pg = engine === 'postgresql'
  await choose(engine)
  await button('Read data').click()
  await page.getByRole('combobox', { name: 'Read mode' }).selectOption('explore')
  await field('Starting database').fill(database)
  await field('Database login').fill(user)
  if (!pg) await field('Account host').fill('%')
  const step = async (name) => {
    await field('Temporary password').fill(password)
    const done = page.waitForResponse((r) => r.url().endsWith('/' + engine + '/read'))
    await button(name).click()
    const response = await done
    assert.equal(response.status(), 200, engine + ' ' + name)
    await button('Cancel read').waitFor({ state: 'hidden' })
    assert.equal(await field('Temporary password').inputValue(), '')
    redacted(await page.locator('main').innerText())
  }
  await step('Load databases')
  await step('Open database ' + database)
  if (pg) await step('Open schema public')
  await step('Read table read_items')
  await page.getByRole('cell', { name: 'item_19', exact: true }).waitFor()
  await field('Row limit').fill('3')
  await step('Refresh page')
  assert.equal(await page.locator('.windowed tbody tr').count(), 3)
  await step('Next page')
  await page.getByText(/Rows 4–6/).waitFor()
  const path = page.getByRole('group', { name: 'Selected path' })
  assert.ok((await path.innerText()).includes(database))
  const peer = pg ? 'Peer "Area"' : 'treepeer'
  await step('Open ' + (pg ? database : 'mysql fixture'))
  await step('Open ' + (pg ? 'schema ' : 'database ') + peer)
  assert.equal(await page.locator('.read-grid').count(), 0)
  assert.ok((await path.innerText()).includes(peer))
  await page.getByText('named_view', { exact: true }).waitFor()
  await step('Next page')
  await page.getByText(/101–200/).waitFor()
  await field('Search relations').fill('read_items')
  await step('Search')
  await step('Read table read_items')
  await page.getByRole('cell', { name: '731', exact: true }).waitFor()
  await page.setViewportSize({ width: 375, height: 800 })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await page.setViewportSize({ width: 1150, height: 860 })
  if (pg) {
    hideSchema(fixture)
    await field('Temporary password').fill(password)
    await page
      .locator('.object-browser')
      .getByRole('button', { name: 'Refresh', exact: true })
      .click()
    await page.getByText(/Access denied/).waitFor()
    assert.ok(!(await path.innerText()).includes(peer))
    assert.equal(await page.locator('.read-grid').count(), 0)
  }
  const url = '**/workspace/' + engine + '/read'
  let release
  const hold = new Promise((resolve) => {
    release = resolve
  })
  await page.route(url, async (route) => {
    await hold
    await route.fulfill({
      json: { columns: ['name', 'kind'], rows: [['late_result', 'database']], truncated: false },
    })
  })
  await field('Temporary password').fill(password)
  const sent = page.waitForRequest(url)
  const cancelled = page.waitForEvent('requestfailed', (req) =>
    req.url().endsWith('/' + engine + '/read'),
  )
  await page
    .locator('.object-browser')
    .getByRole('button', { name: pg ? 'Load databases' : 'Refresh', exact: true })
    .click()
  await sent
  await choose(pg ? 'mysql' : 'postgresql')
  release()
  await cancelled
  await page.unroute(url)
  assert.equal(await page.locator('.object-browser,.read-grid').count(), 0)
  assert.ok(!(await page.locator('main').innerText()).includes('late_result'))
  console.log(
    engine + ' object paths, table actions, paging and stale request cancellation passed.',
  )
}
