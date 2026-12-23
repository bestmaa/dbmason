import assert from 'node:assert/strict'
import { queryLibraryScreen } from './queryLibraryScreen.mjs'
import { randomBytes } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import { lock as mysqlLock } from '../mysql/readLock.mjs'
import { lock as postgresLock } from '../postgres/readLock.mjs'
import { credentials } from '../identity/client.mjs'
import { password as accountPassword, protect, redacted } from '../identity/fixture.mjs'

const originalQuery = 'SELECT id, label FROM read_items WHERE id = 19'
const peerQuery = 'SELECT id FROM read_items'
const terminal = (code) => ({ kind: 'error', code })
const lines = (events) => events.map((event) => JSON.stringify(event) + '\n').join('')

function postgres(fixture, database, statement) {
  return fixture.execute(
    ['psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-U', fixture.username, '-d', database],
    statement,
  )
}

function mysql(fixture, statement) {
  return fixture.execute(
    ['sh', '-ec', 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql --user=root --batch -N'],
    statement,
  )
}

function seedPeer(fixture) {
  const pg = fixture.engine === 'postgresql'
  const database = pg ? 'tree_probe' : 'treepeer'
  const user = 'query_peer_' + randomBytes(5).toString('hex')
  const password = randomBytes(24).toString('hex')
  protect(password)
  if (pg) {
    // Seed after the explorer's no-connections assertion against this database.
    postgres(
      fixture,
      database,
      `CREATE ROLE ${user} LOGIN PASSWORD '${password}';
       CREATE TABLE read_items(id int); INSERT INTO read_items VALUES(731);
       GRANT CONNECT ON DATABASE tree_probe TO ${user};
       GRANT USAGE ON SCHEMA public TO ${user};
       GRANT SELECT(id) ON TABLE read_items TO ${user};`,
    )
  } else {
    mysql(
      fixture,
      `CREATE USER '${user}'@'%' IDENTIFIED BY '${password}';
      GRANT SELECT(id) ON treepeer.read_items TO '${user}'@'%';`,
    )
  }
  const sockets = () =>
    pg
      ? postgres(fixture, database, `SELECT count(*) FROM pg_stat_activity WHERE usename='${user}'`)
      : mysql(fixture, `SELECT count(*) FROM information_schema.processlist WHERE USER='${user}'`)
  const remove = () =>
    pg
      ? postgres(
          fixture,
          database,
          `DROP TABLE read_items;
        REVOKE USAGE ON SCHEMA public FROM ${user};
        REVOKE CONNECT ON DATABASE tree_probe FROM ${user}; DROP ROLE ${user};`,
        )
      : mysql(fixture, `DROP USER '${user}'@'%';`)
  return { database, user, password, sockets, remove }
}

function changeLabel(fixture, grant) {
  const action = grant ? 'GRANT SELECT(label) ON ' : 'REVOKE SELECT(label) ON '
  const direction = grant ? ' TO ' : ' FROM '
  if (fixture.engine === 'postgresql') {
    return postgres(
      fixture,
      fixture.database,
      action + 'public.read_items' + direction + fixture.user,
    )
  }
  mysql(
    fixture,
    action + fixture.database + '.read_items' + direction + "'" + fixture.user + "'@'%'",
  )
}

function queryScreen(screen, fixture) {
  const { page, field, button } = screen
  const { engine, password } = fixture
  const pg = engine === 'postgresql'
  const tabs = page.getByRole('tablist', { name: 'SQL queries' })
  const tab = (number) => tabs.getByRole('tab', { name: new RegExp('^Query ' + number + '\\b') })
  const grid = page.locator('.read-grid')
  const complete = () => page.locator('.read-grid[aria-busy="false"]').waitFor()
  const emptyPassword = async () => assert.equal(await field('Temporary password').inputValue(), '')
  const rows = async (expected) => {
    await complete()
    assert.deepEqual(await grid.locator('tbody td').allTextContents(), expected)
  }
  const match = (kind) => (response) => response.url().endsWith('/' + engine + '/' + kind)
  const launch = async (activate = () => button('Run query').click(), loginPassword = password) => {
    await field('Temporary password').fill(loginPassword)
    const [response] = await Promise.all([page.waitForResponse(match('stream')), activate()])
    assert.equal(response.status(), 200)
    assert.equal(response.headers()['cache-control'], 'no-store')
    assert.match(response.headers()['content-type'], /^application\/x-ndjson/)
    await emptyPassword()
  }
  const run = async (sql, loginPassword = password) => {
    if (sql !== undefined) await field('SQL').fill(sql)
    await launch(undefined, loginPassword)
    await complete()
    redacted(await page.locator('main').innerText())
  }
  const denied = async (sql, code, message) => {
    await field('SQL').fill(sql)
    // The upstream terminal event is authoritative. The browser must also clear the result.
    let last
    await page.route(
      '**/workspace/' + engine + '/stream',
      async (route) => {
        const response = await route.fetch()
        const data = await response.text()
        redacted(data)
        last = JSON.parse(data.trimEnd().split('\n').at(-1))
        await route.fulfill({ response })
      },
      { times: 1 },
    )
    await launch()
    await page.getByText(message).waitFor()
    assert.equal(await grid.count(), 0)
    assert.deepEqual(last, terminal(code))
    await emptyPassword()
  }
  const cancel = async () => {
    const [response] = await Promise.all([
      page.waitForResponse(match('cancel')),
      button('Cancel query').click(),
    ])
    assert.equal(response.status(), 204)
    await page.getByText('Query cancelled.', { exact: true }).waitFor()
    assert.equal(await grid.count(), 0)
    await emptyPassword()
  }
  const target = async (selected) => {
    await field('Database').fill(selected.database)
    await field('Database login').fill(selected.user)
    if (!pg) await field('Account host').fill('%')
    assert.ok(await button('Run query').isDisabled())
    await button('Use target').click()
  }
  const suggestions = async (relation, expected, selected = fixture) => {
    const schema = pg ? 'public' : selected.database
    if (pg) await field('Completion schema').fill(schema)
    await field('Find relations').fill(relation)
    await field('Temporary password').fill(selected.password)
    const [response] = await Promise.all([
      page.waitForResponse(match('read')),
      button('Load suggestions').click(),
    ])
    assert.equal(response.status(), 200)
    assert.equal(response.headers()['cache-control'], 'no-store')
    const request = response.request().postDataJSON()
    assert.equal(request.database, selected.database)
    assert.equal(request.user, selected.user)
    const payload = await response.json()
    redacted(JSON.stringify(payload))
    assert.deepEqual(payload.columns, ['schema', 'table', 'column'])
    assert.deepEqual(
      payload.rows,
      expected.map((column) => [schema, relation, column]),
    )
    await emptyPassword()
    const panel = page.getByRole('region', { name: 'Permitted suggestions' })
    await panel.getByRole('button', { name: schema + '.' + relation, exact: true }).waitFor()
    for (const column of expected) {
      await panel.getByRole('button', { name: column, exact: true }).waitFor()
    }
    for (const column of ['notes', 'password_hash', 'private_note', 'api_token']) {
      assert.equal(await panel.getByRole('button', { name: column, exact: true }).count(), 0)
    }
    return panel
  }
  return {
    ...screen,
    tab,
    tabs,
    grid,
    launch,
    run,
    rows,
    denied,
    cancel,
    target,
    suggestions,
    complete,
    emptyPassword,
  }
}

async function formatsAndPermissions(screen, fixture) {
  const { page, field, button, grid, run, rows, denied, suggestions, emptyPassword } = screen
  await denied('SELECT notes FROM scoped_data', '403', /Access denied/)
  await denied('UPDATE read_items SET id=0', '400', /Check the fields/)
  await field('SQL').fill(originalQuery.toLowerCase())
  await button('Format SQL').click()
  assert.equal((await field('SQL').inputValue()).replace(/\s+/g, ' ').trim(), originalQuery)
  await page
    .locator('.sql-editor-surface pre .sql-keyword')
    .filter({ hasText: /^SELECT$/ })
    .waitFor()
  await run()
  await rows(['19', 'item_19'])
  await page
    .getByRole('status')
    .filter({ hasText: /1 rows.*\d+ ms/ })
    .waitFor()
  await button('Clear results').click()
  assert.equal(await grid.count(), 0)
  assert.match(await field('SQL').inputValue(), /read_items/)

  await field('SQL').fill('SELECT ')
  const scoped = await suggestions('scoped_data', ['id'])
  await field('SQL').press('End')
  await scoped.getByRole('button', { name: 'id', exact: true }).click()
  assert.match(await field('SQL').inputValue(), /^SELECT\s+id/)
  await page.waitForFunction(() => document.activeElement?.matches('textarea[name="sql"]'))

  await field('SQL').fill('SELECT ')
  await field('SQL').press('End')
  const suggestion = await scoped.getByRole('button', { name: 'id', exact: true }).elementHandle()
  const searchInput = await field('Find relations').elementHandle()
  assert.ok(suggestion && searchInput)
  await page.evaluate(
    ({ suggestion, searchInput }) => {
      suggestion.focus()
      suggestion.click()
      searchInput.focus()
    },
    { suggestion, searchInput },
  )
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )
  assert.ok(await field('Find relations').evaluate((input) => input === document.activeElement))
  assert.match(await field('SQL').inputValue(), /^SELECT\s+id/)

  const invalidPassword = randomBytes(24).toString('hex')
  protect(invalidPassword)
  await field('Find relations').fill('read_items')
  await field('Temporary password').fill(invalidPassword)
  assert.ok((await field('Temporary password').inputValue()) === invalidPassword)
  const [refused] = await Promise.all([
    page.waitForResponse((response) => response.url().endsWith('/' + fixture.engine + '/read')),
    button('Load suggestions').click(),
  ])
  assert.equal(refused.status(), 502)
  await page.getByText(/Could not read from this server/).waitFor()
  await emptyPassword()
  assert.equal(await page.getByRole('region', { name: 'Permitted suggestions' }).count(), 0)

  await suggestions('read_items', ['id', 'label'])
  changeLabel(fixture, false)
  try {
    const current = await suggestions('read_items', ['id'])
    await current.getByRole('button', { name: 'label', exact: true }).waitFor({ state: 'hidden' })
    await denied('SELECT label FROM read_items WHERE id = 19', '403', /Access denied/)
  } finally {
    changeLabel(fixture, true)
  }
  await run('SELECT id FROM read_items ORDER BY id')
  await page.getByText(/Result truncated/).waitFor()
  assert.equal(await grid.locator('tbody tr').count(), 200)
  await field('Row limit').fill('3')
  await button('Apply row limit').click()
  assert.match(await field('SQL').inputValue(), /LIMIT\s+3\s*;?$/i)
  await run()
  await rows(['1', '2', '3'])
  await field('Row limit').fill('200')
}

