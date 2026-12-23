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
    const read = async () => {
      await field('Temporary password').fill(password)
      await button('Run read').click()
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
    await field('Table').fill('read_items')
    await field('Row limit').fill('3')
    await read()
    assert.equal(await page.locator('.read-grid tbody tr').count(), 3)
    await mode.selectOption('query')
    await field('SQL').fill('SELECT id, label FROM read_items WHERE id = 19')
    await read()
    await page.getByRole('cell', { name: 'item_19' }).waitFor()
    await field('Temporary password').fill(password)
    await field('Database login').fill('other')
    assert.equal(await field('Temporary password').inputValue(), '')
    assert.equal(await page.locator('.read-grid').count(), 0)
    await choose(mysql ? 'postgresql' : 'mysql')
    assert.equal(await page.locator('.reader').count(), 0)
  }
  for (const fixture of fixtures) await treeScreen({ page, field, button, choose }, fixture)
  console.log('Browser catalog, browse, SQL and identity reset passed.')
}
