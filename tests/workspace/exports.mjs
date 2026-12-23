import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { client } from './client.mjs'
import { streamClient, streamJob } from './stream.mjs'
import { lock as mysqlLock } from '../mysql/readLock.mjs'
import { lock as postgresLock } from '../postgres/readLock.mjs'
import { exportFixture, exportOperation } from './exportFixture.mjs'
import { exportResult } from './exportFrames.mjs'
import { selection, verifyFiles } from './exportChecks.mjs'
import { accessChange } from './exportRevocation.mjs'
import { origin, redacted } from '../identity/fixture.mjs'

async function interruption(context, sql, stream) {
  const lock = context.fixture.engine === 'postgresql' ? postgresLock : mysqlLock
  const source = {
    kind: 'page',
    schema: sql.schema,
    table: 'read_items',
    limit: 50,
    offset: 0,
    describe: false,
    columns: ['id', 'label'],
  }
  const operation = exportOperation(source, 'csv', 50)
  await lock(context.fixture, async (wait) => {
    const body = await stream.open('', { fields: { operation } })
    const job = await streamJob(body)
    await wait()
    await stream.cancel(job.id)
    const cancelled = await exportResult(body, operation, job)
    assert.deepEqual(cancelled.terminal, { kind: 'error', code: 'cancelled' })
    assert.equal(cancelled.text, '')
    await wait(0)
  })
  await lock(context.fixture, async (wait) => {
    const body = await stream.open('', { fields: { operation } })
    await streamJob(body)
    await wait()
    await body.close()
    await wait(0)
  })
}

async function audit(context, owner) {
  const rows = context.db
    .prepare(
      "SELECT actor_id,target,message,outcome FROM audit_events WHERE action='workspace.export'",
    )
    .all()
  assert.ok(rows.some((row) => row.actor_id === 3 && row.outcome === 'failed'))
  assert.ok(rows.some((row) => row.actor_id === 1 && row.outcome === 'succeeded'))
  assert.ok(rows.some((row) => row.actor_id === 2 && row.outcome === 'succeeded'))
  assert.ok(
    rows
      .filter((row) => row.outcome === 'succeeded')
      .every((row) => {
        const counts = JSON.parse(row.message).export
        return (
          counts &&
          Number.isSafeInteger(counts.rows) &&
          counts.rows <= 200 &&
          counts.bytes <= 1048576
        )
      }),
  )
  const text = JSON.stringify(rows)
  for (const secret of ['hidden_export_sentinel', '9007199254740993', '=1+1', 'export_preview'])
    assert.ok(!text.includes(secret))
  redacted(text)
  const response = await fetch(origin + '/api/v1/audit/all/latest', { headers: { Cookie: owner } })
  assert.equal(response.status, 200)
  const result = await response.json()
  assert.ok(result.events.some((row) => row.action === 'workspace.export' && row.export?.rows > 0))
}

export async function exports(context, sql, read) {
  const { fixture, record, sessions } = context
  const [owner, admin, operator, viewer] = sessions
  const seed = exportFixture(fixture, sql)
  const selected = await selection(seed, read)
  const streams = [owner, admin].map((session) => streamClient(fixture, record, session))
  const download = (stream) => async (operation) =>
    exportResult(await stream.open('', { fields: { operation } }), operation)
  const [ownerExport, adminExport] = streams.map(download)
  const operation = exportOperation(selected)
  try {
    await streams[0].open('', { fields: { operation }, actor: operator, expected: 403 })
    await streams[0].open('', { fields: { operation }, actor: viewer, expected: 403 })
    await streams[0].open('', {
      fields: { operation: { ...operation, maxRows: 201 } },
      expected: 400,
    })
    await streams[0].open('', {
      fields: { operation: { ...operation, source: { kind: 'query', sql: 'SELECT 1' } } },
      expected: 400,
    })
    await client(fixture, record, owner)(operation, 400)
    await verifyFiles(context, selected, read, ownerExport, adminExport)
    await streams[0].open('', {
      fields: {
        operation: exportOperation({ ...selected.page, kind: 'page', columns: ['private_note'] }),
      },
      expected: 403,
    })
    const denied = await ownerExport(
      exportOperation({ ...selected.page, kind: 'page', columns: ['ungranted'] }),
    )
    assert.deepEqual(denied.terminal, { kind: 'error', code: '403' })
    assert.equal(denied.text, '')
    try {
      seed.revoke()
      const revoked = await ownerExport(operation)
      assert.deepEqual(revoked.terminal, { kind: 'error', code: '403' })
      assert.equal(revoked.text, '')
    } finally {
      seed.restore()
    }
    await interruption(context, sql, streams[0])
    await accessChange(context, sql, streams[1])
    await delay(120)
    assert.equal(sql.sockets(), '0')
    assert.equal(seed.unchanged(), '7')
    await audit(context, owner)
  } finally {
    await Promise.all(streams.map((stream) => stream.close()))
  }
  console.log(
    fixture.engine +
      ' scoped CSV/JSON exports, exact types, formula safety, row/byte bounds, denial and cleanup passed.',
  )
}
