import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { lock as mysqlLock } from '../mysql/readLock.mjs'
import { lock as postgresLock } from '../postgres/readLock.mjs'
import { streamClient, streamJob, streamResult } from './stream.mjs'
import { clear, list } from './locationClient.mjs'

export async function clearPending(context, api, sql) {
  const { fixture, record, sessions } = context
  const stream = streamClient(fixture, record, sessions[2])
  const lock = fixture.engine === 'postgresql' ? postgresLock : mysqlLock
  let running
  try {
    await lock(fixture, async (wait) => {
      const body = await stream.open('SELECT id FROM read_items WHERE id=19')
      running = { body, first: await streamJob(body) }
      await wait()
      const cleared = await api(clear)
      assert.deepEqual(cleared.recent, [])
    })
    assert.ok(running)
    assert.equal((await streamResult(running.body, [running.first])).terminal.kind, 'complete')
    assert.deepEqual((await api(list)).recent, [])
    await delay(100)
    assert.equal(sql.sockets(), '0')
  } finally {
    await stream.close()
  }
}
