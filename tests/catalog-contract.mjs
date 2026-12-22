import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { register } from 'tsx/esm/api'

register()
Object.assign(process.env, {
  CONNECTION_ENCRYPTION_KEY: randomBytes(32).toString('hex'),
  DATABASE_URL: 'file::memory:',
  DATABASE_HOST_ALLOWLIST: '127.0.0.1',
  PAYLOAD_SECRET: randomBytes(32).toString('hex'),
  DBMASON_PUBLIC_URL: 'http://127.0.0.1:39150',
})
const { workspaceEndpoints } =
  await import('../src/modules/database-manager/transport/workspaceEndpoints.ts')
const { encryptConnectionSecret } =
  await import('../src/modules/database-manager/infrastructure/security/credentialVault.ts')
const { CatalogSchema, FailureSchema } =
  await import('../apps/web/src/features/catalog/catalog.api.ts')
const route = workspaceEndpoints.find(({ path }) => path.endsWith('/workspace/catalog'))

export function legacyCatalog(engine, config, command) {
  const publicId = randomUUID()
  const encryptedSecret = encryptConnectionSecret(publicId, config)
  return async (authenticated, extra = {}) => {
    const request = new Request(
      'http://127.0.0.1/api' + route.path.replace(':connectionId', publicId),
      {
        method: 'POST',
        body: JSON.stringify({ ...command, ...extra }),
      },
    )
    const response = await route.handler(
      Object.assign(request, {
        routeParams: { connectionId: publicId },
        user: authenticated ? { id: 1, roles: ['operator'] } : null,
        payload: {
          find: async () => ({ docs: [{ id: 1, publicId, engine, encryptedSecret }] }),
          create: async () => ({}),
        },
      }),
    )
    return { status: response.status, body: await response.json() }
  }
}

export async function compareCatalog(page, api, engine, legacy) {
  const path = api + '/workspace/' + engine + '/catalog'
  const current = await page.request.get(path)
  assert.equal(current.status(), 200)
  const native = CatalogSchema.parse(await current.json())
  const old = await legacy(true)
  assert.equal(old.status, 200)
  assert.deepEqual(native, CatalogSchema.parse(old.body))
  assert.equal(native.relations.length, 1)
  const [row] = native.relations
  for (const count of [null, '0', '9007199254740993', '18446744073709551615']) {
    const data = { ...old.body, relations: [{ ...row, estimatedRows: count, sizeBytes: count }] }
    assert.deepEqual(CatalogSchema.parse(data), data)
  }
  assert.throws(() =>
    CatalogSchema.parse({ ...native, relations: [{ ...row, sizeBytes: 2 ** 53 }] }),
  )
  const pilot = await page.request.get(api + '/catalog/' + engine)
  assert.deepEqual((await pilot.json()).relations, [[row.schema, row.name, 'BASE TABLE']])
  await compareError(
    await page.request.get(path + '?sql=unexpected'),
    await legacy(true, { sql: 'unexpected' }),
  )
  await compareError(
    await page.request.post(path, {
      headers: { Origin: new URL(api).origin },
      data: 'x'.repeat(262145),
    }),
    await legacy(true, { password: 'x'.repeat(262145) }),
  )
}

export async function compareError(response, legacy) {
  assert.equal(response.status(), legacy.status)
  assert.equal(FailureSchema.parse(await response.json()).error.code, legacy.body.error.code)
}

export async function rejectUnsupported(page, api) {
  const path = api + '/workspace/'
  for (const [suffix, status, code] of [
    ['postgresql/create', 422, 'UNSUPPORTED_OPERATION'],
    ['mysql/admin', 422, 'UNSUPPORTED_OPERATION'],
    ['unknown/catalog', 404, 'UNSUPPORTED_ENGINE'],
  ]) {
    const denied = await page.request.get(path + suffix)
    assert.equal(denied.status(), status)
    assert.deepEqual(await denied.json(), { error: { code } })
  }
  const request = (url, data) =>
    page.request.post(url, { data, headers: { Origin: new URL(api).origin } })
  assert.equal((await request(api + '/session', 'x'.repeat(1025))).status(), 413)
  assert.equal((await request(api + '/catalog/mysql', 'x'.repeat(65537))).status(), 413)
  assert.equal((await request(path + 'mysql/catalog', '')).status(), 405)
}
