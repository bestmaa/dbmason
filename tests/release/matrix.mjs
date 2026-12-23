import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

export const baselines = new Map([
  ['v0.2.1', 1],
  ['ce664e6', 3],
  ['current', 4],
])

export const stages = {
  fixtures: 'Isolated PostgreSQL and MySQL fixtures',
  startup: 'Schema startup and independent grants',
  catalog: 'Catalog and launch session',
  postgresql: 'PostgreSQL permissions and workspace',
  mysql: 'MySQL permissions and workspace',
  browser: 'Protocols, browser changes and connection templates',
  identity: 'Login, roles and two-factor authentication',
  grants: 'Independent grant comparison',
  cleanup: 'Cleanup',
}

export function passed(id) {
  assert.ok(Object.hasOwn(stages, id))
  process.send?.(id)
}

export function baseline(name = 'current') {
  const count = baselines.get(name)
  assert.ok(count, 'Unknown release baseline')
  const files = [
    ['20260720_095859_initial', '1dae11e87719ab88487a4a3408cae7a1f9887feb8a3117eae6310abaea1bc57b'],
    [
      '20260728_115052_add_two_factor_auth',
      '4d31661f907804d7eb3e8d9e8c1945692fb0f385797624620c7eb08cbb0ac86e',
    ],
    [
      '20260728_173241_add_external_connection_endpoint',
      'd4324d6d6bf9a93ec6726293cb70b10a2cb5ed9cf26f57ba8aa48d77bfc15569',
    ],
  ]
  for (const [file, digest] of files.slice(0, count)) {
    const source = readFileSync('src/migrations/' + file + '.ts', 'utf8').replaceAll('\r\n', '\n')
    assert.equal(
      createHash('sha256').update(source).digest('hex'),
      digest,
      'Changed baseline migration',
    )
  }
  return count
}
