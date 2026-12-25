import assert from 'node:assert/strict'
import { test } from 'node:test'
import { candidate, qualification } from '../../scripts/engine-review/contract.mjs'

const valid = {
  engine: candidate.engine,
  version: candidate.version,
  identity: 'review_reader@localhost',
  namespace: 'demo',
  readOnly: true,
  tables: ['inventory'],
}

test('unknown operations never reach the adapter', async () => {
  let count = 0
  const request = qualification({
    inspect: async () => {
      count++
      return valid
    },
  })
  for (const operation of ['query', 'grant', 'write', 'delete', 'backup', 'constructor', null]) {
    assert.equal(await request(operation), null)
  }
  assert.equal(count, 0)
})

test('a changed version, identity, namespace, visibility or engine withdraws the capability', async () => {
  for (const delta of [
    { version: '11.4.13' },
    { engine: 'mysql' },
    { readOnly: false },
    { identity: 'admin' },
    { namespace: 'other' },
    { tables: ['inventory', 'secret'] },
    { tables: [] },
    { tables: ['secret'] },
  ]) {
    const request = qualification({ inspect: async () => ({ ...valid, ...delta }) })
    assert.deepEqual((await request('capabilities')).operations, [])
    assert.equal(await request('catalog'), null)
  }
})

test('a failed recheck hides the result and carries no previous authority', async () => {
  let available = true
  const request = qualification({
    async inspect() {
      if (available) return valid
      throw new Error('private_marker')
    },
  })
  assert.deepEqual(await request('catalog'), { tables: ['inventory'] })
  available = false
  assert.equal(await request('catalog'), null)
  const result = await request('capabilities')
  assert.equal(result.supported, false)
  assert.deepEqual(result.operations, [])
  assert.doesNotMatch(JSON.stringify(result), /private_marker/)
})
