import assert from 'node:assert/strict'

export async function permissionsScreen({ page, field, button, choose }, fixture) {
  const open = async (engine) => {
    await choose(engine)
    await page.getByRole('tab', { name: 'Permissions', exact: true }).click()
  }
  await open('postgresql')
  const role = field('PostgreSQL role')
  const entry = (scope, privilege) =>
    page
      .getByRole('region', { name: scope + ' privileges' })
      .getByRole('row')
      .filter({
        has: page.getByRole('rowheader', { name: privilege, exact: true }),
      })
  const check = async (scope, privilege, now) => {
    const cell = entry(scope, privilege).getByRole('cell').first()
    await cell.waitFor()
    assert.equal(await cell.innerText(), now)
  }
  await role.fill('app_developer')
  await field('Database').fill(fixture.database)
  await field('Relation (optional)').fill('items')
  await button('Check privileges').click()
  await check('cluster', 'CREATEDB', 'No')
  await check('database', 'CREATE', 'No')
  await check('schema', 'CREATE', 'Yes')
  await role.fill('app_runtime')
  assert.equal(await page.locator('.pg-evidence').count(), 0)
  await field('Schema').fill('app_data')
  await field('Sequence (optional)').fill('items_id_seq')
  await button('Check privileges').click()
  await check('sequence', 'USAGE', 'Yes')
  await check('relation', 'INSERT', 'Yes')
  assert.match(await entry('database', 'CREATE').innerText(), /SET ROLE only/)
  await page.setViewportSize({ width: 375, height: 820 })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await page.setViewportSize({ width: 1150, height: 860 })
  await field('Schema').fill('missing_schema')
  await button('Check privileges').click()
  await page.getByText(/Partial inventory/).waitFor()
  assert.equal(await entry('relation', 'INSERT').count(), 0)
  await role.fill('crowded')
  await button('Check privileges').click()
  await page.getByText(/Unknown. The inventory exceeded/).waitFor()
  await open('mysql')
  assert.equal(await role.count(), 0)
  await open('postgresql')
  assert.equal(await role.inputValue(), '')
  await page.getByRole('tab', { name: 'Overview', exact: true }).click()
  console.log('PostgreSQL privilege evidence, narrow layout, partial inventory and resets passed.')
}
