import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { lock as mysqlLock } from '../mysql/readLock.mjs'
import { lock as postgresLock } from '../postgres/readLock.mjs'
import { streamClient, streamJob, streamResult } from './stream.mjs'
import { column, field } from './reportFixture.mjs'

export async function streamedReports(context, sql, seed, operation, compare) {
  const { fixture, record, sessions } = context
  const [, , operator] = sessions
  const stream = streamClient(fixture, record, operator)
  const open = (operation, expected = 200) => stream.open('', { fields: { operation }, expected })
  const lock = fixture.engine === 'postgresql' ? postgresLock : mysqlLock
  const blocked = {
    ...operation,
    sources: [{ schema: sql.schema, table: 'read_items' }, seed.sources[1]],
    joins: [{ kind: 'left', left: column(0, 'id'), right: column(1, 'customer_id') }],
    fields: [field('count', 0, 'id'), field('count', 1, 'id')],
  }
  try {
    const result = await streamResult(await open(operation))
    assert.deepEqual(result.terminal, { kind: 'complete', truncated: false })
    compare(result)
    await open({ ...operation, limit: 101 }, 400)

    await lock(fixture, async (wait) => {
      const body = await open(blocked)
      const first = await streamJob(body)
      await wait()
      await stream.cancel(first.id)
      const cancelled = await streamResult(body, [first])
      assert.deepEqual(cancelled.terminal, { kind: 'error', code: 'cancelled' })
      assert.equal(cancelled.columns, undefined)
      assert.deepEqual(cancelled.rows, [])
      await wait(0)
    })

    let pending
    try {
      await lock(fixture, async (wait) => {
        const body = await open(blocked)
        pending = { body, first: await streamJob(body) }
        await wait()
        seed.revoke()
      })
      assert.ok(pending)
      const denied = await streamResult(pending.body, [pending.first])
      assert.deepEqual(denied.terminal, { kind: 'error', code: '403' })
      assert.equal(denied.columns, undefined)
      assert.deepEqual(denied.rows, [])
    } finally {
      seed.restore()
    }
    await delay(120)
    assert.equal(sql.sockets(), '0')
  } finally {
    await stream.close()
  }
}
