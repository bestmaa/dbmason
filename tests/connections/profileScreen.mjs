import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { redacted } from '../identity/fixture.mjs'
export async function profileScreen({ page, choose }, fixtures, file) {
  for (const { engine, database } of fixtures) {
    const pg = engine === 'postgresql'
    await choose(engine)
    const tab = (name) => page.getByRole('tab', { name, exact: true }).click()
    await tab('Permissions')
    const panel = page.locator('.scoped-grants:not(.schema-panel)')
    await panel.locator('summary').click()
    const field = (name) => panel.getByLabel(name, { exact: true })
    const button = (name) => panel.getByRole('button', { name, exact: true })
    const review = button('Preview changes')
    const apply = button('Apply reviewed changes')
    await field(pg ? 'Target role' : 'Account user').fill('app_ui')
    if (!pg) await field('Account host').fill('%')
    await field('Target database').fill(pg ? database : 'profile_data')
    await button('Load access profiles').click()
    const menu = panel.getByRole('combobox', { name: 'Access profile', exact: true })
    const pick = (kind) => menu.selectOption({ value: kind })
    const saved = async (kind) => {
      const value = await menu
        .locator('option')
        .filter({ hasText: 'Saved ' + kind })
        .getAttribute('value')
      assert.ok(value)
      await pick(value)
    }
    await saved('developer')
    assert.ok(await review.isDisabled())
    if (!pg) {
      await saved('connect')
      assert.ok(await review.isDisabled())
    }
    await saved('write')
    if (pg) assert.equal(await field('Profile schema').getAttribute('readonly'), '')
    await field('Profile table').fill('profile_test')
    await review.click()
    await apply.waitFor()
    const db = new DatabaseSync(file)
    try {
      db.prepare("UPDATE access_profiles SET name='Updated' WHERE code=?").run(engine + '_write')
      await apply.click()
      await panel.getByText(/Refresh profiles and preview again/).waitFor()
    } finally {
      db.close()
    }
    await button('Refresh profiles').click()
    await menu.locator('option').filter({ hasText: 'Updated' }).waitFor({ state: 'attached' })
    await pick('migration')
    if (pg) await field('Profile schema').fill('billing')
    else assert.equal(await field('Profile schema').count(), 0)
    await review.click()
    await apply.waitFor()
    const result = panel.locator('.action-result')
    assert.match(
      await result.innerText(),
      pg ? /GRANT CREATE · Schema billing/ : /GRANT ALTER · Database/,
    )
    await pick('runtime')
    assert.equal(await apply.count(), 0)
    if (pg) {
      await field('Profile schema').fill('billing')
      await field('Sequence (optional)').fill('orders_id_seq')
      await field('Future object creator (optional)').fill('app_ddl')
    } else {
      assert.equal(await field('Future object creator (optional)').count(), 0)
      assert.equal(await field('Sequence (optional)').count(), 0)
    }
    await field('Profile table').fill('orders')
    await page.setViewportSize({ width: 375, height: 820 })
    await review.click()
    await apply.waitFor()
    const text = await result.innerText()
    redacted(text)
    assert.match(text, /runtime · v1/i)
    if (pg) assert.match(text, /Creator app_ddl/)
    assert.doesNotMatch(text, /GRANT (CREATE|ALTER)|[a-f0-9]{64}/)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    await field('Profile table').fill('later')
    assert.equal(await apply.count(), 0)
    await field('Profile table').fill('orders')
    await review.click()
    await apply.click()
    await result.getByText('Permissions verified').waitFor()
    await page.setViewportSize({ width: 1150, height: 860 })
    await tab('Overview')
  }
  console.log(
    'Profile choices, revision conflicts, creator scope, preview reset and grants passed in Chromium.',
  )
}
