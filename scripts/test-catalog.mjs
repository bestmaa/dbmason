import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from '@playwright/test'

import {
  compareCatalog,
  compareError,
  legacyCatalog,
  rejectUnsupported,
} from '../tests/catalog-contract.mjs'
import { baseline, passed } from '../tests/release/matrix.mjs'
import { mysqlCases, postgresCases } from '../tests/connections/doctorFixture.mjs'
import { certificates, configureTLS } from '../tests/connections/tls.mjs'
import { mysqlFixture } from '../tests/mysql/catalogFixture.mjs'
import { postgresFixture } from '../tests/postgres/catalogFixture.mjs'

const migrations = baseline(process.argv[2])
const fixtures = []
const id = randomBytes(8).toString('hex')
const key = randomBytes(32).toString('hex')
const origin = 'http://127.0.0.1:39150'
const files = ['postgres', 'mysql']
const env = { DBMASON_LAUNCH_KEY: key }
const started = []
const legacy = new Map()
const docker = (args, input) =>
  execFileSync('docker', args, { encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'] }).trim()

function launch(engine, pair) {
  const pg = engine === 'postgres'
  const config = [
    'compose',
    '--project-name',
    'dbmason-catalog-' + engine + '-' + id,
    '--file',
    'docker-compose.' + engine + '-test.yml',
  ]
  const port = pg ? 25450 : 23350
  const target = pg ? 5432 : 3306
  const admin = randomBytes(24).toString('hex')
  const settings = {
    HOME: process.env.HOME,
    PATH: process.env.PATH,
    DOCKER_HOST: process.env.DOCKER_HOST,
    [engine.toUpperCase() + '_TEST_PASSWORD']: admin,
    [engine.toUpperCase() + '_TEST_PORT']: String(port),
    [engine.toUpperCase() + '_TEST_DATABASE']: 'dbmason_test_control_' + id,
    POSTGRES_TEST_USER: 'db_control_test_admin',
  }
  const compose = (...args) =>
    execFileSync('docker', [...config, ...args], {
      env: settings,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim()
  assert.equal(compose('ps', '-aq'), '')
  for (const kind of ['network', 'volume']) {
    assert.equal(
      docker([kind, 'ls', '-q', '--filter', 'label=com.docker.compose.project=' + config[2]]),
      '',
    )
  }
  compose('up', '-d', '--wait', '--wait-timeout', '90')
  const container = compose('ps', '-q', engine + '-test')
  const info = JSON.parse(docker(['inspect', container]))[0]
  assert.equal(info.Config.Labels['com.dbmason.purpose'], 'integration-testing-only')
  assert.equal(info.Config.Labels['com.docker.compose.project'], config[2])
  assert.equal(docker(['port', container, String(target)]), '127.0.0.1:' + port)
  const mount = info.Mounts.find((m) => m.Name === config[2] + '_' + engine + '-test-data')
  assert.equal(mount?.Type, 'volume')
  assert.ok(
    info.Config.Env.includes(
      (pg ? 'POSTGRES_DB=' : 'MYSQL_DATABASE=') + 'dbmason_test_control_' + id,
    ),
  )
  started.push(() => {
    assert.equal(compose('ps', '-aq'), container)
    compose('down', '--volumes')
    for (const kind of ['container', 'network', 'volume']) {
      const flags = kind === 'container' ? '-aq' : '-q'
      assert.equal(
        docker([kind, 'ls', flags, '--filter', 'label=com.docker.compose.project=' + config[2]]),
        '',
      )
    }
  })
  const user = 'reader_' + id
  const database = 'dbmason_test_' + id
  const password = randomBytes(24).toString('hex')
  const execute = (args, sql) => docker(['exec', '-i', container, ...args], sql)
  const provision = pg ? postgresFixture : mysqlFixture
  provision(execute, database, user, password)
  configureTLS(execute, pg, pair)
  fixtures.push({
    execute,
    engine: pg ? 'postgresql' : 'mysql',
    username: pg ? 'db_control_test_admin' : 'root',
    secret: admin,
    user,
    password,
    database,
    port,
  })
  legacy.set(
    pg ? 'postgresql' : 'mysql',
    legacyCatalog(
      pg ? 'postgresql' : 'mysql',
      {
        database: 'dbmason_test_control_' + id,
        username: pg ? 'db_control_test_admin' : 'root',
        host: '127.0.0.1',
        port,
        password: admin,
        sslMode: pg ? 'disable' : 'require',
      },
      { database, principal: pg ? user : user + '@%', password },
    ),
  )
  const prefix = pg ? 'DBMASON_PG_' : 'DBMASON_MYSQL_'
  for (const [field, value] of Object.entries({
    USER: user,
    DATABASE: database,
    PORT: port,
    PASSWORD: password,
  })) {
    env[prefix + field] = String(value)
  }
}

async function verify(browser) {
  const page = await browser.newPage()
  page.setDefaultTimeout(8000)
  await page.goto(origin)
  const api = origin + '/api/v1'
  const denied = await page.request.get(api + '/catalog/postgresql')
  assert.equal(denied.status(), 401)
  assert.equal((await denied.body()).length, 0)
  for (const [engine, handler] of legacy) {
    await compareError(
      await page.request.get(api + '/workspace/' + engine + '/catalog'),
      await handler(false),
    )
  }
  const login = (data, source) =>
    page.request.post(api + '/session', { data, headers: { Origin: source } })
  assert.equal((await login('invalid', origin)).status(), 401)
  assert.equal((await login(key, 'https://example.invalid')).status(), 403)
  await page.getByLabel('One-time launch key').fill(key)
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Sign out' }).waitFor()
  await rejectUnsupported(page, api)
  for (const [engine, handler] of legacy) await compareCatalog(page, api, engine, handler)
  await page.getByRole('cell', { name: 'projects' }).waitFor()
  assert.equal((await login(key, origin)).status(), 401)
  assert.equal(await page.getByText('private_items').count(), 0)
  await page.getByRole('button', { name: 'MySQL' }).click()
  await page.getByRole('cell', { name: 'invoices' }).waitFor()
  assert.equal(await page.getByRole('cell', { name: 'projects' }).count(), 0)
  assert.equal(await page.getByText('private_items').count(), 0)
  await page.getByRole('searchbox').fill('no matches')
  await page.getByText('No visible objects match this view.').waitFor()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await page.getByLabel('One-time launch key').waitFor()
  assert.equal((await page.request.get(api + '/catalog/mysql')).status(), 401)
  console.log('Catalog session, both engines, filtering and access checks passed.')
}

let server
let browser
try {
  const endpoint =
    process.env.DOCKER_HOST ||
    docker(['context', 'inspect', '--format', '{{.Endpoints.docker.Host}}'])
  assert.ok(endpoint.startsWith('unix:///'), 'Use a local Docker socket')
  assert.ok(!process.env.DOCKER_CONTEXT, 'Unset DOCKER_CONTEXT before testing')
  for (const port of [39150, 25450, 23350]) {
    await new Promise((resolve, reject) => {
      const socket = createServer()
      socket.once('error', reject)
      socket.listen(port, '127.0.0.1', () => socket.close(resolve))
    })
  }
  const pair = certificates()
  started.push(pair.cleanup)
  for (const engine of files) launch(engine, pair)
  passed('fixtures')
  const checkPostgres = await postgresCases(fixtures[0])
  const checkMysql = mysqlCases(fixtures[1])
  passed('startup')
  env.DBMASON_DATABASE_CA = pair.ca
  env.DATABASE_HOST_ALLOWLIST = 'localhost,127.0.0.1'
  const binary = resolve(process.env.CARGO_TARGET_DIR || 'apps/api/target', 'debug/dbmason-api')
  server = spawn(binary, [], { env, stdio: 'inherit' })
  server.on('error', () => {
    throw new Error('Build the catalog API before running the browser test')
  })
  for (let attempt = 0; attempt < 80; attempt++) {
    await delay(50)
    assert.equal(server.exitCode, null)
    if (
      await fetch(origin)
        .then((r) => r.ok)
        .catch(() => false)
    )
      break
  }
  browser = await chromium.launch({ channel: 'chromium' })
  assert.equal(server.exitCode, null)
  await verify(browser)
  passed('catalog')
  const stopped = once(server, 'close')
  server.kill()
  await stopped
  server = undefined
  const { verifyConnections } = await import('../tests/connections/index.mjs')
  await verifyConnections(browser, binary, env, fixtures, migrations)
  passed('browser')
  const { verifyIdentity } = await import('../tests/identity/index.mjs')
  await verifyIdentity(browser, binary, env, migrations)
  passed('identity')
  checkPostgres()
  checkMysql()
  passed('grants')
} catch (error) {
  if (error?.cmd || error?.stdout)
    throw new Error('Fixture command failed. Check the isolated Compose projects.')
  throw error
} finally {
  const cleanup = [() => browser?.close(), () => server?.kill(), ...started]
  const results = await Promise.allSettled(cleanup.map(async (stop) => stop()))
  assert.ok(
    results.every((result) => result.status === 'fulfilled'),
    'Fixture cleanup failed',
  )
  if (started.length) passed('cleanup')
}
