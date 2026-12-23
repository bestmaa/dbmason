import { treeScreen } from './tree.mjs'
import { lock as mysqlLock } from '../mysql/readLock.mjs'
import { lock as postgresLock } from '../postgres/readLock.mjs'
import assert from 'node:assert/strict'
import { redacted } from '../identity/fixture.mjs'
export async function readScreen({ page, field, button, choose }, fixtures) {
  for (const fixture of fixtures) {
    const { engine, user, password, database } = fixture
    const mysql = engine === 'mysql'
    await choose(engine)
    await button('Read data').click()
    await field('Database').fill(database)
    await field('Database login').fill(user)
    if (mysql) await field('Account host').fill('%')
    const mode = page.getByRole('combobox', { name: 'Read mode' })
    const read = async (expected = 200) => {
      const streaming = (await mode.inputValue()) === 'query'
      const route = '/' + engine + (streaming ? '/stream' : '/read')
      await field('Temporary password').fill(password)
      const [payload] = await Promise.all([
        page.waitForResponse((r) => r.url().endsWith(route)),
        button('Run read').click(),
      ])
      assert.equal(payload.status(), streaming ? 200 : expected)
      assert.equal(payload.headers()['cache-control'], 'no-store')
      if (expected === 200) {
        const body = await payload.text()
        redacted(body)
        await page.locator('.read-grid').waitFor()
        if (streaming) {
          assert.match(payload.headers()['content-type'], /^application\/x-ndjson/)
          const events = body
            .trimEnd()
            .split('\n')
            .map((line) => JSON.parse(line))
          assert.equal(events[0].kind, 'job')
          assert.match(events[0].id, /^[0-9a-f]{32}$/)
          assert.equal(events[1].kind, 'columns')
          assert.equal(events.at(-1).kind, 'complete')
          await page.locator('.read-grid[aria-busy="false"]').waitFor()
        }
      } else {
        await page.getByText(/Access denied/).waitFor()
        assert.equal(await page.locator('.read-grid').count(), 0)
      }
      assert.equal(await field('Temporary password').inputValue(), '')
      redacted(await page.locator('main').innerText())
    }
    await read()
    assert.equal(
      await page.getByRole('cell', { name: 'read_items', exact: true }).count(),
      mysql ? 1 : 2,
    )
    await mode.selectOption('rows')
    await field('Table').fill('scoped_data')
    await read()
    const grid = page.locator('.read-grid')
    assert.deepEqual(await grid.locator('thead th').allTextContents(), ['Record', 'id'])
    assert.deepEqual(await grid.locator('tbody td').allTextContents(), ['View 1', '1'])
    assert.equal(await grid.getByRole('button', { name: 'Inspect row 1', exact: true }).count(), 1)
    await grid.evaluate((node) => {
      window.getSelection().selectAllChildren(node)
      document.addEventListener(
        'copy',
        (event) => {
          event.preventDefault()
          void navigator.clipboard.writeText(window.getSelection().toString())
        },
        { once: true },
      )
    })
    await page.keyboard.press('Control+c')
    const selected = await page.evaluate(async () => {
      window.getSelection().removeAllRanges()
      return navigator.clipboard.readText()
    })
    redacted(selected)
    assert.deepEqual(selected.trim().split(/\s+/), ['id', '1'])
    await field('Table').fill('read_items')
    await field('Row limit').fill('3')
    await read()
    assert.equal(await page.locator('.read-grid tbody tr').count(), 3)
    await mode.selectOption('query')
    await field('SQL').fill('SELECT notes FROM scoped_data')
    // Inspect the terminal error event from the real upstream stream.
    let failure
    await page.route(
      '**/workspace/' + engine + '/stream',
      async (route) => {
        const response = await route.fetch()
        failure = await response.text()
        await route.fulfill({ response })
      },
      { times: 1 },
    )
    await read(403)
    redacted(failure)
    assert.deepEqual(JSON.parse(failure.trimEnd().split('\n').at(-1)), {
      kind: 'error',
      code: '403',
    })
    await field('SQL').fill('SELECT id, label FROM read_items WHERE id = 19')
    await read()
    await page.getByRole('cell', { name: 'item_19' }).waitFor()
    await field('SQL').fill('SELECT id FROM read_items')
    const lock = mysql ? mysqlLock : postgresLock
    await lock(fixture, async (wait) => {
      await field('Temporary password').fill(password)
      await Promise.all([
        page.waitForResponse((r) => r.url().endsWith('/' + engine + '/stream')),
        button('Run read').click(),
      ])
      await wait()
      const [cancelled] = await Promise.all([
        page.waitForResponse((r) => r.url().endsWith('/' + engine + '/cancel')),
        button('Cancel read').click(),
      ])
      assert.equal(cancelled.status(), 204)
      await page.getByText('Query cancelled.', { exact: true }).waitFor()
      assert.equal(await page.locator('.read-grid').count(), 0)
      assert.equal(await field('Temporary password').inputValue(), '')
    })
    await page.route(
      '**/workspace/' + engine + '/stream',
      (route) =>
        route.fulfill({
          contentType: 'application/x-ndjson',
          body: [
            { kind: 'job', id: '1'.repeat(32) },
            { kind: 'columns', columns: ['id'] },
            { kind: 'rows', rows: [['incomplete']] },
          ]
            .map((event) => JSON.stringify(event) + '\n')
            .join(''),
        }),
      { times: 1 },
    )
    await field('Temporary password').fill(password)
    await button('Run read').click()
    await page
      .getByText('Query stream ended before completion. Read again.', { exact: true })
      .waitFor()
    assert.equal(await page.locator('.read-grid').count(), 0)
    await field('SQL').fill('SELECT id, label FROM read_items WHERE id = 19')
    await read()
    await page.getByRole('cell', { name: 'item_19' }).waitFor()
    await field('Database login').fill('other')
    assert.equal(await field('SQL').inputValue(), '')
    assert.ok(!(await page.locator('main').innerText()).includes('item_19'))
    await field('Temporary password').fill(password)
    await field('Database login').fill(user)
    assert.equal(await field('Temporary password').inputValue(), '')
    assert.equal(await page.locator('.read-grid').count(), 0)
    await choose(mysql ? 'postgresql' : 'mysql')
    assert.equal(await page.locator('.reader').count(), 0)
  }
  for (const fixture of fixtures) await treeScreen({ page, field, button, choose }, fixture)
  console.log('Browser catalog, browse, streamed SQL, cancellation and identity reset passed.')
}