async function engineTimeoutAndIncomplete(screen, fixture) {
  const { page, field, button, grid, launch, emptyPassword } = screen
  const lock = fixture.engine === 'mysql' ? mysqlLock : postgresLock
  await field('SQL').fill(peerQuery)
  await lock(fixture, async (wait) => {
    await launch()
    await wait()
    await page.getByText(/Read timed out/).waitFor()
    assert.equal(await grid.count(), 0)
    await wait(0)
    await emptyPassword()
  })
  await page.route(
    '**/workspace/' + fixture.engine + '/stream',
    (route) =>
      route.fulfill({
        contentType: 'application/x-ndjson',
        body: lines([
          { kind: 'job', id: '1'.repeat(32) },
          { kind: 'columns', columns: ['id'] },
          { kind: 'rows', rows: [['incomplete']] },
        ]),
      }),
    { times: 1 },
  )
  await field('Temporary password').fill(fixture.password)
  await button('Run query').click()
  await page
    .getByText('Query stream ended before completion. Read again.', { exact: true })
    .waitFor()
  assert.equal(await grid.count(), 0)
  await emptyPassword()
}

async function independent(screen, fixture, peer) {
  const { page, field, button, tab, tabs, run, rows, target, launch, cancel, emptyPassword } =
    screen
  await run(originalQuery)
  await rows(['19', 'item_19'])
  await field('Temporary password').fill(fixture.password)
  await button('New query tab').click()
  assert.equal(await tabs.getByRole('tab').count(), 2)
  await emptyPassword()
  await target(peer)
  await screen.suggestions('read_items', ['id'], peer)
  await run(peerQuery, peer.password)
  await rows(['731'])
  const peerLabel = await tab(2).innerText()
  assert.ok(peerLabel.includes(peer.database) && peerLabel.includes(peer.user))
  await field('Temporary password').fill(peer.password)
  await tab(1).click()
  await emptyPassword()
  assert.equal(await field('Database').inputValue(), fixture.database)
  assert.equal(await field('SQL').inputValue(), originalQuery)
  await rows(['19', 'item_19'])
  assert.ok((await tab(1).innerText()).includes(fixture.database))

  // Tab 1 stays blocked on the real database while a new query starts in tab 2.
  const lock = fixture.engine === 'mysql' ? mysqlLock : postgresLock
  await field('SQL').fill(peerQuery)
  await lock(fixture, async (wait) => {
    await launch()
    await wait()
    await tab(2).click()
    await emptyPassword()
    assert.equal(await field('SQL').inputValue(), peerQuery)
    await rows(['731'])
    await field('Temporary password').fill(peer.password)
    const [request] = await Promise.all([
      page.waitForRequest((request) => request.url().endsWith('/' + fixture.engine + '/stream')),
      button('Run query').click(),
    ])
    assert.equal(request.postDataJSON().database, peer.database)
    assert.equal(request.postDataJSON().user, peer.user)
    await tab(1).click()
    await button('Cancel query').waitFor()
    await cancel()
    await wait(0)
  })
  await tab(2).click()
  await emptyPassword()
  await rows(['731'])
  assert.equal(await field('Database').inputValue(), peer.database)
  assert.equal(await field('Database login').inputValue(), peer.user)
  await tab(1).click()
  await page.getByText('Query cancelled.', { exact: true }).waitFor()
}

