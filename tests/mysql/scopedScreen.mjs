import assert from 'node:assert/strict'
import { redacted } from '../identity/fixture.mjs'
import { interrupt } from './scopedFixture.mjs'
export async function mysqlGrantScreen({ page, choose }, db, file) {
  await choose('mysql')
  await page.getByRole('tab', { name: 'Permissions', exact: true }).click()
  const summary = page.getByText('Change MySQL permissions', { exact: true })
  await summary.click()
  const form = page.locator('details').filter({ has: summary })
  const field = (name) => form.getByLabel(name, { exact: true })
  const select = (name) => form.getByRole('combobox', { name, exact: true })
  const button = (name) => form.getByRole('button', { name, exact: true })
  const review = button('Preview changes')
  const apply = button('Apply reviewed changes')
  const report = page.getByRole('region', { name: 'MySQL grant results' })
  const latest = () =>
    JSON.parse(
      db
        .prepare(
          "SELECT message FROM audit_events WHERE action='permissions.mysql' AND outcome<>'requested' ORDER BY id DESC LIMIT 1",
        )
        .get().message,
    ).reason
  await field('Account user').fill('exact_target')
  await field('Account host').fill('%')
  await field('Target database').fill('exact_data')
  await field('Object name').fill('orders')
  await select('Direct privilege').selectOption('INSERT')
  await form.getByText(/may match remote clients/).waitFor()
  await review.click()
  await report.getByText('Review changes', { exact: true }).waitFor()
  await field('Account host').fill('localhost')
  assert.equal(await apply.count(), 0)
  await field('Account host').fill('%')
  await button('Add step').click()
  await field('Object name').last().fill('orders')
  await select('Direct privilege').last().selectOption('DELETE')
  await review.click()
  await apply.waitFor()
  const text = await report.innerText()
  assert.match(text, /exact_target@%/)
  assert.doesNotMatch(text, /\b[a-f0-9]{64}\b/)
  redacted(text)
  await page.setViewportSize({ width: 375, height: 820 })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await interrupt(file, async () => {
    await apply.click()
    await report.getByText('Some steps remain outstanding').waitFor()
  })
  assert.equal(latest(), 'partial')
  await report.getByText('applied', { exact: true }).waitFor()
  await report.getByText('remaining', { exact: true }).waitFor()
  assert.equal(await apply.count(), 0)
  await review.click()
  await report.getByText('unchanged', { exact: true }).waitFor()
  await apply.click()
  await report.getByText('Permissions verified').waitFor()
  assert.equal(latest(), 'verified')
  await review.click()
  await report.getByText('No changes needed').waitFor()
  await page.setViewportSize({ width: 1150, height: 860 })
  await page.getByRole('tab', { name: 'Overview', exact: true }).click()
  console.log(
    'MySQL grant review, interrupted execution, audit agreement and narrow layout passed.',
  )
}
