import assert from 'node:assert/strict'
import { redacted } from '../identity/fixture.mjs'

export async function inspectScreen({ page, field, button, choose }, fixtures) {
  for (const { engine, user, database, password } of fixtures) {
    const open = async (name) => {
      await field('Temporary password').fill(password)
      const [response] = await Promise.all([
        page.waitForResponse('**/workspace/' + engine + '/read'),
        button(name).click(),
      ])
      assert.equal(response.status(), 200)
      redacted(await response.text())
      assert.equal(await field('Temporary password').inputValue(), '')
      return response.json()
    }
    await choose(engine)
    await page.getByRole('tab', { name: 'Relationships', exact: true }).click()
    await field('Database').fill(database)
    await field('Database login').fill(user)
    if (engine === 'mysql') await field('Account host').fill('%')
    await field('Table').fill('route map')
    await open('Run read')
    const panel = page.getByRole('region', { name: 'Object details' })
    await panel.getByText(/Some outgoing foreign keys are unavailable/).waitFor()
    assert.doesNotMatch(await panel.innerText(), /private_no|withheld|never_return_literal/)
    await page.setViewportSize({ width: 375, height: 810 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    await page.setViewportSize({ width: 1150, height: 860 })
    for (const [name, source, city] of [
      ['depart', 'from no', 'North'],
      ['arrive', 'to_no', 'West'],
    ]) {
      const row = panel.getByRole('row').filter({ hasText: name })
      assert.deepEqual(await row.locator('.mapping bdi').allTextContents(), [
        'area',
        'zone',
        source,
        'city no',
      ])
      const result = await open('Show referenced rows for ' + name)
      assert.deepEqual(
        result.rows.map((r) => r[2]),
        [city],
      )
      await page.getByRole('cell', { name: city, exact: true }).waitFor()
      assert.equal(await button('Next page').isDisabled(), true)
      await open('Back to inspection')
      await panel.waitFor()
    }
    await field('Table').fill('activity_view')
    assert.equal(await panel.count(), 0)
    await open('Run read')
    await panel.getByText('Definition hidden').waitFor()
    await panel.getByText('No outgoing foreign keys reported.').waitFor()
    await choose(engine === 'mysql' ? 'postgresql' : 'mysql')
    assert.equal(await panel.count(), 0)
    console.log(engine + ' relationship mappings, filtered grids, view details and reset passed.')
  }
}