async function staleRun(screen, fixture, peer) {
  const { page, field, button, tab, grid, run, rows, emptyPassword } = screen
  await tab(1).click()
  await field('SQL').fill(originalQuery)
  await field('Temporary password').fill(fixture.password)
  const match = '**/workspace/' + fixture.engine + '/stream'
  const { promise: intercepted, resolve: accept } = Promise.withResolvers()
  const hold = (route) => accept(route)
  await page.route(match, hold, { times: 1 })
  try {
    const [route] = await Promise.all([intercepted, button('Run query').click()])
    const failed = page.waitForEvent('requestfailed', (request) => request === route.request())
    await button('Cancel query').waitFor()
    await field('Temporary password').fill(fixture.password)
    await field('Database').fill(peer.database)
    await field('Database login').fill(peer.user)
    await emptyPassword()
    assert.equal(await field('SQL').inputValue(), originalQuery)
    assert.ok(await button('Run query').isDisabled())
    assert.equal(await grid.count(), 0)
    assert.equal(await page.getByRole('region', { name: 'Permitted suggestions' }).count(), 0)
    await button('Use target').click()
    await run(peerQuery, peer.password)
    await rows(['731'])
    await route.fulfill({
      contentType: 'application/x-ndjson',
      body: lines([
        { kind: 'job', id: '2'.repeat(32) },
        { kind: 'columns', columns: ['id'] },
        { kind: 'rows', rows: [['late_query_result']] },
        { kind: 'complete', truncated: false },
      ]),
    })
    await failed
    await rows(['731'])
    assert.ok(!(await page.locator('main').innerText()).includes('late_query_result'))
  } finally {
    await page.unroute(match, hold)
  }
}

