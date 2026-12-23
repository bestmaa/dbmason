import { treeScreen } from './tree.mjs'
import assert from 'node:assert/strict'
import { redacted } from '../identity/fixture.mjs'
export async function readScreen({ page, field, button, choose }, fixtures) {
  for (const { engine, user, password, database } of fixtures) {
    const mysql = engine === 'mysql'
    await choose(engine)
    await button('Read data').click()
    await field('Database').fill(database)
    await field('Database login').fill(user)
    if (mysql) await field('Account host').fill('%')
    const mode = page.getByRole('combobox', { name: 'Read mode' })
    const read = async (expected = 200) => {
      await field('Temporary password').fill(password)
      const [payload] = await Promise.all([
        page.waitForResponse((r) => r.url().endsWith('/' + engine + '/read')),
        button('Run read').click(),
      ])
      assert.equal(payload.status(), expected)
      assert.equal(payload.headers()['cache-control'], 'no-store')
      if (expected === 200) {
        redacted(await payload.text())
        await page.locator('.read-grid').waitFor()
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
    // The client discards error bodies. Inspect the real upstream response before delivery.
    let failure
    await page.route(
      '**/workspace/' + engine + '/read',
      async (route) => {
        const response = await route.fetch()
        failure = await response.text()
        await route.fulfill({ response })
      },
      { times: 1 },
    )
    await read(403)
    redacted(failure)
    assert.deepEqual(JSON.parse(failure), { error: { code: 'FORBIDDEN' } })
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
  console.log('Browser catalog, browse, SQL and identity reset passed.')
}
