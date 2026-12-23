import assert from 'node:assert/strict'
import { credentials } from '../identity/client.mjs'
import { password as accountPassword, redacted } from '../identity/fixture.mjs'

const production = 'Imported'
const development = 'ZZ development location'

function controls(screen, fixture) {
  const { page, field, button } = screen
  const favorites = page.getByRole('region', { name: 'Favorites', exact: true })
  const recent = page.getByRole('region', { name: 'Recent databases', exact: true })
  const breadcrumb = page.getByRole('navigation', { name: 'Workspace location' })
  const panel = button('Favorites and recent databases')
  const name = (server) =>
    [
      server,
      fixture.database,
      'PostgreSQL',
      server === production ? 'Production' : 'Development',
    ].join(' · ')
  const openButton = (list, server) =>
    list.getByRole('button', { name: 'Open ' + name(server), exact: true })
  const favoriteButton = (list, server, enabled) =>
    list.getByRole('button', {
      name: (enabled ? 'Add favorite ' : 'Remove favorite ') + name(server),
      exact: true,
    })
  const mode = () => page.getByRole('combobox', { name: 'Read mode', exact: true })
  const chooseServer = async (server) => {
    await field('Find a server').fill('')
    await page.getByRole('treeitem', { name: new RegExp('^' + server) }).click()
  }
  const show = async () => {
    if ((await panel.getAttribute('aria-expanded')) !== 'true') await panel.click()
    await favorites.waitFor()
    await recent.waitFor()
  }
  const refresh = async () => {
    const [response] = await Promise.all([
      page.waitForResponse((item) => item.url().endsWith('/api/v1/locations')),
      button('Refresh locations').click(),
    ])
    assert.equal(response.status(), 200)
    redacted(await response.text())
  }
  const read = async (expected = 200) => {
    if ((await field('Database login').inputValue()) !== fixture.user)
      await field('Database login').fill(fixture.user)
    await field('Temporary password').fill(fixture.password)
    const [response] = await Promise.all([
      page.waitForResponse((item) => item.url().endsWith('/postgresql/read')),
      button('Run read').click(),
    ])
    assert.equal(response.status(), expected)
    if (expected === 200) {
      redacted(await response.text())
      await page.locator('.read-grid').waitFor()
    } else {
      await page.getByText(/Access denied/).waitFor()
      assert.equal(await page.locator('.read-grid').count(), 0)
    }
    assert.equal(await field('Temporary password').inputValue(), '')
  }
  const readServer = async (server) => {
    await chooseServer(server)
    await button('Read data').click()
    await field('Database').fill(fixture.database)
    await read()
  }
  const open = async (server, environment) => {
    const reads = []
    const record = (request) => {
      if (/\/workspace\/[^/]+\/(read|stream)$/.test(request.url())) reads.push(request.url())
    }
    page.on('request', record)
    try {
      await openButton(favorites, server).click()
      await field('Database').waitFor()
      assert.equal(await field('Database').inputValue(), fixture.database)
      assert.equal(await field('Database login').inputValue(), '')
      assert.equal(await field('Temporary password').inputValue(), '')
      assert.equal(await page.locator('.read-grid').count(), 0)
      assert.equal(await mode().inputValue(), 'catalog')
      assert.equal(
        await page.getByRole('tab', { name: 'Data', exact: true }).getAttribute('aria-selected'),
        'true',
      )
      const path = await breadcrumb.innerText()
      assert.ok(
        path.includes(server) && path.includes(environment) && path.includes(fixture.database),
      )
      assert.equal(reads.length, 0)
    } finally {
      page.off('request', record)
    }
  }
  return {
    ...screen,
    favorites,
    recent,
    breadcrumb,
    panel,
    name,
    openButton,
    favoriteButton,
    mode,
    chooseServer,
    show,
    refresh,
    read,
    readServer,
    open,
  }
}

