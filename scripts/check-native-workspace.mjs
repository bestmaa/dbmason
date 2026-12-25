import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const cli = resolve('apps/web/node_modules/@srijika/cli/dist/cli.mjs')
const run = (...args) =>
  JSON.parse(
    execFileSync(process.execPath, [cli, 'workspace', ...args, '--json'], { encoding: 'utf8' }),
  )
const expected = [
  { id: 'api', root: 'api', kind: 'api' },
  { id: 'web', root: 'web', kind: 'react' },
]
const registry = JSON.parse(readFileSync('apps/srijika.workspace.json', 'utf8'))
assert.equal(registry.version, 3)
const discovered = run('discover', 'apps')
assert.equal(discovered.source, 'mixed')
assert.deepEqual(discovered.apps, expected)
const preview = run('sync', 'apps')
assert.equal(preview.applied, false)
for (const key of ['added', 'removed', 'moved', 'conflicts', 'changedFiles'])
  assert.deepEqual(
    preview[key],
    [],
    'Review the Srijika workspace preview before updating the registry',
  )
const graph = run('graph', 'apps', '--limit', '1')
assert.ok(graph.nodeCount > 0 && graph.edgeCount > 0)
console.log('Srijika workspace verified for api and web')
