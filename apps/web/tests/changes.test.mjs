import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const root = fileURLToPath(new URL('../', import.meta.url))
const server = await createServer({ root, configFile: false, server: { middlewareMode: true } })
after(() => server.close())
const { change, csvRows, InputError, jsonRows, readImport, SizeError } = await server.ssrLoadModule(
  '/src/features/connections/slots/changes/changes.logic.ts',
)
const { failure, report } = await server.ssrLoadModule(
  '/src/features/connections/slots/changes/useChanges.ts',
)

const target = {
  database: 'app',
  user: 'writer',
  schema: 'public',
  table: 'records',
  duplicates: 'skipExact',
}
const batch = { ...target, operation: 'import', rows: [{ id: '12' }, { id: '13' }] }

test('recovery keeps the import target and ordered statuses without retaining input values', () => {
  const draft = { ...batch, password: 'sensitive', confirm: 'single use' }
  assert.deepEqual(report(draft), {
    target,
    status: 'failed',
    outcomes: ['notApplied', 'notApplied'],
  })
  const outcomes = ['inserted', 'skipped']
  assert.deepEqual(report(draft, outcomes, 'verified'), { target, status: 'verified', outcomes })
  assert.deepEqual(failure(new Error('409'), true), { issue: 'stale' })
  for (const message of ['502', '503', '504', 'timeout', 'lost response']) {
    assert.deepEqual(failure(new Error(message), true), { issue: 'uncertain' })
    assert.deepEqual(failure(new Error(message), false), { issue: 'previewFailed' })
  }
  const requestId = 'a'.repeat(32)
  assert.deepEqual(failure(new Error('audit/' + requestId), true), {
    issue: 'uncertain',
    requestId,
  })
})

test('cancelling an import preview aborts its request without applying', async (t) => {
  const controller = new AbortController()
  const fetch = t.mock.method(globalThis, 'fetch', (_, init) => {
    assert.equal(Object.hasOwn(JSON.parse(init.body), 'confirm'), false)
    return new Promise((_, reject) => {
      init.signal.addEventListener('abort', () => reject(init.signal.reason), { once: true })
    })
  })
  const pending = change({ id: 'id', revision: 'r' }, batch, 'temporary', controller.signal)
  controller.abort()
  await assert.rejects(pending, { name: 'AbortError' })
  assert.equal(fetch.mock.callCount(), 1)
})

test('a malformed apply response cannot be treated as a successful or retryable batch', async (t) => {
  const reply = { keys: ['id'], before: [null, null], results: ['ready', 'skipped'] }
  for (const status of ['verified', 'blocked']) {
    const fetch = t.mock.method(globalThis, 'fetch', () => Response.json({ ...reply, status }))
    const signal = new AbortController().signal
    await assert.rejects(
      change({ id: 'id', revision: 'r' }, batch, 'temporary', signal, 'proof'),
      (error) => failure(error, true).issue === 'uncertain',
    )
    fetch.mock.restore()
  }
})

test('CSV preserves quoted newlines, Unicode, empty values and the null marker', () => {
  const source = '\uFEFFid,note,label\r\n1,"एक, ""दो""\nतीन",\\N\r\n2,,"\\N"\r\n'
  assert.deepEqual(csvRows(source), [
    { id: '1', note: 'एक, "दो"\nतीन', label: null },
    { id: '2', note: '', label: '\\N' },
  ])
})

test('CSV rejects ambiguous headers, malformed quoting, and mismatched rows', () => {
  for (const source of [
    'id,id\n1,2',
    'id, note\n1,two',
    'id,note\n1,"open',
    'id,note\n1,"closed"bad',
    'id,note\n1',
  ]) {
    assert.throws(() => csvRows(source), InputError)
  }
})

test('JSON keeps precise strings and null while rejecting duplicate or non-scalar fields', () => {
  assert.deepEqual(jsonRows('{"id":"2147483647","text":null}', false), [
    { id: '2147483647', text: null },
  ])
  assert.deepEqual(jsonRows('[{"id":"1","text":"😀"},{"text":"","id":"2"}]', true), [
    { id: '1', text: '😀' },
    { id: '2', text: '' },
  ])
  for (const source of [
    '{"id":1}',
    '{"id":"1","\\u0069d":"2"}',
    '{"id":[]}',
    '{"id":null,}',
    '{"id":"\\uD800"}',
    '{"id":"\\u0000"}',
  ]) {
    assert.throws(() => jsonRows(source, false), InputError)
  }
  assert.throws(() => jsonRows('[{"id":"1"},{"other":"2"}]', true), InputError)
  assert.throws(() => jsonRows('[]', true), InputError)
})

test('applies byte and record bounds before sending and rejects malformed UTF-8', async () => {
  assert.throws(() => csvRows('id\n' + '1\n'.repeat(26)), SizeError)
  assert.throws(() => jsonRows(JSON.stringify({ text: '😀'.repeat(257) }), false), SizeError)
  await assert.rejects(readImport(new File([new Uint8Array([0xff])], 'records.csv')), InputError)
  await assert.rejects(readImport(new File(['x'.repeat(8193)], 'records.csv')), SizeError)
  const selection = {
    database: 'app',
    user: 'writer',
    schema: 'public',
    table: 'records',
    operation: 'insert',
    duplicates: 'reject',
    rows: [{ id: '1' }],
  }
  await assert.rejects(
    change({ id: 'id', revision: 'r' }, selection, 'é'.repeat(4096), new AbortController().signal),
    SizeError,
  )
})