async function keyboardAndSignOut(screen, fixture, peer) {
  const { page, field, button, choose, tab, tabs, rows, launch, complete, emptyPassword } = screen
  await page.setViewportSize({ width: 375, height: 820 })
  try {
    await tab(1).focus()
    for (const [key, selected] of [
      ['End', 2],
      ['ArrowLeft', 1],
      ['ArrowRight', 2],
      ['Home', 1],
    ]) {
      await page.keyboard.press(key)
      assert.equal(await tab(selected).getAttribute('aria-selected'), 'true')
      assert.ok(await tab(selected).evaluate((element) => document.activeElement === element))
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    await launch(() => button('Run query').press('Enter'), peer.password)
    await complete()
    await rows(['731'])
    await tab(2).click()
    await button('New query tab').click()
    assert.equal(await tabs.getByRole('tab').count(), 3)
    await button('Close query tab').click()
    assert.equal(await tabs.getByRole('tab').count(), 2)
    await tab(2).click()
    await rows(['731'])
    const unsaved = 'SELECT id FROM read_items WHERE id = 673101'
    const inactive = 'SELECT id FROM read_items WHERE id = 673102'
    await field('SQL').fill(inactive)
    await field('Temporary password').fill(peer.password)
    await tab(1).click()
    await emptyPassword()
    await field('SQL').fill(unsaved)
    await field('Temporary password').fill(peer.password)
    await button('My account').click()
    assert.equal(await tabs.count(), 0)
    assert.equal(await page.locator('.read-grid').count(), 0)
    await button('Sign out').click()
    await field('Email').waitFor()
    assert.equal(await tabs.count(), 0)
    assert.equal(await page.locator('.read-grid').count(), 0)
    assert.ok(
      await page.evaluate(
        ({ queries, passwords }) =>
          [localStorage, sessionStorage].every((store) => {
            for (let index = 0; index < store.length; index++) {
              const key = store.key(index) ?? ''
              const value = key + '\n' + (store.getItem(key) ?? '')
              if (
                queries.some((query) => value.includes(query)) ||
                passwords.some((password) => value.includes(password))
              )
                return false
            }
            return true
          }),
        { queries: [unsaved, inactive], passwords: [fixture.password, peer.password] },
      ),
    )
    await field('Email').fill(credentials(3).email)
    await field('Password').fill(accountPassword)
    await button('Sign in').click()
    await button('Saved connections').click()
    await choose(fixture.engine)
    await button('Read data').click()
    await page.getByRole('combobox', { name: 'Read mode' }).selectOption('query')
    assert.equal(await tabs.getByRole('tab').count(), 1)
    assert.equal(await field('SQL').inputValue(), '')
    assert.equal(await field('Database login').inputValue(), '')
    await emptyPassword()
    assert.equal(await page.locator('.read-grid').count(), 0)
  } finally {
    await page.setViewportSize({ width: 1150, height: 860 })
  }
}

export async function queryTabs(screen, fixture, fixtures) {
  const state = queryScreen(screen, fixture)
  const peer = seedPeer(fixture)
  try {
    assert.equal(await state.field('Database').inputValue(), fixture.database)
    assert.equal(await state.field('Database login').inputValue(), fixture.user)
    assert.ok(await state.button('Run query').isDisabled())
    await state.button('Use target').click()
    await formatsAndPermissions(state, fixture)
    await engineTimeoutAndIncomplete(state, fixture)
    await independent(state, fixture, peer)
    await staleRun(state, fixture, peer)
    await keyboardAndSignOut(state, fixture, peer)
    await queryLibraryScreen(
      screen,
      fixture,
      fixtures.find((item) => item.engine !== fixture.engine),
    )
  } finally {
    try {
      if (await state.tabs.count()) {
        await state.page.getByRole('combobox', { name: 'Read mode' }).selectOption('catalog')
      }
      for (let i = 0; i < 40 && peer.sockets() !== '0'; i++) await delay(25)
      assert.equal(peer.sockets(), '0', 'Peer query sockets must close before fixture removal')
    } finally {
      peer.remove()
    }
  }
  console.log(
    fixture.engine +
      ' independent tabs, completion, timeout, cancellation, keyboard and reset passed.',
  )
}
