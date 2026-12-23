import assert from 'node:assert/strict'
import { redacted } from '../identity/fixture.mjs'
import { revokeNote as postgres } from '../postgres/records.mjs'
import { revokeNote as mysql } from '../mysql/records.mjs'
import { fields } from './records.mjs'

export async function recordScreen({ page, field, button, choose }, fixtures) {
  const panel = page.getByRole('dialog', { name: 'Record 1' })
  const trigger = button('Inspect row 1')
  const clipboard = () => page.evaluate(() => navigator.clipboard.readText())
  const gone = async () => {
    await page.getByText(/Record unavailable/).waitFor()
    assert.equal(await page.locator('.windowed,dialog').count(), 0)
    assert.doesNotMatch(await page.locator('main').innerText(), /नमस्ते|9007199254740993/)
  }
  for (const fixture of fixtures) {
    const { engine, database, user, password } = fixture
    const run = async (table) => {
      await field('Table').fill(table)
      await field('Temporary password').fill(password)
      const [response] = await Promise.all([
        page.waitForResponse('**/workspace/' + engine + '/read'),
        button('Run read').click(),
      ])
      assert.equal(response.status(), 200)
      redacted(await response.text())
      await trigger.waitFor()
      return response.json()
    }
    const open = async () => {
      await trigger.focus()
      await trigger.press('Enter')
      const input = field('Record password')
      await input.fill(password)
      const [response] = await Promise.all([
        page.waitForResponse('**/workspace/' + engine + '/read'),
        button('View record').click(),
      ])
      assert.equal(response.status(), 200)
      assert.deepEqual(await response.json(), { columns: [], rows: [], truncated: false })
      await button('Form').waitFor()
    }
    await choose(engine)
    await button('Read data').click()
    await field('Database').fill(database)
    await field('Database login').fill(user)
    if (engine === 'mysql') await field('Account host').fill('%')
    await page.getByRole('combobox', { name: 'Read mode' }).selectOption('rows')
    const data = await run('drawer_items')
    await open()
    assert.deepEqual(await panel.locator('dt bdi').allTextContents(), fields)
    const form = await panel.locator('dd').allTextContents()
    assert.deepEqual(form.slice(0, 6), data.rows[0].slice(0, 6))
    assert.match(form[4], /नमस्ते 🌱\n <img/)
    assert.match(form[5], /9007199254740993/)
    assert.match(form[5], /東京/)
    assert.deepEqual(form.slice(6), ['Empty string', 'NULL', 'Truncated · Value omitted'])
    assert.equal(await panel.locator('img').count(), 0)
    assert.doesNotMatch(await panel.innerHTML(), /界|password_hash|withheld/)
    for (const name of ['clipped', 'withheld', 'password_hash', 'missing'])
      assert.equal(await button('Copy ' + name).count(), 0)
    await button('Copy amount').click()
    await panel.getByText(/Copied amount/).waitFor()
    assert.equal(await clipboard(), form[1])
    await page.setViewportSize({ width: 375, height: 812 })
    await button('JSON').click()
    const json = JSON.parse(await panel.getByLabel('Record JSON').textContent())
    assert.deepEqual(json.truncated, ['clipped'])
    assert.deepEqual(
      json.values,
      Object.fromEntries(fields.slice(0, -1).map((k, i) => [k, data.rows[0][i]])),
    )
    assert.ok(
      await panel.evaluate(
        (node) =>
          node.scrollWidth <= node.clientWidth && node.getBoundingClientRect().right <= innerWidth,
      ),
    )
    await page.keyboard.press('Escape')
    await panel.waitFor({ state: 'detached' })
    assert.ok(await trigger.evaluate((node) => node === document.activeElement))
    await page.setViewportSize({ width: 1150, height: 860 })
    await run('drawer_view')
    await open()
    await button('Close record').click()
    assert.ok(await trigger.evaluate((node) => node === document.activeElement))
    await open()
    await page.locator('input[name=table]').evaluate((node) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
      setter.call(node, 'different_table')
      node.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await panel.waitFor({ state: 'detached' })
    assert.equal(await page.locator('.windowed').count(), 0)
    await run('drawer_items')
    await open()
    const url = '**/api/v1/identity'
    await page.route(url, async (route) => {
      const response = await route.fetch()
      const json = await response.json()
      json.user.roles = ['viewer']
      await route.fulfill({ response, json })
    })
    await button('Copy note').click()
    await gone()
    await page.unroute(url)
    assert.equal(await clipboard(), form[1])
    await run('drawer_items')
    await open()
    const revoke = engine === 'postgresql' ? postgres : mysql
    revoke(fixture)
    await gone()
    assert.equal(await clipboard(), form[1])
    redacted(await page.content())
    await choose(engine === 'mysql' ? 'postgresql' : 'mysql')
    console.log(engine + ' record form, lossless JSON, focus return and live revocation passed.')
  }
}
