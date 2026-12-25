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
  postgresqlReports: 'PostgreSQL reporting qualification',
  postgresql: 'PostgreSQL permissions and workspace',
  mysqlReports: 'MySQL reporting qualification',
  mysql: 'MySQL permissions and workspace',
  postgresqlJourney: 'PostgreSQL activity in Chromium',
  mysqlJourney: 'MySQL activity in Chromium',
  browser: 'Protocols, browser changes and connection templates',
  identity: 'Login, roles and two-factor authentication',
  grants: 'Independent grant comparison',
  cleanup: 'Cleanup',
}

const api = ['firstRowMs', 'completeMs', 'cancelMs', 'cleanupMs', 'peakKiB']
const ui = ['desktopEnMs', 'mobileEnMs', 'desktopHiMs', 'mobileHiMs']
const metrics = {
  postgresqlReports: api,
  mysqlReports: api,
  postgresqlJourney: ui,
  mysqlJourney: ui,
}

export function stageLabel(id, values) {
  if (typeof id !== 'string' || !Object.hasOwn(stages, id)) return null
  const keys = metrics[id]
  if (!keys) return values === undefined ? stages[id] : null
  if (!Array.isArray(values) || keys.length !== values.length) return null
  if (!keys.every((_, i) => Number.isSafeInteger(values[i]) && values[i] > 0)) return null
  if (keys === api && (values[0] > values[1] || values[2] > values[3])) return null
  return stages[id] + ' · ' + keys.map((key, index) => key + '=' + values[index]).join(' ')
}

export function passed(id, values) {
  const label = stageLabel(id, values)
  assert.ok(label, 'Missing or invalid release stage')
  if (values) console.log('Reporting qualification · ' + label)
  process.send?.({ id, values })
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
