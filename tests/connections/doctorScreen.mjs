import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { protect, redacted } from '../identity/fixture.mjs'
import { account, dbName, sequence } from './doctorFixture.mjs'
export async function doctorScreen({ page, choose }, fixtures) {
  const bad = randomUUID()
  protect(bad)
  const errors = []
  const collect = (e) => errors.push(e.message)
  page.on('pageerror', collect)
  const panel = page.locator('details.doctor')
  const field = (name) => panel.getByLabel(name, { exact: true })
  const button = (name) => panel.getByRole('button', { name, exact: true })
  const result = panel.getByRole('region', { name: 'Connection report' })
  const row = (name) =>
    result.getByRole('listitem').filter({ has: page.getByText(name, { exact: true }) })
  const check = async (name, status) =>
    row(name)
      .locator('b[data-status="' + status + '"]')
      .waitFor()
  async function copy() {
    await button('Copy redacted report').click()
    await panel.getByText('Redacted report copied.').waitFor()
    const report = await page.evaluate(() => navigator.clipboard.readText())
    redacted(report)
    assert.doesNotMatch(
      report,
      /startup_|localhost|127\.0\.0\.1|dbmason_test|select current_user|authentication failed|access denied for user|postgres:\/\/|mysql:\/\//i,
    )
    return report
  }
  for (const f of fixtures) {
    const pg = f.engine === 'postgresql'
    await choose(f.engine)
    await page.getByRole('tab', { name: 'Overview', exact: true }).click()
    assert.equal(await result.count(), 0)
    await panel.locator('summary').click()
    await field('Database to check').fill(dbName)
    await panel.getByRole('combobox', { name: 'Check as' }).selectOption('application')
    await field('Application user').fill(account)
    if (pg) await field('Sequence to check (optional)').fill(sequence)
    else await field('Expected account host').fill('localhost')
    const run = async (password) => {
      await field('Application password').fill(password)
      await button('Run checks').click()
      await result.waitFor()
      assert.equal(await field('Application password').inputValue(), '')
      redacted(await result.innerText())
    }
    await run(bad)
    await check('Authentication', 'failed')
    await check('Database access', 'skipped')
    assert.match(await copy(), /Authentication · failed/)
    if (!pg) {
      await run(f.password)
      await check('Session identity', 'failed')
      await check('Migration prerequisites', 'skipped')
      await field('Expected account host').fill('%')
      assert.equal(await field('Schema to check').count(), 0)
    }
    await run(f.password)
    await check('Authentication', 'passed')
    await check('Database access', 'passed')
    await check('Create tables', 'passed')
    await check(
      pg ? 'Migration prerequisites (existing schema)' : 'Migration prerequisites',
      'passed',
    )
    if (pg) {
      await check('Create a schema', 'failed')
      await check('Use sequence', 'passed')
      assert.match(await copy(), /Provision the schema once.*separate deployment migration/)
    } else {
      await check('Alter tables', 'passed')
      assert.doesNotMatch(await copy(), /Use sequence|Create a schema/)
    }
    await page.setViewportSize({ width: 375, height: 820 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    await field('Database to check').fill('startup_denied')
    assert.equal(await result.count(), 0)
    await run(f.password)
    await check('Authentication', 'passed')
    await check('Database access', 'failed')
    await check('Permission metadata', 'skipped')
    await page.setViewportSize({ width: 1150, height: 860 })
    await panel.locator('summary').click()
  }
  page.off('pageerror', collect)
  redacted(errors.join(' '))
  assert.equal(errors.length, 0)
  console.log(
    'Connection doctor checks, identity mismatch, redacted reports, resets and narrow layout passed.',
  )
}
