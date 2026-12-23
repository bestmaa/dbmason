import assert from 'node:assert/strict'
import { redacted } from '../identity/fixture.mjs'

const draftSql = 'SELECT id FROM read_items WHERE id = 19'
const revisedSql = 'SELECT id FROM read_items WHERE id = 21'

function controls(screen) {
  const { page, field, button } = screen
  const panel = page.getByRole('region', { name: 'Private query library' })
  const library = async (action, activate) => {
    const [response] = await Promise.all([
      page.waitForResponse(
        (item) =>
          item.url().endsWith('/api/v1/query-library') &&
          item.request().postDataJSON()?.action === action,
      ),
      activate(),
    ])
    assert.equal(response.status(), 200)
    assert.equal(response.headers()['cache-control'], 'no-store')
    const data = await response.json()
    redacted(JSON.stringify(data))
    return { data, request: response.request().postDataJSON() }
  }
  const target = async (fixture) => {
    await field('Database').fill(fixture.database)
    await field('Database login').fill(fixture.user)
    if (fixture.engine === 'mysql') await field('Account host').fill('%')
    assert.ok(await button('Run query').isDisabled())
    await button('Use target').click()
  }
  const run = async (fixture, sql) => {
    if (sql !== undefined) await field('SQL').fill(sql)
    await field('Temporary password').fill(fixture.password)
    const [response] = await Promise.all([
      page.waitForResponse((item) => item.url().endsWith('/' + fixture.engine + '/stream')),
      button('Run query').click(),
    ])
    assert.equal(response.status(), 200)
    await page.locator('.read-grid[aria-busy="false"]').waitFor()
    assert.equal(await field('Temporary password').inputValue(), '')
  }
  const show = async () => {
    await button('Query library').click()
    await panel.waitFor()
  }
  const kind = async (name) => {
    await library('list', () => button(name).click())
    await panel.getByRole('region', { name, exact: true }).waitFor()
  }
  const save = async (name, label, retention = '') => {
    await field('Query name').fill(name)
    await field('Saved query retention').fill(retention)
    const result = await library('save', () => button(label).click())
    assert.equal(result.request.name, name)
    assert.equal(result.request.retentionDays, retention ? Number(retention) : null)
    assert.equal(Object.hasOwn(result.request, 'password'), false)
    assert.equal(Object.hasOwn(result.request, 'rows'), false)
    assert.equal(Object.hasOwn(result.data.item, 'sql'), false)
    await button('Open ' + name).waitFor()
    return result
  }
  const open = async (name, expected) => {
    const streams = []
    const record = (request) => {
      if (request.url().endsWith('/stream')) streams.push(request.url())
    }
    page.on('request', record)
    try {
      const result = await library('open', () => button('Open ' + name).click())
      await page
        .getByText('Draft opened. Select its target before running.', { exact: true })
        .waitFor()
      assert.equal(await field('SQL').inputValue(), expected)
      assert.equal(await field('Temporary password').inputValue(), '')
      assert.ok(await button('Run query').isDisabled())
      assert.equal(await page.locator('.read-grid').count(), 0)
      assert.equal(streams.length, 0)
      return result.data.item
    } finally {
      page.off('request', record)
    }
  }
  return { ...screen, panel, library, target, run, show, kind, save, open }
}

