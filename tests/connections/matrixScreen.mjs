import assert from 'node:assert/strict'
export async function matrixScreen({ page, field, button, choose }, fixtures, viewer) {
  const matrix = page.getByRole('region', { name: 'Permission matrix', exact: true })
  const evidence = page.getByRole('region', { name: 'Permission evidence' })
  const open = async (engine) => {
    await choose(engine)
    await page.getByRole('tab', { name: 'Permissions', exact: true }).click()
    await page.getByText('Compare permissions', { exact: true }).click()
    assert.equal(await matrix.count(), 0)
  }
  await open('postgresql')
  const pg = fixtures.find((f) => f.engine === 'postgresql')
  await field('Comparison database').fill(pg.database)
  await field('Comparison schema').fill('app_data')
  await field('Comparison table').fill('items')
  await field('Comparison sequence (optional)').fill('items_id_seq')
  await button('Add login').click()
  await button('Add login').click()
  for (const [index, name] of [
    'matrix_reader',
    'app_runtime',
    'crowded',
    'app_migration',
  ].entries())
    await field('Login ' + (1 + index)).fill(name)
  await button('Compare logins').click()
  await matrix.getByText('Read', { exact: true }).waitFor()
  await button('matrix_reader · Table UPDATE · Allowed').click()
  await evidence.getByText('Inherited', { exact: true }).waitFor()
  await button('matrix_reader · Create schema · Denied').click()
  await evidence.getByText(/SET ROLE only/).waitFor()
  await button('crowded · Table SELECT · Unknown').click()
  await evidence.getByText('Inspection budget exceeded', { exact: true }).waitFor()
  await button('Next logins').click()
  assert.equal(await evidence.count(), 0)
  await matrix.getByText('app_migration', { exact: true }).waitFor()
  await button('Previous logins').click()
  await button('matrix_reader · Table UPDATE · Allowed').click()
  await page.setViewportSize({ width: 375, height: 820 })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  assert.ok(
    await matrix.locator('.matrix-scroll').evaluate((el) => {
      const buttons = Array.from(el.querySelectorAll('button'))
      return (
        el.scrollWidth > el.clientWidth &&
        buttons.every((b) => b.offsetWidth >= 75 && b.offsetHeight < 60)
      )
    }),
  )
  await page.setViewportSize({ width: 1150, height: 860 })
  const link = button('Open single-action check')
  if (viewer) {
    assert.equal(await link.count(), 0)
    assert.equal(await button('Confirm operation').count(), 0)
    assert.equal(await button('Check action').count(), 0)
  } else {
    await link.click()
    assert.equal(await field('Target login').inputValue(), 'matrix_reader')
    assert.equal(await field('Target schema').inputValue(), 'app_data')
    assert.equal(await field('Target table').inputValue(), 'items')
    assert.equal(
      await page.getByRole('combobox', { name: 'Database action', exact: true }).inputValue(),
      'update',
    )
    await button('Check action').click()
    await page
      .getByRole('region', { name: 'Action result' })
      .getByText('Allowed', { exact: true })
      .waitFor()
  }
  await field('Login 1').fill('different')
  assert.equal(await matrix.count(), 0)
  await open('mysql')
  await field('Comparison database').fill('access_demo')
  await field('Comparison table').fill('orders')
  await field('Login 1').fill('action_case')
  await field('Host 1').fill('%')
  await field('Login 2').fill('action_case')
  await field('Host 2').fill('localhost')
  if (viewer) await page.clock.install()
  await button('Compare logins').click()
  await button('action_case · % · Table SELECT · Allowed').click()
  await button('action_case · localhost · Table SELECT · Denied').click()
  await evidence.getByText('Missing · Table SELECT').waitFor()
  if (viewer) {
    await page.clock.fastForward(61000)
    await page.getByText(/Snapshot expired/).waitFor()
    assert.equal(await matrix.count(), 0)
    await button('Refresh comparison').click()
    await matrix.waitFor()
  }
  console.log(
    'Permission matrix paging, exact hosts and ' +
      (viewer ? 'viewer expiry' : 'action handoff') +
      ' passed.',
  )
}
