import assert from 'node:assert/strict'
import { redacted } from '../identity/fixture.mjs'

export async function searchScreen({ page, field, button, choose }, fixtures) {
  for (const { engine, database, user, password } of fixtures) {
    const grid = page.locator('.windowed')
    const edit = () => page.locator('.read-filters summary').click()
    const select = (name, label) =>
      page.getByRole('combobox', { name, exact: true }).selectOption({ label })
    const read = async (name) => {
      await field('Temporary password').fill(password)
      const [result] = await Promise.all([
        page.waitForResponse('**/workspace/' + engine + '/read'),
        button(name).click(),
      ])
      assert.equal(result.status(), 200)
      redacted(await result.text())
      await grid.waitFor()
      assert.equal(await field('Temporary password').inputValue(), '')
      return result.json()
    }
    await choose(engine)
    await button('Read data').click()
    await field('Database').fill(database)
    await field('Database login').fill(user)
    if (engine === 'mysql') await field('Account host').fill('%')
    await select('Read mode', 'Browse rows')
    await field('Table').fill('activity')
    await field('Row limit').fill('1')
    const first = await read('Run read')
    assert.ok(first.page.more && first.search.stable)
    await read('Next page')
    assert.equal(await field('Offset').inputValue(), '1')
    await edit()
    await button('Add filter').click()
    assert.equal(await field('Offset').inputValue(), '0')
    assert.equal(await grid.count(), 0)
    await select('Filter 1', 'exercise')
    assert.equal(
      await page.locator('.filter-editor option').filter({ hasText: 'temporary_flag' }).count(),
      0,
    )
    await field('Value 1').fill('run')
    await button('Add filter').click()
    await select('Filter 2', 'started_at')
    await select('Operator 2', 'On day (UTC)')
    await field('Value 2').fill('2024-02-29')
    await button('Add sort').click()
    await select('Sort 1', 'score')
    await select('Direction 1', 'Descending')
    await page.setViewportSize({ width: 375, height: 810 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    await page.setViewportSize({ width: 1150, height: 860 })
    const sorted = await read('Apply filters')
    assert.deepEqual(sorted.rows[0].slice(0, 3), ['2', '3', 'run'])
    assert.deepEqual(sorted.search.order, ['score DESC', 'team ASC', 'seq ASC'])
    await page.getByText(/Next by cursor/).waitFor()
    const [sent, last] = await Promise.all([
      page.waitForRequest('**/workspace/' + engine + '/read'),
      read('Next page'),
    ])
    const op = sent.postDataJSON().operation
    assert.deepEqual(op.criteria.after, sorted.search.after)
    assert.ok(op.criteria.after.length === 3)
    assert.deepEqual(last.rows[0].slice(0, 3), ['1', '2', 'run'])
    assert.ok(await button('Next page').isDisabled())
    assert.deepEqual((await read('Previous page')).rows, sorted.rows)
    await read('Next page')
    await edit()
    await field('Value 1').fill('walk')
    assert.equal(await field('Offset').inputValue(), '0')
    assert.equal(await grid.count(), 0)
    const walk = await read('Apply filters')
    assert.equal(walk.rows[0][2], 'walk')
    await edit()
    await button('Clear all').click()
    await button('Add filter').click()
    await select('Filter 1', 'score')
    await select('Operator 1', 'Between')
    await field('Value 1').fill('-9')
    await field('Through 1').fill('0')
    assert.equal((await read('Apply filters')).rows[0][2], '50%_done')
    await field('Table').fill('activity_view')
    assert.equal(await page.locator('.read-filters').count(), 0)
    const view = await read('Run read')
    assert.equal(view.search.stable, false)
    await page.getByText(/Row order can change/).waitFor()
    await field('Database login').fill('changed')
    assert.equal(await page.locator('.read-filters').count(), 0)
    await choose(engine === 'mysql' ? 'postgresql' : 'mysql')
    console.log(engine + ' activity filters, cursor navigation, keyless warning and reset passed.')
  }
}
