import assert from 'node:assert/strict'
import { origin, password } from '../identity/fixture.mjs'
import { credentials } from '../identity/client.mjs'

export async function recordScreen(browser, fixture) {
  const page = await browser.newPage()
  page.setDefaultTimeout(8000)
  try {
    await page.goto(origin)
    await page.getByLabel('Email', { exact: true }).fill(credentials(1).email)
    await page.getByLabel('Password', { exact: true }).fill(password)
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await page.getByRole('button', { name: 'Saved connections', exact: true }).click()
    await page.getByRole('treeitem', { name: /^ZZ development location/ }).click()
    const panel = page.locator('#record-changes')
    await panel.locator('summary').click()
    const field = (name) => panel.locator('[name="' + name + '"]')
    const submit = async (step, expected = 200) => {
      await panel.locator('#record-change-' + step).waitFor()
      await field('password').fill(fixture.writer.password)
      const [response] = await Promise.all([
        page.waitForResponse(
          (r) =>
            r.url().endsWith('/connections') &&
            r.request().postDataJSON().action === 'recordChange',
        ),
        panel.locator('#record-change-' + step).click(),
      ])
      assert.equal(response.status(), expected)
      if (expected === 200) return response.json()
    }
    const file = {
      name: 'rows.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('id,label\n12,東京\n13,hello\n'),
    }
    const progress = panel.locator('#record-change-progress')
    const checkProgress = async (counts, statuses) => {
      await progress.waitFor()
      assert.deepEqual(await progress.locator('dd').allTextContents(), counts)
      assert.deepEqual(await progress.locator('li').allTextContents(), statuses)
      assert.equal(await field('file').inputValue(), '')
      assert.equal(await field('password').inputValue(), '')
      assert.ok(!(await panel.innerText()).includes('東京'))
    }
    for (const operation of ['insert', 'import']) {
      await field('operation').selectOption(operation)
      await field('user').fill(fixture.writer.user)
      await field('table').fill('edit_items')
      if (operation === 'insert') await field('records').fill('{"id":"12","label":"नमस्ते"}')
      else await field('file').setInputFiles(file)
      const review = await submit('preview')
      assert.equal(review.status, 'preview')
      await panel.locator('#record-change-apply').waitFor()
      assert.equal(await field('password').inputValue(), '')
      await panel.locator('#record-change-cancel').click()
      await panel.locator('#record-change-review').waitFor({ state: 'detached' })
      assert.equal(await field('password').inputValue(), '')
      assert.ok(!(await panel.innerText()).includes('東京'))
    }
    await field('operation').selectOption('import')
    assert.equal(await field('file').inputValue(), '')
    await field('user').fill(fixture.writer.user)
    await field('table').fill('edit_items')
    await field('duplicates').selectOption('skipExact')
    await field('file').setInputFiles(file)
    assert.deepEqual((await submit('preview')).results, ['ready', 'ready'])
    fixture.execute(
      ['psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-U', fixture.username, '-d', fixture.database],
      "INSERT INTO edit_items VALUES(13,'hello')",
    )
    await submit('apply', 409)
    await checkProgress(['2', '0', '0', '2'], ['Batch not applied', 'Batch not applied'])
    assert.equal(await field('duplicates').inputValue(), 'skipExact')
    await field('file').setInputFiles(file)
    assert.deepEqual((await submit('preview')).results, ['ready', 'skipped'])
    assert.deepEqual((await submit('apply')).results, ['inserted', 'skipped'])
    await checkProgress(['2', '1', '1', '0'], ['Inserted', 'Skipped'])
    await field('duplicates').selectOption('reject')
    await field('file').setInputFiles(file)
    assert.equal((await submit('preview')).status, 'blocked')
    await panel.locator('#record-change-reselect').click()
    await checkProgress(['2', '0', '0', '2', '2'], ['Key conflict', 'Key conflict'])
    await field('duplicates').selectOption('skipExact')
    await field('file').setInputFiles(file)
    assert.equal((await submit('preview')).status, 'preview')
    await page.route('**/api/v1/connections', (route) => route.fulfill({ status: 502 }), {
      times: 1,
    })
    await submit('apply', 502)
    await panel.locator('#record-change-error').waitFor()
    await panel.locator('summary').click()
    await panel.locator('summary').click()
    await panel.locator('#record-change-error').waitFor()
    assert.equal(await panel.locator('form').count(), 0)
    assert.ok(!(await panel.innerText()).includes('東京'))
  } finally {
    await page.close()
  }
}
