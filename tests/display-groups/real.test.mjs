import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { fixture } from '../../scripts/display-groups/fixture.mjs'
import { evaluation } from '../../scripts/display-groups/server.mjs'

const { chromium, expect } = createRequire(import.meta.url)('@playwright/test')

async function api(app, input, token, status = 200, origin = app.origin) {
  const headers = { Origin: origin, 'Content-Type': 'application/json' }
  if (token) headers.Authorization = 'Bearer ' + token
  const response = await fetch(app.origin + '/api', {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  })
  assert.equal(response.status, status, input.action)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  const body = await response.json()
  if (status !== 200) assert.deepEqual(body, { error: 'Request unavailable' })
  return body
}

async function login(app, actor) {
  const { token } = await api(app, { action: 'login', actor, key: app.keys.get(actor) })
  return (input, status, origin) => api(app, input, token, status, origin)
}

const target = (catalog, server, database, schema) =>
  catalog.find(
    (item) => item.server === server && item.database === database && item.schema === schema,
  )

async function browserFlow(app) {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
    page.setDefaultTimeout(10000)
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    const button = (name) => page.getByRole('button', { name, exact: true })
    const label = (name) => page.getByLabel(name, { exact: true })
    async function signIn(actor) {
      await page.getByRole('combobox', { name: 'Account', exact: true }).selectOption(actor)
      await label('Local key').fill(app.keys.get(actor))
      await button('Sign in').click()
      await expect(page.locator('.resource').first()).toBeVisible({ timeout: 10000 })
    }
    await page.goto(app.origin)
    await signIn('owner')
    await button('New group').click()
    await label('Group name').fill('Operations')
    await button('Save group').click()
    await expect(page.getByRole('heading', { name: 'Operations', exact: true })).toBeVisible()
    for (const option of [
      'Postgres East / warehouse / reporting · PostgreSQL schema',
      'Postgres West / warehouse / reporting · PostgreSQL schema',
    ]) {
      await label('Resource to add').selectOption({ label: option })
      await button('Add resource').click()
      await expect(page.getByRole('status')).toHaveText('Group updated.')
    }
    await page.getByRole('button', { name: /reporting Postgres West/ }).click()
    await expect(page.getByRole('complementary', { name: 'Selected resource' })).toContainText(
      'Postgres West / warehouse / reporting',
    )
    await page.setViewportSize({ width: 320, height: 800 })
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
    )
    await button('Rename').click()
    await label('Group name').fill('Reporting projects')
    await button('Save group').click()
    await expect(button('Reporting projects')).toBeVisible()
    await button('Rename').click()
    await label('Group name').fill('Private draft label')
    await button('Cancel').click()
    await button('Switch account').click()
    await signIn('reader')
    await button('Reporting projects').click()
    await expect(page.locator('.resource')).toHaveCount(1)
    await expect(page.locator('main')).toContainText('Postgres East / warehouse / reporting')
    await expect(page.locator('main')).not.toContainText(/West|private_data|archive/)
    await expect(page.locator('#editor input')).toHaveValue('')
    await expect(button('New group')).toHaveCount(0)
    await label('Search groups and resources').fill('West')
    await expect(page.getByText('No matching resources.')).toBeVisible()
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
    )
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
}

