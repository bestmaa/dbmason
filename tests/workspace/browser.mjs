import { treeScreen } from './tree.mjs'
import { readStates } from './states.mjs'
import { queryTabs } from './queryTabs.mjs'
import { reportScreen } from './reportScreen.mjs'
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
    const read = async () => {
      const route = '/' + engine + '/read'
      await field('Temporary password').fill(password)
      const [payload] = await Promise.all([
        page.waitForResponse((r) => r.url().endsWith(route)),
        button('Run read').click(),
      ])
      assert.equal(payload.status(), 200)
      assert.equal(payload.headers()['cache-control'], 'no-store')
      redacted(await payload.text())
      await page.locator('.read-grid').waitFor()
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
    await readStates({ page, field, button }, fixture)
    await mode.selectOption('query')
    await queryTabs({ page, field, button, choose }, fixture, fixtures)
    await reportScreen({ page, field, button, choose }, fixture)
    await choose(mysql ? 'postgresql' : 'mysql')
    assert.equal(await page.locator('.reader').count(), 0)
  }
  for (const fixture of fixtures) await treeScreen({ page, field, button, choose }, fixture)
  console.log('Browser catalog, browse, independent SQL tabs and identity reset passed.')
}
