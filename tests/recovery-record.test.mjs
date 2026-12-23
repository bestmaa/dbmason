import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync, chmodSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { verifyRecord } from '../scripts/check-recovery.mjs'

const image = 'sha256:' + 'a'.repeat(64)
const source = {
  baseline: 'ce664e6',
  revision: 'ce664e60308884a2c959c95ce42ac55e8e0f9088',
  image,
  schema: '20260728_173241_add_external_connection_endpoint',
  factor: 'verified',
}
const result = {
  durationMs: 1234,
  restoredImage: image,
  originalStorageVerified: true,
  ownerLoginVerified: true,
  grantsUnchanged: true,
}
const example = {
  installation: 'test-only',
  operator: 'test-operator',
  evidence: 'test-run',
  source,
  candidate: { revision: 'b'.repeat(40), image: 'sha256:' + 'c'.repeat(64) },
  storage: { volume: 'original', backup: 'snapshot', spaceVerified: true, locksVerified: true },
  keys: { encryptionAvailable: true, applicationSecretAvailable: true },
  engines: [
    { name: 'postgresql', version: '17.10', tls: 'verify-full' },
    { name: 'mysql', version: '8.4.10', tls: 'require' },
  ],
  ingress: 'isolated-loopback',
  writersStopped: true,
  consistentSnapshot: true,
  migratedOnce: true,
  unknownSchemaRejected: true,
  connectionIdsMatch: true,
  rolesMatch: true,
  auditMatches: true,
  setupClosed: true,
  candidateLoginVerified: true,
  factorStateVerified: true,
  grantsUnchanged: true,
  beforeCutover: { ...result, trigger: 'key-check' },
  afterCutover: { ...result, trigger: 'outage' },
}

test('require evidence for both restoration paths and an exact source schema', () => {
  verifyRecord(example)
  for (const patch of [
    { source: { ...source, baseline: 'custom' } },
    { source: { ...source, revision: 'a'.repeat(40) } },
    { source: { ...source, schema: 'unknown' } },
    { beforeCutover: undefined },
    { afterCutover: { ...result, trigger: 'test', durationMs: 0 } },
    { afterCutover: { ...example.afterCutover, restoredImage: example.candidate.image } },
    { storage: { ...example.storage, backup: 'original' } },
    { operator: '' },
    { grantsUnchanged: false },
    { keys: { ...example.keys, encryptionAvailable: false } },
    { factorStateVerified: false },
    { engines: [] },
    { keys: { ...example.keys, secret: 'private-value' } },
  ])
    assert.throws(() => verifyRecord({ ...example, ...patch }))
})

test('refuse readable or malformed records without printing private fields', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'recovery-record-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, 'private.json')
  const check = (expected) => {
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      ['scripts/check-recovery.mjs', file],
      { encoding: 'utf8' },
    )
    assert.equal(status, expected)
    assert.ok(
      ![file, 'private-value', 'test-operator'].some((value) => (stdout + stderr).includes(value)),
    )
  }
  writeFileSync(file, JSON.stringify(example), { mode: 0o600 })
  check(0)
  chmodSync(file, 0o644)
  check(1)
  chmodSync(file, 0o600)
  writeFileSync(file, 'private-value')
  check(1)
})