test(
  'display groups exercise the browser and preserve native permissions',
  { timeout: 115000 },
  async (t) => {
    const databases = await fixture()
    t.after(() => databases.close())
    const [pgEast, , mysqlEast, mysqlWest] = databases.engines
    const snapshots = () => Promise.all(databases.engines.map((engine) => engine.snapshot()))
    const before = await snapshots()
    const probe = async () => {
      assert.equal(await pgEast.probe('reader', 'warehouse', 'reporting'), '1')
      await assert.rejects(pgEast.probe('reader', 'warehouse', 'private_data'))
      await assert.rejects(pgEast.probe('reader', 'archive', 'reporting'))
      assert.equal(await mysqlEast.probe('reader', 'warehouse'), '1')
      await assert.rejects(mysqlWest.probe('reader', 'warehouse'))
      await assert.rejects(mysqlEast.probe('reader', 'archive'))
    }
    await probe()
    await t.test(
      'browser resolves the selected server and clears the owner view on account switch',
      async () => {
        const app = await evaluation(databases.catalog)
        try {
          await browserFlow(app)
        } finally {
          await app.close()
        }
      },
    )
    const app = await evaluation(databases.catalog)
    t.after(() => app.close())
    const owner = await login(app, 'owner')
    const reader = await login(app, 'reader')
    const view = { action: 'view' }
    const ownerView = await owner(view)
    const eastSchema = target(ownerView.catalog, 'pg-east', 'warehouse', 'reporting')
    const westSchema = target(ownerView.catalog, 'pg-west', 'warehouse', 'reporting')
    const westDatabase = target(ownerView.catalog, 'pg-west', 'warehouse')
    const eastMySQL = target(ownerView.catalog, 'mysql-east', 'warehouse')
    const westMySQL = target(ownerView.catalog, 'mysql-west', 'warehouse')
    const archive = target(ownerView.catalog, 'mysql-east', 'archive')
    const entries = [eastSchema, westSchema, westDatabase, eastMySQL, westMySQL, archive]
    assert.equal(new Set(entries.map((entry) => entry.id)).size, entries.length)
    const open = (target) => ({ action: 'open', target: target.id })
    for (const entry of entries) assert.deepEqual((await owner(open(entry))).entry, entry)
    const ids = entries.map((entry) => entry.id)
    let result = await owner({ action: 'create', name: 'All regions', entries: ids })
    const group = result.selected
    let revision = 1
    const edit = async (action, fields = {}, status) =>
      owner({ action, group, revision, ...fields }, status)
    await owner({ action: 'create', name: 'Hidden project', entries: [westDatabase.id] })
    await owner({ action: 'create', name: 'Empty project', entries: [] })
    const projected = await reader(view)
    assert.deepEqual(
      projected.groups.map((item) => item.name),
      ['All regions'],
    )
    assert.deepEqual(
      projected.groups[0].entries.map((item) => item.server),
      ['pg-east', 'mysql-east'],
    )
    const shape = JSON.stringify(projected)
    assert.doesNotMatch(
      shape,
      /pg-west|mysql-west|private_data|archive|Hidden project|Empty project|revision|order|identity|password|secret/,
    )
    assert.equal(projected.catalog.length, 3)
    assert.deepEqual(Object.keys(projected).sort(), ['catalog', 'groups', 'writable'])
    assert.deepEqual(Object.keys(projected.groups[0]).sort(), ['entries', 'id', 'name'])
    await reader(open(eastSchema), 404)
    await reader(open(westSchema), 404)
    await reader({ action: 'delete', group, revision }, 403)
    await api(app, view, null, 401)
    await owner(view, 403, 'https://example.com')
    await edit('rename', { name: 'Warehouse projects' })
    await edit('members', { entries: ids }, 409)
    revision++
    result = await edit('members', { entries: [...ids].reverse().slice(1) })
    revision++
    assert.deepEqual(
      result.groups[0].entries.map((item) => item.id),
      [...ids].reverse().slice(1),
    )
    result = await edit('move', { direction: 1, order: result.order })
    assert.deepEqual(
      result.groups.map((item) => item.name),
      ['Hidden project', 'Warehouse projects', 'Empty project'],
    )
    await edit('delete')
    assert.deepEqual(await snapshots(), before)
    await probe()

    result = await owner({
      action: 'create',
      name: 'Catalog changes',
      entries: [eastSchema.id, archive.id],
    })
    const staleGroup = result.selected
    const readerSchema = target((await reader(view)).catalog, 'pg-east', 'warehouse', 'reporting')
    await pgEast.revokeReporting()
    await reader(open(readerSchema), 404)
    assert.equal((await reader(view)).groups.length, 0)
    await pgEast.renameSchema()
    await mysqlEast.dropArchive()
    for (const entry of [eastSchema, archive]) await owner(open(entry), 404)
    result = await owner(view)
    assert.deepEqual(result.groups.find((item) => item.id === staleGroup).entries, [])
    assert.ok(target(result.catalog, 'pg-east', 'warehouse', 'renamed_report'))
    await mysqlEast.recreateArchive()
    result = await owner(view)
    assert.notEqual(target(result.catalog, 'mysql-east', 'archive').id, archive.id)
    await owner({ action: 'members', group: staleGroup, revision: 1, entries: [archive.id] }, 404)
    await owner(open(archive), 404)
    await reader({ action: 'logout' })
    await reader(view, 401)
  },
)
