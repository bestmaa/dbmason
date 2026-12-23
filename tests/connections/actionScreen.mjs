import assert from 'node:assert/strict'
import { redacted } from '../identity/fixture.mjs'

export async function actionScreen({ page, field, button, choose }, fixtures) {
  const open = async (engine) => {
    await choose(engine)
    await page.getByRole('tab', { name: 'Permissions', exact: true }).click()
    await page.getByText('Check one action', { exact: true }).click()
  }
  const action = page.getByRole('combobox', { name: 'Database action', exact: true })
  const result = page.getByRole('region', { name: 'Action result' })
  const run = async (expected, refresh = false) => {
    await button(refresh ? 'Refresh decision' : 'Check action').click()
    await result.locator('[data-result="' + expected + '"]').waitFor()
    assert.ok(Date.parse(await result.locator('time').getAttribute('datetime')) <= Date.now())
    const text = await result.innerText()
    assert.match(text, /Inspection allowed · Management unavailable/)
    assert.doesNotMatch(text, /root@|service_admin|external.invalid/)
    redacted(text)
  }
  await open('postgresql')
  const pg = fixtures.find((f) => f.engine === 'postgresql')
  await field('Target login').fill('app_developer')
  await field('Target database').fill(pg.database)
  await run('Allowed')
  await action.selectOption('connect')
  await run('Allowed')
  await action.selectOption('createTable')
  await run('Allowed')
  await action.selectOption('createSchema')
  await run('Denied')
  await result.getByText('Missing · database CREATE').waitFor()
  await action.selectOption('insertWithSequence')
  await field('Target login').fill('app_runtime')
  await field('Target schema').fill('app_data')
  await field('Target table').fill('items')
  await field('Target sequence').fill('items_id_seq')
  await run('Allowed')
  await field('Target sequence').fill('missing')
  assert.equal(await result.count(), 0)
  await run('Unknown')
  await result.getByText(/Sequence not visible/).waitFor()
  await page.setViewportSize({ width: 375, height: 820 })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await page.setViewportSize({ width: 1150, height: 860 })
  await open('mysql')
  assert.equal(await result.count(), 0)
  assert.equal(await field('Target login').inputValue(), '')
  assert.deepEqual(await action.locator('option').evaluateAll((list) => list.map((o) => o.value)), [
    'login',
    'createTable',
    'select',
    'insert',
    'update',
    'delete',
  ])
  await action.selectOption('select')
  await field('Target login').fill('action_case')
  await field('Target database').fill('access_demo')
  await field('Target table').fill('orders')
  await field('Target host').fill('localhost')
  await run('Denied')
  await field('Target host').fill('%')
  await run('Allowed')
  const mysql = fixtures.find((f) => f.engine === 'mysql')
  const sql = (text) =>
    mysql.execute(
      ['sh', '-ec', 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql --user=root --batch -N'],
      text,
    )
  sql("REVOKE SELECT ON access_demo.orders FROM 'action_case'@'%'")
  try {
    await run('Denied', true)
    await result.getByText('Missing · Table SELECT').waitFor()
  } finally {
    sql("GRANT SELECT ON access_demo.orders TO 'action_case'@'%'")
  }
  await run('Allowed', true)
  console.log('Action choices, application boundaries, operator checks and live refresh passed.')
}
