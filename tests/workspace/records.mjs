import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { protect } from '../identity/fixture.mjs'
import { seed as postgres } from '../postgres/records.mjs'
import { seed as mysql } from '../mysql/records.mjs'

export const fields = [
  'id',
  'amount',
  'moment',
  'zoned',
  'note',
  'document',
  'blank',
  'missing',
  'clipped',
]
export async function records(fixture, ctx, read, viewer) {
  const schema = ctx.schema
  const marker = randomBytes(20).toString('hex')
  protect(marker)
  const pg = fixture.engine === 'postgresql'
  const control = (pg ? postgres : mysql)(fixture, ctx.sql, marker)
  const readPage = async (table, row = 0) => {
    const { columns, rows, page } = await read({
      kind: 'search',
      page: { schema, table, columns: [], limit: 50, offset: 0, describe: true },
      criteria: { sort: [], filters: [], after: [] },
    })
    const clipped = columns
      .map((_, i) => i)
      .filter((i) => page.clipped.includes(row * columns.length + i))
    return { kind: 'confirm', schema, table, columns, values: rows[row], relation: '', clipped }
  }
  const sample = await readPage('drawer_items')
  assert.deepEqual(sample.columns, fields)
  assert.deepEqual(sample.clipped, [8])
  assert.equal(sample.values[0], '9007199254740993')
  assert.equal(sample.values[1], '12345678901234567890123456.12345678')
  assert.equal(sample.values[2], '2024-02-29 12:34:56.123456' + (pg ? '+00' : ''))
  const ok = { columns: [], rows: [], truncated: false }
  assert.deepEqual(await read(sample), ok)
  await viewer(sample, 403)
  const subset = (column, value) => ({ ...sample, columns: [column], values: [value], clipped: [] })
  for (const field of ['password_hash', 'withheld']) await read(subset(field, 'guess'), 403)
  await read({ ...sample, clipped: [] }, 403)
  await read({ ...sample, clipped: [9] }, 400)
  await read({ ...sample, relation: 'x' }, 400)
  await read({ ...sample, columns: [] }, 400)
  await read({ ...sample, values: [] }, 400)
  await read(subset('note', 'x'.repeat(1025)), 400)
  await read(subset('note', 'ANOTHER RECORD'), 403)
  await read(subset('note', 'another record '), 403)
  await read(subset('missing', ''), 403)
  await read(subset('blank', null), 403)
  const second = await readPage('drawer_items', 1)
  const view = await readPage('drawer_view')
  assert.deepEqual(await read(view), ok)
  control.change()
  await read(second, 403)
  control.revoke()
  try {
    await read(sample, 403)
    await read(view, 403)
  } finally {
    control.restore()
  }
  assert.deepEqual(await read(sample), ok)
  console.log(
    fixture.engine + ' record snapshot, exact matching, revocation and projection checks passed.',
  )
}
