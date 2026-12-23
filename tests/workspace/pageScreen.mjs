import assert from 'node:assert/strict'
import { redacted } from '../identity/fixture.mjs'

export async function pageScreen({ page, field, button, choose }, fixtures) {
  for (const { engine, database, user, password } of fixtures) {
    await choose(engine)
    await button('Read data').click()
    await field('Database').fill(database)
    await field('Database login').fill(user)
    if (engine === 'mysql') await field('Account host').fill('%')
    await page.getByRole('combobox', { name: 'Read mode' }).selectOption('rows')
    await field('Table').fill('page_items')
    const match = '**/workspace/' + engine + '/read'
    const grid = page.locator('.windowed')
    const read = async (name = 'Run read') => {
      await field('Temporary password').fill(password)
      const completed = page.waitForResponse(match)
      await button(name).click()
      const response = await completed
      assert.equal(response.status(), 200, engine + ' ' + name)
      redacted(await response.text())
      await button('Cancel read').waitFor({ state: 'hidden' })
      assert.equal(await field('Temporary password').inputValue(), '')
      return response.json()
    }
    const initial = await read()
    assert.equal(initial.rows.length, 50)
    assert.ok(await button('Previous page').isDisabled())
    assert.ok((await grid.locator('tbody tr').count()) < 30)
    await grid.getByText('NULL', { exact: true }).first().waitFor()
    await grid.getByText('Preview', { exact: true }).first().click()
    await page.getByText(/Preview only/).waitFor()
    const segment = await read('Load cell')
    assert.equal(segment.rows[0][0].length, 32768)
    await page.getByText(/More text remains/).waitFor()
    const later = await read('Next segment')
    assert.equal(later.rows[0][0], 'b'.repeat(32768))
    await read('Next segment')
    await read('Next segment')
    await page.getByText(/Display limit reached/).waitFor()
    assert.ok(await button('Next segment').isDisabled())
    await read('Previous segment')
    await page.getByText(/Segment 3 of/).waitFor()
    await read('Back to page')
    const height = await grid
      .locator('tbody tr')
      .first()
      .evaluate((row) => row.offsetHeight)
    assert.equal(height, 36)
    await grid.evaluate((node) => {
      node.scrollTop = 24 * 36
    })
    const middle = grid.getByText('entry_25', { exact: true })
    await middle.waitFor()
    assert.equal(
      await middle.evaluate((el) => {
        const area = el.closest('.windowed').getBoundingClientRect()
        const rect = el.getBoundingClientRect()
        return rect.top >= area.top && rect.bottom <= area.bottom
      }),
      true,
    )
    await grid.evaluate((node) => {
      node.scrollTop = node.scrollHeight
    })
    await grid.getByText('entry_50', { exact: true }).waitFor()
    assert.equal(await grid.getByText('entry_1', { exact: true }).count(), 0)
    const handle = page.getByRole('separator', { name: 'Resize label' })
    const width = Number(await handle.getAttribute('aria-valuenow'))
    await handle.press('ArrowRight')
    assert.equal(Number(await handle.getAttribute('aria-valuenow')), width + 24)
    await page.locator('.sheet-controls summary').click()
    await button('Clear selection').click()
    for (const name of ['id', 'label'])
      await page.getByRole('checkbox', { name, exact: true }).check()
    const picked = await read('Apply columns')
    assert.deepEqual(picked.columns, ['id', 'label'])
    assert.ok(picked.rows.every((row) => row.length === 2))
    const next = await read('Next page')
    assert.deepEqual(next.rows[0], ['51', 'entry_51'])
    assert.deepEqual((await read('Previous page')).rows, picked.rows)
    await field('Offset').fill('5000')
    const last = await read()
    assert.deepEqual(last.columns, ['id', 'label'])
    assert.equal(last.rows.length, 3)
    assert.ok(await button('Next page').isDisabled())
    await field('Table').fill('page_view')
    assert.equal(await field('Offset').inputValue(), '0')
    await field('Row limit').fill('100')
    assert.equal((await read()).rows.length, 100)
    assert.equal((await read('Next page')).rows.length, 100)
    await field('Offset').fill('5000')
    assert.equal((await read()).rows.length, 3)
    assert.ok(await button('Next page').isDisabled())
    await field('Table').fill('wide_items')
    const wide = await read()
    assert.equal(wide.columns.length, 32)
    assert.equal(wide.page.choices.length, 40)
    assert.ok(wide.rows.length > 0 && wide.rows.length < 100)
    await page.getByText(/Page shortened/).waitFor()
    await read('Next page')
    assert.equal(await field('Offset').inputValue(), String(wide.rows.length))
    await read('Previous page')
    assert.equal(await field('Offset').inputValue(), '0')
    await page.setViewportSize({ width: 375, height: 810 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    await page.setViewportSize({ width: 1150, height: 860 })
    await page.locator('.sheet-controls summary').click()
    await button('Clear selection').click()
    await page.getByRole('checkbox', { name: 'field_39', exact: true }).check()
    const one = await read('Apply columns')
    assert.deepEqual(one.columns, ['field_39'])
    await grid.getByText('Preview', { exact: true }).first().click()
    assert.equal(await button('Load cell').count(), 0)
    await field('Table').fill('page_items')
    await read()
    await stale({ page, field, button, grid, match, password })
    await choose(engine === 'mysql' ? 'postgresql' : 'mysql')
    console.log(engine + ' virtual grid, column selection, cell segments and stale refresh passed.')
  }
}

async function stale({ page, field, button, grid, match, password }) {
  for (const switchLogin of [false, true]) {
    let release
    const held = new Promise((resolve) => {
      release = resolve
    })
    let intercepted
    const sent = new Promise((resolve) => {
      intercepted = resolve
    })
    await page.route(
      match,
      async (route) => {
        intercepted()
        await held
        await route.fulfill({
          json: {
            columns: ['id'],
            rows: [['obsolete']],
            truncated: false,
            page: { key: 'id', more: false, clipped: [], choices: ['id'] },
          },
        })
      },
      { times: 1 },
    )
    await field('Temporary password').fill(password)
    const stopped = page.waitForEvent('requestfailed', (r) => r.url().endsWith('/read'))
    await button('Refresh page').click()
    await sent
    assert.equal(await grid.count(), 0)
    if (switchLogin) await field('Database login').fill('new_login')
    else {
      await field('Temporary password').fill(password)
      await button('Refresh page').click()
      await grid.getByText('entry_1', { exact: true }).waitFor()
    }
    release()
    await stopped
    assert.equal(await page.getByText('obsolete').count(), 0)
  }
  assert.equal(await grid.count(), 0)
  assert.equal(await field('Offset').inputValue(), '0')
  assert.equal(await field('Table').inputValue(), '')
}
