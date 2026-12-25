import assert from 'node:assert/strict'
import { redacted } from '../identity/fixture.mjs'
import { passed } from '../release/matrix.mjs'
import { controls } from './exportScreen.mjs'
import { localeSwitch } from './localeShell.mjs'
import { activityReport, filters } from './qualificationFixture.mjs'

async function browse(state, fixture) {
  const { page, button, field, read, target, mode } = state
  await button('Read data').click()
  await target()
  await mode().selectOption('rows')
  await field('Table').fill('training_events')
  const first = await read()
  assert.deepEqual(first.data.columns, ['id', 'team_id', 'exercise', 'training_date', 'detail'])
  assert.ok(first.data.page.more && first.data.page.clipped.length === 1)
  await page.locator('.read-filters summary').click()
  for (const [index, [label, value]] of filters.entries()) {
    await button('Add filter').click()
    await page
      .getByRole('combobox', { name: 'Filter ' + (index + 1), exact: true })
      .selectOption({ label })
    await page
      .getByRole('combobox', { name: 'Operator ' + (index + 1), exact: true })
      .selectOption('eq')
    await field('Value ' + (index + 1)).fill(value)
  }
  const selected = await read('Apply filters')
  assert.equal(selected.data.rows.length, 50)
  assert.ok(selected.data.rows.every(([id], index) => Number(id) === 4 * (index + 1)))
  await button('Inspect row 1').click()
  await field('Record password').fill(fixture.password)
  await button('View record').click()
  await button('Form').waitFor()
  for (const name of ['private_note', 'withheld', 'detail'])
    assert.equal(await button('Copy ' + name).count(), 0)
  await button('Copy exercise').click()
  await page.getByText(/Copied exercise/).waitFor()
  assert.ok((await page.evaluate(() => navigator.clipboard.readText())) === 'run')
  await button('Close record').click()
}

async function follow(state) {
  const { page, field, read, target } = state
  await page.getByRole('tab', { name: 'Relationships', exact: true }).click()
  await target()
  await field('Table').fill('training_events')
  await read()
  const related = await read('Show referenced rows for event_team')
  assert.equal(related.data.rows.length, 2)
  await page.getByRole('cell', { name: 'Track', exact: true }).waitFor()
}

async function build(state, report) {
  const { page, field, button, mode, target, read } = state
  await button('Read data').click()
  await mode().selectOption('report')
  await target()
  await button('Use target').click()
  for (const [index, source] of report.sources.entries()) {
    if (index) await button('Add joined source').click()
    const name = 'Source ' + (index + 1)
    await field(name + ' schema').fill(source.schema)
    await field(name + ' table').fill(source.table)
    const { data } = await read('Load source ' + (index + 1) + ' fields')
    assert.ok(!data.rows.some(([column]) => ['private_note', 'withheld'].includes(column)))
    await page.getByRole('region', { name: name + ' authorized fields' }).waitFor()
  }
  await field('Join 2 left column').selectOption('team_id')
  await field('Join 2 right column').selectOption('id')
  for (const [index, item] of report.fields.entries()) {
    await button('Add report field').click()
    const label = 'Field ' + (index + 1)
    await field(label + ' source').selectOption(String(item.field.source))
    await field(label + ' column').selectOption(item.field.column)
    await field(label + ' function').selectOption(item.kind)
  }
  for (const [index, item] of report.filters.entries()) {
    await button('Add report filter').click()
    const label = 'Filter ' + (index + 1)
    await field(label + ' column').selectOption(item.field.column)
    await field(label + ' operator').selectOption(item.op)
    await field(label + ' value').fill(item.value)
  }
}

async function measure(state, fixture, report) {
  const { page, field, button } = state
  const language = localeSwitch(page)
  const times = []
  for (const locale of ['en', 'hi']) {
    await language(locale)
    for (const width of [1150, 375]) {
      await page.setViewportSize({ width, height: width === 375 ? 820 : 860 })
      const hindi = locale === 'hi'
      await field(hindi ? 'अस्थायी पासवर्ड' : 'Temporary password').fill(fixture.password)
      const preview = button(hindi ? 'रिपोर्ट का पूर्वावलोकन' : 'Preview report')
      const start = performance.now()
      const [response] = await Promise.all([
        page.waitForResponse('**/workspace/' + fixture.engine + '/stream'),
        preview.click(),
      ])
      const grid = page.locator('.read-grid[aria-busy="false"]')
      await grid.getByRole('cell', { name: '3750', exact: true }).waitFor()
      times.push(Math.ceil(performance.now() - start))
      assert.equal(response.status(), 200)
      assert.deepEqual(response.request().postDataJSON().operation, report)
      assert.deepEqual(await grid.locator('tbody td').allTextContents(), ['1250', '3750'])
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      redacted(await page.locator('main').innerText())
    }
  }
  await language('en')
  await page.setViewportSize({ width: 1150, height: 860 })
  return times
}

export async function qualificationScreen(screen, fixtures) {
  const { page, choose } = screen
  for (const fixture of fixtures) {
    const state = controls(screen, fixture)
    const report = activityReport(fixture)
    const other = fixture.engine === 'mysql' ? 'postgresql' : 'mysql'
    const pattern = '**/api/v1/**'
    const checks = []
    // Inspect the original response before Chromium can discard it during navigation.
    const inspect = async (route) => {
      const check = route.fetch({ maxRedirects: 0, timeout: 15000 }).then(async (response) => {
        try {
          const body = await response.body()
          redacted(body.toString('utf8'))
          await route.fulfill({ response, body })
        } finally {
          await response.dispose()
        }
      })
      checks.push(check)
      await check.catch(() => route.abort().catch(() => {}))
    }
    await choose(fixture.engine)
    await page.route(pattern, inspect)
    try {
      await browse(state, fixture)
      await follow(state)
      await choose(other)
      await choose(fixture.engine)
      await build(state, report)
      const times = await measure(state, fixture, report)
      await state.show('Export report')
      const file = await state.download('json', 100)
      assert.deepEqual(file.request.source, report)
      const data = JSON.parse(file.text)
      assert.deepEqual(data.columns, ['count(s1.id)', 'sum(s2.points)'])
      assert.deepEqual(data.rows, [[1250, 3750]])
      assert.equal(data.truncated, false)
      assert.ok(checks.length > 0, 'No API payloads checked')
      await Promise.all(checks)
      passed(fixture.engine + 'Journey', times)
    } finally {
      await page.unroute(pattern, inspect)
      await Promise.all(checks)
    }
    await choose(other)
  }
}
