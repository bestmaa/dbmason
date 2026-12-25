import assert from 'node:assert/strict'
import { lock as mysqlLock } from '../mysql/readLock.mjs'
import { lock as postgresLock } from '../postgres/readLock.mjs'
import { redacted } from '../identity/fixture.mjs'

export function controls(screen, fixture) {
  const { page, field, button } = screen
  const read = async (name = 'Run read') => {
    await field('Temporary password').fill(fixture.password)
    const [response] = await Promise.all([
      page.waitForResponse((item) => item.url().endsWith('/' + fixture.engine + '/read')),
      button(name).click(),
    ])
    assert.equal(response.status(), 200)
    const data = await response.json()
    redacted(JSON.stringify(data))
    await button('Cancel read').waitFor({ state: 'hidden' })
    assert.equal(await field('Temporary password').inputValue(), '')
    return { data, request: response.request().postDataJSON() }
  }
  const show = async (name = 'Export filtered rows') => {
    await button(name).click()
    await page.getByRole('region', { name: 'Export review' }).waitFor()
  }
  const options = async (format, rows, bytes = '1048576') => {
    await field('Export format').selectOption(format)
    await field('Export maximum rows').fill(String(rows))
    await field('Export maximum bytes').fill(bytes)
  }
  const start = async () => {
    await field('Export password').fill(fixture.password)
    const [response] = await Promise.all([
      page.waitForResponse((item) => item.url().endsWith('/' + fixture.engine + '/stream')),
      button('Download export').click(),
    ])
    assert.equal(response.status(), 200)
    assert.equal(response.headers()['cache-control'], 'no-store')
    assert.match(response.headers()['content-type'], /^application\/x-ndjson/)
    return response.request().postDataJSON().operation
  }
  const download = async (format, rows, bytes) => {
    await options(format, rows, bytes)
    const [file, request] = await Promise.all([page.waitForEvent('download'), start()])
    try {
      const stream = await file.createReadStream()
      const chunks = []
      for await (const chunk of stream) chunks.push(chunk)
      const content = Buffer.concat(chunks)
      const text = content.toString('utf8')
      redacted(text)
      assert.ok(content.length <= Number(bytes ?? 1048576))
      await page.getByText(/Export downloaded|Limited export downloaded/).waitFor()
      assert.equal(await field('Export password').inputValue(), '')
      return { filename: file.suggestedFilename(), text, request }
    } finally {
      await file.delete()
    }
  }
  const mode = () => page.getByRole('combobox', { name: 'Read mode', exact: true })
  const target = async () => {
    await field('Database').fill(fixture.database)
    await field('Database login').fill(fixture.user)
    if (fixture.engine === 'mysql') await field('Account host').fill('%')
  }
  return { ...screen, read, show, options, start, download, mode, target }
}

async function selectGrid(state, fixture) {
  const { page, field, button, choose, mode, target, read } = state
  await choose(fixture.engine)
  await button('Read data').click()
  await target()
  await mode().selectOption('rows')
  await field('Table').fill('export_preview')
  await field('Row limit').fill('2')
  await read()
  await page.locator('.read-filters summary').click()
  await button('Add filter').click()
  await page.getByRole('combobox', { name: 'Filter 1', exact: true }).selectOption({ label: 'id' })
  await page.getByRole('combobox', { name: 'Operator 1', exact: true }).selectOption('lte')
  await field('Value 1').fill('6')
  await button('Add sort').click()
  await page.getByRole('combobox', { name: 'Sort 1', exact: true }).selectOption({ label: 'id' })
  await read('Apply filters')
  await page.locator('.sheet-controls summary').click()
  await button('Clear selection').click()
  const columns = ['id', 'label', 'amount', 'optional_text', 'payload']
  for (const name of columns) await page.getByRole('checkbox', { name, exact: true }).check()
  assert.equal(await page.getByRole('checkbox', { name: 'private_note', exact: true }).count(), 0)
  const selected = await read('Apply columns')
  assert.deepEqual(selected.data.columns, columns)
  return selected
}

function sourceScope(request, selected, maxRows) {
  assert.equal(request.kind, 'export')
  assert.equal(request.maxRows, maxRows)
  assert.equal(request.source.kind, 'search')
  assert.deepEqual(request.source.criteria, selected.request.operation.criteria)
  assert.deepEqual(request.source.page, { ...selected.request.operation.page, limit: maxRows })
}