async function ownerLocations(state, fixture) {
  const {
    page,
    field,
    button,
    favorites,
    recent,
    breadcrumb,
    show,
    refresh,
    readServer,
    favoriteButton,
    openButton,
    open,
    read,
    mode,
  } = state
  await readServer(production)
  await show()
  await openButton(recent, production).waitFor()
  await favoriteButton(recent, production, true).click()
  await openButton(favorites, production).waitFor()
  await readServer(development)
  // While the disclosure is open, a successful read refreshes its recent entries.
  await openButton(recent, development).waitFor()
  await favoriteButton(recent, development, true).click()
  await openButton(favorites, development).waitFor()
  assert.ok((await favorites.innerText()).includes('Production'))
  assert.ok((await favorites.innerText()).includes('Development'))
  await open(production, 'Production')
  await read()
  // Opening the same connection and database is still a fresh location selection.
  await open(production, 'Production')
  await open(development, 'Development')
  await field('Database login').fill(fixture.user)
  await mode().selectOption('rows')
  await field('Table').fill('read_items')
  await read()
  assert.ok((await breadcrumb.innerText()).includes('public'))
  assert.ok((await breadcrumb.innerText()).includes('read_items'))
  await page.getByRole('button', { name: 'Inspect row 1', exact: true }).click()
  const dialog = page.getByRole('dialog')
  const heading = await dialog.innerText()
  assert.ok(
    heading.includes(development) &&
      heading.includes('Development') &&
      heading.includes(fixture.database),
  )
  await button('Close record').click()
  await button('Clear recent databases').click()
  await recent.getByText('No recent databases.', { exact: true }).waitFor()
  await openButton(favorites, production).waitFor()
  await openButton(favorites, development).waitFor()
  await open(production, 'Production')
  await field('Database login').fill(fixture.user)
  await mode().selectOption('rows')
  await field('Table').fill('private_items')
  await read(403)
  await refresh()
  await recent.getByText('No recent databases.', { exact: true }).waitFor()
  await page.setViewportSize({ width: 375, height: 820 })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await page.setViewportSize({ width: 1150, height: 860 })

  await button('My account').click()
  await button('Sign out').click()
  await field('Email').fill(credentials(1).email)
  await field('Password').fill(accountPassword)
  await button('Sign in').click()
  await button('Saved connections').click()
  // A location referring to a stale revision must stay hidden even if returned by a raced list.
  await page.route(
    '**/api/v1/locations',
    async (route) => {
      const response = await route.fetch()
      const data = await response.json()
      const original = data.favorites[0]
      data.favorites.push({
        ...original,
        connection: { ...original.connection, revision: '0'.repeat(64) },
        database: 'stale_location_fixture',
      })
      await route.fulfill({ response, json: data })
    },
    { times: 1 },
  )
  await show()
  await openButton(favorites, production).waitFor()
  await openButton(favorites, development).waitFor()
  assert.equal(await page.getByText('stale_location_fixture', { exact: true }).count(), 0)
  await recent.getByText('No recent databases.', { exact: true }).waitFor()
  await open(production, 'Production')
}

async function operatorLocations(state) {
  const { page, favorites, recent, show, readServer, favoriteButton, openButton, open } = state
  await show()
  await page.getByRole('button', { name: 'Refresh locations', exact: true }).waitFor()
  await favorites.getByText('No favorites yet.', { exact: true }).waitFor()
  assert.equal(await openButton(favorites, production).count(), 0)
  assert.equal(await openButton(favorites, development).count(), 0)
  await readServer(production)
  await openButton(recent, production).waitFor()
  await favoriteButton(recent, production, true).click()
  await openButton(favorites, production).waitFor()
  await open(production, 'Production')
  await favoriteButton(favorites, production, false).click()
  await favorites.getByText('No favorites yet.', { exact: true }).waitFor()
}

export async function locationsScreen(screen, fixture, owner) {
  await screen.page.setViewportSize({ width: 1150, height: 860 })
  const state = controls(screen, fixture)
  if (owner) await ownerLocations(state, fixture)
  else await operatorLocations(state)
  console.log(
    (owner ? 'Owner' : 'Operator') +
      ' private database locations and environment navigation passed.',
  )
}