async function saveAndHistory(state, fixture, name) {
  const { page, field, button, panel, library, target, run, show, kind, save, open } = state
  await target(fixture)
  const requests = []
  const record = (request) => {
    if (request.url().endsWith('/api/v1/query-library')) requests.push(request.url())
  }
  page.on('request', record)
  try {
    await run(fixture, draftSql)
    assert.equal(requests.length, 0)
  } finally {
    page.off('request', record)
  }
  await show()
  await panel.getByText('History is off.', { exact: true }).waitFor()
  await kind('Query history')
  await panel.getByText(/No query history/).waitFor()
  await kind('Saved queries')
  const initial = await save(name, 'Save query', '30')
  assert.equal(initial.request.previous, null)
  assert.ok(initial.data.item.expiresAt > initial.data.item.updatedAt)
  await field('SQL').fill(revisedSql)
  const updated = await save(name, 'Update saved query', '7')
  assert.deepEqual(updated.request.previous, {
    id: initial.data.item.id,
    version: initial.data.item.version,
  })
  assert.equal(updated.data.item.id, initial.data.item.id)
  assert.ok(updated.data.item.version > initial.data.item.version)
  const opened = await open(name, revisedSql)
  assert.equal(opened.id, updated.data.item.id)
  assert.equal(await field('Database').inputValue(), fixture.database)
  assert.equal(await field('Database login').inputValue(), fixture.user)
  await button('Use target').click()
  await run(fixture)

  await field('Record successful queries').check()
  await field('History retention days').fill('7')
  await library('setHistory', () => button('Apply history settings').click())
  await panel.getByText('History is enabled.', { exact: true }).waitFor()
  await kind('Query history')
  await run(fixture, draftSql)
  await library('list', () => button('Refresh library').click())
  const history = await open('Query history', draftSql)
  assert.ok(history.expiresAt > history.updatedAt)
  await library('delete', () => button('Delete Query history').click())
  await panel.getByText(/No query history/).waitFor()
  await button('Use target').click()
  await run(fixture)
  await library('list', () => button('Refresh library').click())
  await button('Delete Query history').waitFor()
  await library('clearHistory', () => button('Clear history').click())
  await panel.getByText(/No query history/).waitFor()
  await field('Record successful queries').uncheck()
  await library('setHistory', () => button('Apply history settings').click())
  await panel.getByText('History is off.', { exact: true }).waitFor()
  await run(fixture)
  await library('list', () => button('Refresh library').click())
  await panel.getByText(/No query history/).waitFor()
  assert.ok(
    await page.evaluate(
      (sql) =>
        [localStorage, sessionStorage].every(
          (store) => !Object.values(store).some((value) => String(value).includes(sql)),
        ),
      draftSql,
    ),
  )
  return updated.data.item
}

async function retarget(state, fixture, other, saved, name) {
  const { page, field, button, choose, panel, library, target, run, show, save, open } = state
  await choose(other.engine)
  await button('Read data').click()
  await page.getByRole('combobox', { name: 'Read mode' }).selectOption('query')
  await show()
  await button('Open ' + name).waitFor()
  await open(name, revisedSql)
  await page.getByText(/Saved target requires retargeting\. Select a target/).waitFor()
  assert.equal(await field('Database').inputValue(), '')
  assert.equal(await field('Database login').inputValue(), '')
  await target(other)
  await run(other)
  const newName = name + ' copy'
  const copy = await save(newName, 'Save as new')
  assert.equal(copy.request.previous, null)
  assert.equal(copy.data.item.target.engine, other.engine)
  assert.notEqual(copy.data.item.id, saved.id)

  await open(name, revisedSql)
  await target(other)
  const updated = await save(name, 'Update saved query')
  assert.equal(updated.request.previous.id, saved.id)
  assert.equal(updated.data.item.target.engine, other.engine)
  await library('delete', () => button('Delete ' + name).click())
  await button('Open ' + name).waitFor({ state: 'hidden' })
  await library('delete', () => button('Delete ' + newName).click())
  await panel.getByText(/No saved queries/).waitFor()
  await page.setViewportSize({ width: 375, height: 820 })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await page.setViewportSize({ width: 1150, height: 860 })
  await choose(fixture.engine)
}

export async function queryLibraryScreen(screen, fixture, other) {
  const state = controls(screen)
  const name = 'Private fixture ' + fixture.engine
  const saved = await saveAndHistory(state, fixture, name)
  await retarget(state, fixture, other, saved, name)
  console.log(
    fixture.engine +
      ' private query drafts, explicit retention, opt-in history and retargeting passed.',
  )
}