async function files(state, selected) {
  const { page, button, show, download, read } = state
  await show()
  const review = page.getByRole('region', { name: 'Export review' })
  assert.ok((await review.innerText()).includes('export_preview'))
  assert.ok((await review.innerText()).includes('id lte 6'))
  await page.setViewportSize({ width: 375, height: 820 })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await page.setViewportSize({ width: 1150, height: 860 })
  const json = await download('json', 2)
  sourceScope(json.request, selected, 2)
  assert.equal(json.filename, 'dbmason-rows-truncated.json')
  const data = JSON.parse(json.text)
  assert.deepEqual(data.columns, selected.data.columns)
  assert.equal(data.truncated, true)
  assert.equal(data.rows.length, 2)
  assert.equal(data.rows[0][0], 1)
  assert.equal(data.rows[0][1], '=1+1')
  assert.equal(data.rows[0][3], null)
  assert.equal(data.rows[0][4].flag, true)
  assert.match(json.text, /9007199254740993/)
  assert.equal(data.rows[1][1], 'quote "line"\nनमस्ते')
  assert.ok(!json.text.includes('private_note'))
  const csv = await download('csv', 5)
  sourceScope(csv.request, selected, 5)
  assert.equal(csv.filename, 'dbmason-rows-truncated.csv')
  assert.ok(csv.text.startsWith('"id","label","amount","optional_text","payload"\r\n'))
  assert.ok(csv.text.includes('"\'=1+1"'))
  assert.ok(csv.text.includes('"\'+SUM(1,1)"'))
  assert.ok(csv.text.includes('"\'\t@danger"'))
  assert.ok(csv.text.includes('"\' -2+3"'))
  assert.ok(csv.text.includes('"quote ""line""\nनमस्ते"'))
  assert.ok(csv.text.includes(',9007199254740993,,'))
  assert.ok(csv.text.includes(',-42,'))
  const limited = await download('json', 200, '1024')
  assert.equal(limited.filename, 'dbmason-rows-truncated.json')
  assert.equal(JSON.parse(limited.text).truncated, true)
  await button('Close export review').click()
  const next = await read('Next page')
  assert.ok(next.request.operation.criteria.after.length)
  await show()
  assert.ok((await review.innerText()).includes('Current page cursor retained'))
  const after = await download('json', 1)
  sourceScope(after.request, next, 1)
  assert.equal(JSON.parse(after.text).rows[0][0], 3)
  // Exports never replace the visible filtered grid or page cursor.
  assert.equal(await page.locator('.windowed tbody tr').count(), next.data.rows.length)
}

async function noFile(state, fixture) {
  const { page, field, button, read, show, options, start } = state
  await button('Close export review').click()
  await field('Table').fill('read_items')
  await read()
  await show()
  await options('csv', 2)
  const downloads = []
  const remember = (item) => downloads.push(item)
  page.on('download', remember)
  try {
    const lock = fixture.engine === 'mysql' ? mysqlLock : postgresLock
    await lock(fixture, async (wait) => {
      await start()
      await wait()
      const [response] = await Promise.all([
        page.waitForResponse((item) => item.url().endsWith('/' + fixture.engine + '/cancel')),
        button('Cancel export').click(),
      ])
      assert.equal(response.status(), 204)
      await page.getByText(/Export cancelled/).waitFor()
      await wait(0)
    })
    await page.route(
      '**/workspace/' + fixture.engine + '/stream',
      (route) =>
        route.fulfill({
          contentType: 'application/x-ndjson',
          headers: { 'Cache-Control': 'no-store' },
          body: [
            { kind: 'job', id: '1'.repeat(32) },
            { kind: 'chunk', text: 'incomplete' },
          ]
            .map((event) => JSON.stringify(event) + '\n')
            .join(''),
        }),
      { times: 1 },
    )
    await start()
    await page
      .getByText('Export ended before completion. No file was created.', { exact: true })
      .waitFor()
    assert.equal(downloads.length, 0)
  } finally {
    page.off('download', remember)
    for (const item of downloads) await item.delete()
  }
  await field('Table').fill('export_preview')
  assert.equal(await page.getByRole('region', { name: 'Export review' }).count(), 0)
}

async function report(state, fixture, allowed) {
  const { page, field, button, mode, show, download } = state
  await mode().selectOption('report')
  await button('Use target').click()
  await field('Source 1 schema').fill(
    fixture.engine === 'postgresql' ? 'report_sales' : fixture.database,
  )
  await field('Source 1 table').fill('report_orders')
  await field('Temporary password').fill(fixture.password)
  await button('Load source 1 fields').click()
  await page.getByRole('region', { name: 'Source 1 authorized fields' }).waitFor()
  await button('Add report field').click()
  await field('Field 1 column').selectOption('day')
  await field('Field 1 function').selectOption('day')
  await button('Add report field').click()
  await field('Field 2 column').selectOption('id')
  await field('Field 2 function').selectOption('count')
  await field('Temporary password').fill(fixture.password)
  await button('Preview report').click()
  const grid = page.locator('.read-grid[aria-busy="false"]')
  await grid.waitFor()
  if (!allowed) {
    assert.equal(await button('Export report').count(), 0)
    return
  }
  await show('Export report')
  const exported = await download('json', 2)
  assert.equal(exported.filename, 'dbmason-report-truncated.json')
  assert.equal(exported.request.source.kind, 'report')
  assert.equal(exported.request.source.limit, 2)
  assert.deepEqual(JSON.parse(exported.text).columns, ['day(s1.day)', 'count(s1.id)'])
  assert.equal(JSON.parse(exported.text).rows.length, 2)
  assert.equal(await grid.locator('tbody tr').count(), 3)
}

export async function exportScreen(screen, fixtures, allowed) {
  for (const fixture of fixtures) {
    const state = controls(screen, fixture)
    const selected = await selectGrid(state, fixture)
    if (allowed) {
      await files(state, selected)
      await noFile(state, fixture)
    } else {
      assert.equal(await state.button('Export filtered rows').count(), 0)
      const source = selected.request.operation
      const response = await state.page.evaluate(
        async ({ engine, request, source }) => {
          const result = await fetch('/api/v1/workspace/' + engine + '/stream', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...request,
              operation: {
                kind: 'export',
                format: 'json',
                maxRows: source.page.limit,
                maxBytes: 1048576,
                source,
              },
            }),
          })
          return { status: result.status, text: await result.text() }
        },
        { engine: fixture.engine, request: selected.request, source },
      )
      assert.equal(response.status, 403)
      redacted(response.text)
    }
    await report(state, fixture, allowed)
    await state.choose(fixture.engine === 'mysql' ? 'postgresql' : 'mysql')
  }
  console.log((allowed ? 'Owner' : 'Operator') + ' bounded export browser checks passed.')
}
