import assert from 'node:assert/strict'
import { test } from 'node:test'
import { measureOverlap } from './qualification.mjs'

test('a slow report cannot postpone cancellation until the reader lock expires', async () => {
  const owner = 'reader'
  const readerId = '1'.repeat(32)
  const events = []
  const reader = [
    { kind: 'job', id: readerId },
    { kind: 'error', code: 'cancelled' },
  ]
  const report = [
    { kind: 'job', id: '2'.repeat(32) },
    { kind: 'columns', columns: ['count(s1.id)', 'sum(s2.points)'] },
    { kind: 'rows', rows: [['1250', '3750']] },
    { kind: 'complete', truncated: false },
  ]
  const stream = {
    async open(_, options) {
      const frames = options.actor === owner ? reader : report
      return {
        async next() {
          const frame = frames.shift() ?? null
          if (frames === report && frame?.kind === 'job') events.push('acknowledged')
          if (frame?.kind === 'rows') {
            await new Promise((resolve) => setImmediate(resolve))
            assert.ok(events.includes('cancelled'))
          }
          return frame
        },
      }
    },
    async cancel(id, status, actor) {
      assert.equal(id, readerId)
      assert.equal(status, actor === owner ? 204 : 409)
      events.push(actor === owner ? 'cancelled' : 'denied')
    },
  }
  const times = await measureOverlap(stream, {}, owner, async (count = 1) => {
    events.push(count)
  })
  assert.deepEqual(events, [1, 'denied', 'acknowledged', 1, 'cancelled', 0])
  assert.equal(times.length, 4)
  assert.ok(times[0] <= times[1] && times[2] <= times[3])
  assert.deepEqual([reader, report], [[], []])
})
