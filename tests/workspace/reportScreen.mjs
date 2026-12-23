import assert from 'node:assert/strict'
import pg from 'pg'
import mysql from 'mysql2/promise'
import { setTimeout as delay } from 'node:timers/promises'
import { redacted } from '../identity/fixture.mjs'

function scope(fixture) {
  return fixture.engine === 'postgresql'
    ? ['report_sales', 'report_lookup']
    : [fixture.database, fixture.database + '_reports']
}
function grantAmount(fixture, grant) {
  const [schema] = scope(fixture)
  const action = grant ? 'GRANT SELECT(amount) ON ' : 'REVOKE SELECT(amount) ON '
  const direction = grant ? ' TO ' : ' FROM '
  if (fixture.engine === 'postgresql')
    return fixture.execute(
      ['psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-U', fixture.username, '-d', fixture.database],
      action + schema + '.report_orders' + direction + fixture.user,
    )
  fixture.execute(
    ['sh', '-ec', 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql --user=root --batch -N'],
    action + schema + '.report_orders' + direction + "'" + fixture.user + "'@'%'",
  )
}

async function holdReport(fixture, during) {
  const options = {
    host: '127.0.0.1',
    port: fixture.port,
    user: fixture.username,
    password: fixture.secret,
    database: fixture.database,
  }
  const [schema] = scope(fixture)
  const postgres = fixture.engine === 'postgresql'
  const owner = postgres
    ? new pg.Client({ ...options, ssl: false })
    : await mysql.createConnection({ ...options, ssl: { rejectUnauthorized: false } })
  if (postgres) await owner.connect()
  const observer = postgres
    ? owner
    : await mysql.createConnection({ ...options, ssl: { rejectUnauthorized: false } })
  try {
    if (postgres) {
      await owner.query('BEGIN')
      await owner.query('LOCK TABLE ' + schema + '.report_orders IN ACCESS EXCLUSIVE MODE')
    } else await owner.query('LOCK TABLES ' + schema + '.report_orders WRITE')
    await during(async (expected = 1) => {
      for (let attempt = 0; attempt < 80; attempt++) {
        let count
        if (postgres) {
          await owner.query('SELECT pg_stat_clear_snapshot()')
          const result = await owner.query(
            'SELECT pid FROM pg_stat_activity WHERE usename=$1 AND pg_backend_pid()=ANY(pg_blocking_pids(pid))',
            [fixture.user],
          )
          count = result.rowCount
        } else {
          const [rows] = await observer.query(
            "SELECT ID FROM information_schema.processlist WHERE USER=? AND STATE LIKE 'Waiting for%lock%'",
            [fixture.user],
          )
          count = rows.length
        }
        if (count === expected) return
        await delay(10)
      }
      assert.fail('Expected blocked report reader count ' + expected)
    })
  } finally {
    if (postgres) await owner.query('ROLLBACK')
    await owner.end()
    if (!postgres) await observer.end()
  }
}

function controls(screen, fixture) {
  const { page, field, button } = screen
  const grid = page.locator('.read-grid')
  const select = (label, value) => page.getByLabel(label, { exact: true }).selectOption(value)
  const load = async (number) => {
    await field('Temporary password').fill(fixture.password)
    const [response] = await Promise.all([
      page.waitForResponse((result) => result.url().endsWith('/' + fixture.engine + '/read')),
      button('Load source ' + number + ' fields').click(),
    ])
    assert.equal(response.status(), 200)
    assert.equal(response.headers()['cache-control'], 'no-store')
    const payload = await response.json()
    redacted(JSON.stringify(payload))
    assert.deepEqual(payload.columns, ['column', 'type'])
    await page.getByRole('region', { name: 'Source ' + number + ' authorized fields' }).waitFor()
    assert.equal(await field('Temporary password').inputValue(), '')
    return Object.fromEntries(payload.rows)
  }
  const launch = async () => {
    await field('Temporary password').fill(fixture.password)
    const [response] = await Promise.all([
      page.waitForResponse((result) => result.url().endsWith('/' + fixture.engine + '/stream')),
      button('Preview report').click(),
    ])
    assert.equal(response.status(), 200)
    assert.equal(response.headers()['cache-control'], 'no-store')
    assert.match(response.headers()['content-type'], /^application\/x-ndjson/)
    assert.equal(await field('Temporary password').inputValue(), '')
    return response.request().postDataJSON().operation
  }
  const preview = async () => {
    const operation = await launch()
    await page.locator('.read-grid[aria-busy="false"]').waitFor()
    redacted(await page.locator('main').innerText())
    return operation
  }
  return { ...screen, grid, select, load, launch, preview }
}

async function prepare(state, fixture) {
  const { page, field, button, select, load } = state
  const [first, second] = scope(fixture)
  await field('Database').fill(fixture.database)
  await field('Database login').fill(fixture.user)
  if (fixture.engine === 'mysql') await field('Account host').fill('%')
  await button('Use target').click()
  await field('Source 1 schema').fill(first)
  await field('Source 1 table').fill('report_orders')
  assert.deepEqual(await load(1), {
    id: 'number',
    day: 'date',
    amount: 'number',
    customer_id: 'number',
  })
  assert.ok(
    !(await page.getByRole('region', { name: 'Source 1 authorized fields' }).innerText()).includes(
      'private_note',
    ),
  )
  await button('Add joined source').click()
  await field('Source 2 schema').fill(second)
  await field('Source 2 table').fill('report_matches')
  assert.deepEqual(await load(2), { id: 'number', customer_id: 'number' })
  await select('Join 2 kind', 'left')
  await select('Join 2 left source', '0')
  await select('Join 2 left column', 'customer_id')
  await select('Join 2 right column', 'customer_id')
  await page.getByText(/Join matches can multiply rows and totals/).waitFor()
  for (const [index, column, kind] of [
    [1, 'day', 'day'],
    [2, 'id', 'count'],
    [3, 'amount', 'sum'],
  ]) {
    await button('Add report field').click()
    await select('Field ' + index + ' source', '0')
    await select('Field ' + index + ' column', column)
    await select('Field ' + index + ' function', kind)
  }
  assert.equal(await field('Field 1 function').locator('option[value="sum"]').count(), 0)
  assert.equal(await field('Field 1 column').locator('option[value="private_note"]').count(), 0)
}

async function verifyRows(grid, expected) {
  assert.deepEqual(await grid.locator('thead th').allTextContents(), [
    'day(s1.day)',
    'count(s1.id)',
    'sum(s1.amount)',
  ])
  const data = await grid
    .locator('tbody tr')
    .evaluateAll((rows) =>
      rows.map((row) => [...row.querySelectorAll('td')].map((cell) => cell.textContent.trim())),
    )
  const actual = Object.fromEntries(
    data.map(([day, count, sum]) => [
      day === 'NULL' ? 'NULL' : day.slice(0, 10),
      [Number(count), Number(sum)],
    ]),
  )
  assert.deepEqual(actual, expected)
}

async function verifyPreview(state, fixture) {
  const { page, field, button, grid, select, preview, launch } = state
  const [first, second] = scope(fixture)
  assert.deepEqual(await preview(), {
    kind: 'report',
    sources: [
      { schema: first, table: 'report_orders' },
      { schema: second, table: 'report_matches' },
    ],
    joins: [
      {
        kind: 'left',
        left: { source: 0, column: 'customer_id' },
        right: { source: 1, column: 'customer_id' },
      },
    ],
    fields: [
      { kind: 'day', field: { source: 0, column: 'day' } },
      { kind: 'count', field: { source: 0, column: 'id' } },
      { kind: 'sum', field: { source: 0, column: 'amount' } },
    ],
    filters: [],
    limit: 100,
  })
  await verifyRows(grid, { '2025-01-01': [4, 20], '2025-01-02': [2, 25.5], NULL: [1, 3] })
  await button('Add report filter').click()
  await select('Filter 1 source', '0')
  await select('Filter 1 column', 'id')
  await select('Filter 1 operator', 'gte')
  await field('Filter 1 value').fill('3')
  const filtered = await preview()
  assert.deepEqual(filtered.filters, [
    { field: { source: 0, column: 'id' }, op: 'gte', value: '3' },
  ])
  await verifyRows(grid, { '2025-01-02': [2, 25.5], NULL: [1, 3] })
  await button('Remove filter 1').click()
  await field('Report row limit').fill('2')
  await preview()
  await page.getByText(/Result truncated/).waitFor()
  assert.equal(await grid.locator('tbody tr').count(), 2)
  await field('Report row limit').fill('100')
  await holdReport(fixture, async (wait) => {
    await launch()
    await wait()
    assert.equal(await grid.count(), 0)
    const [response] = await Promise.all([
      page.waitForResponse((result) => result.url().endsWith('/' + fixture.engine + '/cancel')),
      button('Cancel report').click(),
    ])
    assert.equal(response.status(), 204)
    await page.getByText('Report cancelled.', { exact: true }).waitFor()
    assert.equal(await grid.count(), 0)
    await wait(0)
  })
}

export async function reportScreen(screen, fixture) {
  const state = controls(screen, fixture)
  const { page, field, button, choose, grid, load, launch } = state
  await choose(fixture.engine)
  await button('Read data').click()
  const mode = page.getByRole('combobox', { name: 'Read mode' })
  await mode.selectOption('report')
  await prepare(state, fixture)
  await verifyPreview(state, fixture)
  grantAmount(fixture, false)
  try {
    await launch()
    await page.getByText(/Access denied/).waitFor()
    assert.equal(await grid.count(), 0)
    assert.equal(Object.hasOwn(await load(1), 'amount'), false)
    assert.ok(await button('Preview report').isDisabled())
  } finally {
    grantAmount(fixture, true)
  }
  await field('Source 1 table').fill('unknown_report_relation')
  assert.equal(await page.getByRole('region', { name: 'Source 1 authorized fields' }).count(), 0)
  assert.equal(await grid.count(), 0)
  assert.ok(await button('Preview report').isDisabled())
  await page.setViewportSize({ width: 375, height: 820 })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await page.setViewportSize({ width: 1150, height: 860 })
  await mode.selectOption('catalog')
  await mode.selectOption('report')
  assert.equal(await field('Source 1 table').inputValue(), '')
  assert.equal(await field('Temporary password').inputValue(), '')
  assert.equal(await grid.count(), 0)
  console.log(
    fixture.engine +
      ' report builder, authorized joins, grouped fields, filters, cancellation and reset passed.',
  )
}
