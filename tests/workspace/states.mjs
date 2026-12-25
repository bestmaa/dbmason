import assert from 'node:assert/strict'
import { redacted } from '../identity/fixture.mjs'
import { delayedRead } from './delayed.mjs'
import { localeSwitch } from './localeShell.mjs'

export function seedStates(fixture, context) {
  const pg = fixture.engine === 'postgresql'
  const login = pg ? fixture.user : `'${fixture.user}'@'%'`
  const table = context.schema + '.empty_items'
  context.sql(`
    CREATE TABLE ${table}(id int PRIMARY KEY);
    GRANT SELECT(id) ON ${table} TO ${login};`)
  if (pg) {
    context.sql(`
      CREATE TABLE policy_items(id int PRIMARY KEY);
      INSERT INTO policy_items VALUES(73981);
      ALTER TABLE policy_items ENABLE ROW LEVEL SECURITY;
      CREATE POLICY no_rows ON policy_items USING (false);
      GRANT SELECT(id) ON policy_items TO ${login};`)
  }
}

export async function readStates({ page, field, button }, fixture) {
  const { engine, password, user } = fixture
  const endpoint = '**/workspace/' + engine + '/read'
  const grid = page.locator('.windowed')
  const alert = page.locator('.reader [role=alert]')
  const temporary = field('Temporary password')
  const locale = localeSwitch(page)
  const requests = []
  const observe = (request) => {
    if (!request.url().endsWith('/' + engine + '/read')) return
    const { password: secret, ...scope } = request.postDataJSON()
    assert.ok(secret === password)
    requests.push(scope)
  }
  const start = async (action) => {
    await temporary.fill(password)
    await button(action).click()
  }
  const read = async (action = 'Run read', status = 200) => {
    const [response] = await Promise.all([page.waitForResponse(endpoint), start(action)])
    assert.equal(response.status(), status)
    await button('Cancel read').waitFor({ state: 'hidden' })
    assert.equal(await temporary.inputValue(), '')
    // Chromium may discard the body when the reader rejects a denied response by status.
    if (response.ok()) redacted(await response.text())
  }
  const edit = async () => {
    await page.locator('.read-filters summary').click()
    await button('Add filter').click()
    await page
      .getByRole('combobox', { name: 'Filter 1', exact: true })
      .selectOption({ label: 'exercise' })
  }
  page.on('request', observe)
  try {
    await field('Table').fill('empty_items')
    await read()
    const empty = 'No rows are visible to this login.'
    await page.getByText(empty, { exact: true }).waitFor()
    assert.equal(await grid.count(), 0)
    await locale('hi')
    await page.getByText('इस लॉगिन को कोई पंक्ति दिखाई नहीं देती।', { exact: true }).waitFor()
    await locale('en')
    if (engine === 'postgresql') {
      await field('Table').fill('policy_items')
      await read()
      await page.getByText(empty, { exact: true }).waitFor()
      assert.doesNotMatch(await page.locator('.reader').innerText(), /73981|hidden rows/i)
      assert.equal(await grid.count(), 0)
    }

    await field('Table').fill('activity')
    await field('Row limit').fill('1')
    await read()
    await page.getByText(/Row limit reached/).waitFor()
    await edit()
    await field('Value 1').fill('no such exercise')
    await read('Apply filters')
    await page.getByText('No visible rows match these filters.', { exact: true }).waitFor()
    const beforeClear = requests.length
    await button('Clear filters').click()
    assert.equal(await grid.count(), 0)
    assert.equal(await field('Value 1').count(), 0)
    assert.equal(requests.length, beforeClear)
    await edit()
    await field('Value 1').fill('run')
    await read('Apply filters')
    await grid.waitFor()
    const beforeDrop = requests.length
    await page.route(endpoint, (route) => route.abort('connectionreset'), { times: 1 })
    await start('Next page')
    await page.getByText(/Connection interrupted/).waitFor()
    assert.equal(await grid.count(), 0)
    assert.equal(await temporary.inputValue(), '')
    assert.equal(requests.length, beforeDrop + 1)
    const dropped = requests.at(-1)
    assert.ok(dropped.operation.criteria.after.length > 0)
    assert.equal(dropped.operation.page.offset, 1)
    assert.deepEqual(dropped.operation.criteria.filters[0].values, ['run'])
    await locale('hi')
    await button('फिर से पढ़ें').waitFor()
    await locale('en')
    await read('Retry read')
    assert.equal(requests.length, beforeDrop + 2)
    assert.deepEqual(requests.at(-1), dropped)
    await grid.waitFor()

    await delayedRead(
      page,
      endpoint,
      () => start('Refresh page'),
      () => button('Cancel read').click(),
      {
        columns: ['id'],
        rows: [['obsolete']],
        truncated: false,
      },
    )
    await page.getByText('Read cancelled.', { exact: true }).waitFor()
    assert.equal(await grid.count(), 0)
    await read('Retry read')
    assert.deepEqual(requests.at(-1), dropped)
    await grid.waitFor()
    await field('Database login').fill('different_login')
    assert.equal(await grid.count(), 0)
    assert.equal(await field('Table').inputValue(), '')
    assert.equal(await page.locator('.read-filters').count(), 0)
    await field('Database login').fill(user)

    for (const table of ['hidden_parent', 'no_such_relation']) {
      await field('Table').fill(table)
      await read('Run read', 403)
      await alert.filter({ hasText: /Access denied.*missing or restricted/ }).waitFor()
      assert.ok(!(await alert.innerText()).includes(table))
      assert.equal(await grid.count(), 0)
      assert.equal(await button('Retry read').count(), 0)
    }
    await button('Change login').click()
    assert.equal(await field('Database login').inputValue(), '')
    assert.equal(await field('Table').inputValue(), '')
    assert.ok(await field('Database login').evaluate((el) => document.activeElement === el))
    assert.ok(requests.every((scope) => scope.user === user && scope.database === fixture.database))
    await field('Database login').fill(user)
    redacted(await page.locator('.reader').innerText())
  } finally {
    page.off('request', observe)
  }
  console.log(engine + ' empty, filtered, restricted, cancelled and scoped retry states passed.')
}
