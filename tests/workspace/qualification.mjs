import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { lock as mysqlLock } from '../mysql/readLock.mjs'
import { lock as postgresLock } from '../postgres/readLock.mjs'
import { passed } from '../release/matrix.mjs'
import { client } from './client.mjs'
import { exportOperation } from './exportFixture.mjs'
import { exportResult } from './exportFrames.mjs'
import { filters, seedActivity } from './qualificationFixture.mjs'
import { streamClient, streamJob, streamResult } from './stream.mjs'

const elapsed = (start) => Math.ceil(performance.now() - start)
const totals = ({ columns, rows }) => {
  assert.deepEqual(columns, ['count(s1.id)', 'sum(s2.points)'])
  assert.equal(rows.length, 1)
  assert.deepEqual(rows[0].map(Number), [1250, 3750])
}

async function policy(context, read, seed, stream) {
  const { fixture, record, sessions } = context
  const { report } = seed
  const source = report.sources[0]
  const base = {
    kind: 'search',
    page: { ...source, columns: [], offset: 0, limit: 50, describe: true },
    criteria: { filters: [], sort: [], after: [] },
  }
  const first = await read(base)
  assert.deepEqual(first.columns, ['id', 'team_id', 'exercise', 'training_date', 'detail'])
  assert.ok(first.page.more && first.page.clipped.length === 1)
  const lookup = new Map(first.search.fields.map(({ name, id }) => [name, id]))
  const filtered = await read({
    ...base,
    criteria: {
      ...base.criteria,
      filters: filters.map(([name, value]) => ({
        field: lookup.get(name),
        op: 'eq',
        values: [value],
      })),
    },
  })
  assert.equal(filtered.rows.length, 50)
  assert.ok(filtered.rows.every(([id], index) => Number(id) === 4 * (index + 1)))
  const { inspection } = await read({ ...source, kind: 'inspect' })
  assert.equal(inspection.links.length, 1)
  const relation = inspection.links[0].id
  const teams = await read({ ...source, kind: 'related', relation, offset: 0 })
  assert.equal(teams.rows.length, 2)
  for (const name of ['private_note', 'withheld']) {
    await read({ kind: 'query', sql: 'SELECT ' + name + ' FROM training_events' }, 403)
    await read(
      { ...source, kind: 'confirm', columns: [name], values: ['guess'], clipped: [], relation: '' },
      403,
    )
  }
  await client(fixture, record, sessions[3])(report, 403)
  totals(await read(report))
  const operation = exportOperation(report, 'json', 100)
  const download = async () =>
    exportResult(await stream.open('', { fields: { operation } }), operation)
  const file = await download()
  assert.equal(file.terminal.kind, 'complete')
  totals(JSON.parse(file.text))
  try {
    seed.revoke()
    await read(report, 403)
    const denied = await download()
    assert.deepEqual(denied.terminal, { kind: 'error', code: '403' })
    assert.equal(denied.bytes, 0)
  } finally {
    seed.restore()
  }
}

export async function measureOverlap(stream, report, actor, wait) {
  const blocked = await stream.open('SELECT id FROM read_items', { actor })
  const job = await streamJob(blocked)
  await wait()
  await stream.cancel(job.id, 409)
  const start = performance.now()
  const body = await stream.open('', { fields: { operation: report } })
  const first = await streamJob(body)

  async function consumeReport() {
    const columns = await body.next()
    const data = await body.next()
    assert.ok(data?.kind === 'rows' && data.rows.length > 0)
    const firstRow = elapsed(start)
    const result = await streamResult(body, [first, columns, data])
    const complete = elapsed(start)
    assert.deepEqual(result.terminal, { kind: 'complete', truncated: false })
    totals(result)
    return [firstRow, complete]
  }

  async function cancelReader() {
    // Confirm overlap at report admission. MySQL can expire the lock before the final row.
    await wait()
    const cancel = performance.now()
    await stream.cancel(job.id, 204, actor)
    const stopped = await streamResult(blocked, [job])
    const cancelled = elapsed(cancel)
    assert.deepEqual(stopped.terminal, { kind: 'error', code: 'cancelled' })
    assert.equal(stopped.rows.length, 0)
    await wait(0)
    return [cancelled, elapsed(cancel)]
  }

  const [reading, stopping] = await Promise.all([consumeReport(), cancelReader()])
  return [...reading, ...stopping]
}

async function concurrent({ fixture, sessions }, report, stream, sql) {
  const lock = fixture.engine === 'postgresql' ? postgresLock : mysqlLock
  let times
  await lock(fixture, async (wait) => {
    times = await measureOverlap(stream, report, sessions[2], wait)
  })
  for (let i = 0; i < 20 && sql.sockets() !== '0'; i++) await delay(25)
  assert.equal(sql.sockets(), '0')
  return times
}

export async function qualifyReports(context, sql, read) {
  const { fixture, record, sessions, pid } = context
  const seed = seedActivity(fixture, sql)
  const stream = streamClient(fixture, record, sessions[1])
  try {
    await policy(context, read, seed, stream)
    const times = await concurrent(context, seed.report, stream, sql)
    const status = readFileSync('/proc/' + pid + '/status', 'utf8')
    const peak = Number(status.match(/VmHWM:\s+(\d+)/)[1])
    assert.equal(seed.count(), fixture.engine === 'postgresql' ? '5001' : '5000')
    passed(fixture.engine + 'Reports', [...times, peak])
  } finally {
    await stream.close()
  }
}
