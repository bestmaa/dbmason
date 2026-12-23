import assert from 'node:assert/strict'
import { redacted } from '../identity/fixture.mjs'

export async function localeReader({ page, field, button, choose }, fixture, setLocale) {
  const { engine, database, user, password } = fixture
  const grid = page.locator('.windowed')
  const select = (name, label) =>
    page.getByRole('combobox', { name, exact: true }).selectOption({ label })
  const fit = async () => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  async function read(action, passwordLabel = 'Temporary password') {
    await field(passwordLabel).fill(password)
    const [request, response] = await Promise.all([
      page.waitForRequest('**/workspace/' + engine + '/read'),
      page.waitForResponse('**/workspace/' + engine + '/read'),
      button(action).click(),
    ])
    assert.equal(response.status(), 200)
    const data = await response.json()
    redacted(JSON.stringify(data))
    await grid.waitFor()
    assert.equal(await field(passwordLabel).inputValue(), '')
    const { password: temporary, ...scope } = request.postDataJSON()
    assert.ok(temporary === password)
    return { scope, data }
  }

  await page.setViewportSize({ width: 1150, height: 860 })
  await choose(engine)
  await button('Read data').click()
  await field('Database').fill(database)
  await field('Database login').fill(user)
  await select('Read mode', 'Browse rows')
  await field('Table').fill('activity')
  await field('Row limit').fill('5')
  await read('Run read')
  await page.locator('.read-filters summary').click()
  await button('Add filter').click()
  await select('Filter 1', 'score')
  await select('Operator 1', 'Between')
  await field('Value 1').fill('-999')
  await field('Through 1').fill('999')
  await button('Add filter').click()
  await select('Filter 2', 'started_at')
  await select('Operator 2', 'On day (UTC)')
  await field('Value 2').fill('2024-02-29')
  const english = await read('Apply filters')
  assert.ok(english.data.rows.length > 0)
  await page.locator('.read-filters summary').click()

  await setLocale('hi')
  assert.equal(await field('डेटाबेस लॉगिन').inputValue(), user)
  assert.equal(await page.locator('input[name=database]').inputValue(), database)
  assert.equal(await page.locator('input[name=table]').inputValue(), 'activity')
  assert.equal(await field('मान 1').inputValue(), '-999')
  assert.equal(await field('तक 1').inputValue(), '999')
  assert.equal(await field('मान 2').inputValue(), '2024-02-29')
  await page.getByRole('region', { name: 'ब्राउज़ परिणाम', exact: true }).waitFor()
  assert.equal(await grid.locator('th').first().textContent(), 'रिकॉर्ड')
  assert.ok((await grid.getByRole('columnheader').allTextContents()).includes('score'))
  const hindi = await read('फ़िल्टर लागू करें', 'अस्थायी पासवर्ड')
  assert.deepEqual(hindi.scope, english.scope)
  assert.deepEqual(hindi.data.rows, english.data.rows)
  await fit()

  await page.setViewportSize({ width: 375, height: 820 })
  await fit()
  const record = button('पंक्ति 1 जाँचें')
  await record.focus()
  await record.press('Enter')
  const drawer = page.getByRole('dialog', { name: 'रिकॉर्ड 1' })
  await drawer.waitFor()
  await field('रिकॉर्ड का पासवर्ड').fill(password)
  await button('रिकॉर्ड देखें').click()
  await drawer.getByRole('button', { name: 'फ़ॉर्म', exact: true }).waitFor()
  assert.ok(await drawer.evaluate((node) => node.getBoundingClientRect().right <= innerWidth))
  await page.keyboard.press('Escape')
  await drawer.waitFor({ state: 'detached' })
  assert.ok(await record.evaluate((node) => node === document.activeElement))
  await setLocale('en')
  assert.equal(await field('Value 2').inputValue(), '2024-02-29')
  await fit()
  await page.setViewportSize({ width: 1150, height: 860 })

  const mode = page.getByRole('combobox', { name: 'Read mode', exact: true })
  await mode.selectOption('query')
  await button('Use target').click()
  const sql = 'SELECT id FROM read_items LIMIT 1'
  await field('SQL').fill(sql)
  await setLocale('hi')
  assert.equal(await field('SQL').inputValue(), sql)
  assert.equal(await field('डेटाबेस लॉगिन').inputValue(), user)
  await field('अस्थायी पासवर्ड').fill(password)
  const [request, response] = await Promise.all([
    page.waitForRequest('**/workspace/' + engine + '/stream'),
    page.waitForResponse('**/workspace/' + engine + '/stream'),
    button('क्वेरी चलाएँ').click(),
  ])
  assert.equal(response.status(), 200)
  assert.equal(request.postDataJSON().operation.sql, sql)
  const result = page.locator('.read-grid[aria-busy="false"]')
  await result.waitFor()
  assert.equal(await result.getByRole('columnheader', { name: 'id', exact: true }).count(), 1)
  await button('क्वेरी लाइब्रेरी').click()
  await page.getByRole('region', { name: 'निजी क्वेरी लाइब्रेरी' }).waitFor()
  await button('क्वेरी लाइब्रेरी बंद करें').click()

  await page.getByRole('combobox', { name: 'पढ़ने का मोड', exact: true }).selectOption('report')
  await button('लक्ष्य का उपयोग करें').click()
  await field('स्रोत 1 स्कीमा').fill('report_sales')
  await field('स्रोत 1 टेबल').fill('report_orders')
  await field('अस्थायी पासवर्ड').fill(password)
  await button('स्रोत 1 के फ़ील्ड लोड करें').click()
  const authorized = page.getByRole('region', { name: 'स्रोत 1 अनुमत फ़ील्ड' })
  await authorized.waitFor()
  assert.ok((await authorized.innerText()).includes('amount'))
  await button('रिपोर्ट फ़ील्ड जोड़ें').click()
  await field('फ़ील्ड 1 कॉलम').selectOption('amount')
  await field('फ़ील्ड 1 फ़ंक्शन').selectOption('sum')
  await field('अस्थायी पासवर्ड').fill(password)
  await button('रिपोर्ट का पूर्वावलोकन').click()
  await result.waitFor()
  assert.equal(
    await result.getByRole('columnheader', { name: 'sum(s1.amount)', exact: true }).count(),
    1,
  )
  await button('रिपोर्ट एक्सपोर्ट करें').click()
  const review = page.getByRole('region', { name: 'एक्सपोर्ट समीक्षा' })
  await review.waitFor()
  assert.ok((await review.innerText()).includes('report_sales.report_orders'))
  await page.setViewportSize({ width: 375, height: 820 })
  await fit()
  await setLocale('en')
  assert.ok(await page.getByRole('region', { name: 'Export review' }).isVisible())
  await button('Close export review').click()
  await fit()
  await page.setViewportSize({ width: 1150, height: 860 })
  console.log(
    'Reader language switching, unchanged filter semantics, SQL, record focus, report and export passed.',
  )
}
