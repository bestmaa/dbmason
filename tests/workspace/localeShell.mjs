import assert from 'node:assert/strict'

export function localeSwitch(page) {
  return async (locale) => {
    await page.getByRole('combobox', { name: 'Language / भाषा', exact: true }).selectOption(locale)
    await page.waitForFunction((value) => document.documentElement.lang === value, locale)
  }
}

export async function localeShell({ page, field, button }) {
  const setLocale = localeSwitch(page)
  const server = page.getByRole('treeitem', { name: /^Imported/ })
  await field('Find a server').fill('')
  await server.click()
  const selector = page
    .locator('select')
    .filter({ has: page.locator('option[value="original-fixture"]') })
  const selected = await selector.inputValue()
  assert.equal(selected, 'original-fixture')
  const pane = page.locator('.server-panel')
  await setLocale('hi')
  await pane.getByRole('tab', { name: 'डेटा', exact: true }).waitFor()
  assert.equal(await selector.inputValue(), selected)
  assert.match(await pane.locator('.environment').first().innerText(), /⚠\s*प्रोडक्शन/u)
  assert.ok((await pane.locator('.workspace-breadcrumb').innerText()).includes('Imported'))
  await page.getByLabel('सर्वर खोजें', { exact: true }).fill('प्रोडक्शन')
  await server.waitFor()
  await page.getByLabel('सर्वर खोजें', { exact: true }).fill('')
  await page.setViewportSize({ width: 375, height: 820 })
  const open = page.getByRole('button', { name: 'नेविगेशन खोलें', exact: true })
  const close = page.getByRole('button', { name: 'नेविगेशन बंद करें', exact: true })
  await open.click()
  await page.waitForFunction(() => document.activeElement?.id === 'navigation-close')
  const drawer = page.getByRole('dialog', { name: 'सहेजे गए सर्वर' })
  assert.equal(await drawer.getAttribute('aria-modal'), 'true')
  assert.ok(await close.evaluate((el) => el === document.activeElement))
  await page.keyboard.press('Tab')
  assert.ok(await selector.evaluate((el) => el === document.activeElement))
  assert.equal(await selector.inputValue(), selected)
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => document.activeElement?.id === 'navigation-toggle')
  assert.equal(await drawer.count(), 0)
  assert.ok(await open.evaluate((el) => el === document.activeElement))
  await setLocale('en')
  await button('Open navigation').click()
  assert.equal(await selector.inputValue(), selected)
  await button('Close navigation').click()
  await page.setViewportSize({ width: 1150, height: 860 })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  console.log(
    'English and Hindi server navigation, environment text, mobile drawer and focus passed.',
  )
}
