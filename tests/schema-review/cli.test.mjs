import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'

test('offline files round trip and reject stale proofs without disclosing input', () => {
  const folder = mkdtempSync(join(tmpdir(), 'schema-review-'))
  const cli = resolve('scripts/schema-review/cli.mjs')
  const run = (...args) =>
    spawnSync(process.execPath, [cli, ...args], { cwd: folder, encoding: 'utf8' })
  const save = (name, value) => writeFileSync(join(folder, name), JSON.stringify(value))
  try {
    const target = { engine: 'mysql', database: 'workshop', schema: 'workshop' }
    const header = { ...target, kind: 'scope', actor: 'reviewer', count: 0 }
    save('policy', { ...target, allowDrop: false })
    save('steps', [
      { kind: 'createTable', table: 'items', columns: [{ name: 'id', type: 'integer' }] },
    ])
    save('before', header)
    const args = ['before', 'steps', 'policy']
    const preview = JSON.parse(run('preview', ...args).stdout)
    save('proof', { revision: preview.revision, drops: [] })
    assert.equal(JSON.parse(run('recheck', ...args, 'proof').stdout).status, 'rechecked')
    assert.equal(JSON.parse(run('inspect', ...args, 'before').stdout).applied, 0)
    save('before', { ...header, actor: 'another' })
    const stale = run('recheck', ...args, 'proof')
    assert.equal(stale.status, 1)
    assert.match(stale.stderr, /Stale review/)
    assert.equal(stale.stdout, '')
    save('steps', [{ kind: 'execute', text: 'sensitive_material' }])
    const invalid = run('preview', ...args)
    assert.equal(invalid.status, 1)
    assert.doesNotMatch(invalid.stdout + invalid.stderr, /sensitive_material/)
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})
