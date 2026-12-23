import assert from 'node:assert/strict'

export async function localePermissions({ page, field, button, choose }, fixtures) {
  const language = page.getByRole('combobox', { name: 'Language / भाषा' })
  const switchTo = async (locale) => {
    await language.selectOption(locale)
    await page.waitForFunction((expected) => document.documentElement.lang === expected, locale)
  }
  const grant = (response) =>
    response.url().endsWith('/api/v1/connections') &&
    response.request().postDataJSON()?.action === 'grantPlan'
  for (const fixture of fixtures) {
    const pg = fixture.engine === 'postgresql'
    await choose(fixture.engine)
    await page.getByRole('tab', { name: 'Permissions', exact: true }).click()
    await page.getByText('Preview a table grant', { exact: true }).click()
    await field('Grant target login').fill('plan_target')
    await field('Grant database').fill(pg ? fixture.database : 'plan_data')
    if (pg) await field('Grant schema').fill('plan_data')
    else await field('Grant target host').fill('%')
    await field('Grant table').fill('orders')
    await page.getByRole('combobox', { name: 'Table privilege' }).selectOption('INSERT')
    const preview = page.waitForResponse(grant)
    await button('Preview grant plan').click()
    const firstResponse = await preview
    assert.equal(firstResponse.status(), 200)
    const initial = await firstResponse.json()
    assert.ok(/^[0-9a-f]{64}$/.test(initial.proof))
    await page.getByText('Proposed change', { exact: true }).waitFor()
    await switchTo('hi')
    const result = page.getByRole('region', { name: 'अनुदान की समीक्षा' })
    await result.getByText('प्रस्तावित बदलाव', { exact: true }).waitFor()
    assert.match(await result.innerText(), /plan_target/)
    assert.match(await result.innerText(), /INSERT/)
    assert.match(await result.innerText(), /orders/)
    if (!pg) await result.getByText('खाते का होस्ट दूरस्थ क्लाइंट से मेल खा सकता है।').waitFor()
    assert.equal(await field('अनुदान का लक्षित लॉगिन').inputValue(), 'plan_target')
    assert.equal(await page.getByRole('combobox', { name: 'टेबल अधिकार' }).inputValue(), 'INSERT')
    await page.setViewportSize({ width: 390, height: 820 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    const rechecked = page.waitForResponse(grant)
    const recheck = button('योजना फिर जाँचें')
    await recheck.focus()
    await recheck.press('Enter')
    const finalResponse = await rechecked
    assert.equal(finalResponse.status(), 200)
    const sent = finalResponse.request().postDataJSON()
    const requested = firstResponse.request().postDataJSON()
    assert.ok(sent.confirm === initial.proof)
    assert.deepEqual(sent.change, requested.change)
    assert.deepEqual(sent.connection, requested.connection)
    await result.getByText('योजना दोबारा जाँची गई · कोई बदलाव लागू नहीं हुआ').waitFor()
    await switchTo('en')
    await page.getByText('Plan rechecked · No changes applied', { exact: true }).waitFor()
    await page.setViewportSize({ width: 1150, height: 860 })
    await button('Discard preview').click()
    await page.getByRole('tab', { name: 'Overview', exact: true }).click()
  }
  console.log('Both engines retain grant preview and identity across locale switching.')
}
