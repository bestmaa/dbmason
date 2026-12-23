import assert from 'node:assert/strict'
import { preview } from './reportFixture.mjs'
import { exportOperation } from './exportFixture.mjs'

export async function selection(seed, read) {
  const page = {
    schema: seed.schema,
    table: seed.table,
    limit: 200,
    offset: 0,
    columns: [],
    describe: true,
  }
  const base = { kind: 'search', page, criteria: { filters: [], sort: [], after: [] } }
  const metadata = await read(base)
  assert.ok(!metadata.columns.includes('private_note'))
  const ids = Object.fromEntries(metadata.search.fields.map((field) => [field.name, field.id]))
  const columns = ['id', 'label', 'amount', 'optional_text', 'payload'].map((name) => ids[name])
  assert.ok(columns.every(Boolean))
  return {
    ...base,
    page: { ...page, columns },
    criteria: {
      ...base.criteria,
      filters: [{ field: ids.id, op: 'lte', values: ['6'] }],
      sort: [{ field: ids.id, direction: 'asc' }],
    },
  }
}

function parse(exported) {
  assert.equal(exported.terminal.kind, 'complete')
  const data = JSON.parse(exported.text)
  assert.equal(data.rows.length, exported.terminal.rows)
  assert.equal(data.truncated, exported.terminal.truncated)
  return data
}

export async function verifyFiles(context, source, read, ownerExport, adminExport) {
  const grid = await read(source)
  const json = await ownerExport(exportOperation(source))
  const csv = await adminExport(exportOperation(source, 'csv'))
  const data = parse(json)
  assert.deepEqual(data.columns, grid.columns)
  assert.deepEqual(
    data.rows.map((row) => row[0]),
    grid.rows.map((row) => Number(row[0])),
  )
  assert.equal(data.rows.length, 6)
  assert.equal(data.rows[0][1], '=1+1')
  assert.match(json.text, /9007199254740993/)
  assert.equal(data.rows[0][3], null)
  assert.equal(data.rows[0][4].flag, true)
  assert.equal(data.rows[1][1], 'quote "line"\nनमस्ते')
  assert.equal(data.rows[1][2], -42)
  assert.equal(data.rows[4][3], '\u0001')
  assert.equal(csv.terminal.kind, 'complete')
  assert.equal(csv.terminal.rows, 6)
  assert.match(csv.text, /'=1\+1/)
  assert.match(csv.text, /'\+SUM\(1,1\)/)
  assert.match(csv.text, /quote ""line""\r?\nनमस्ते/)
  assert.match(csv.text, /9007199254740993/)
  for (const text of [csv.text, json.text]) {
    assert.ok(!text.includes('hidden_export_sentinel'))
    assert.ok(!text.includes('private_note'))
  }

  const limited = parse(await ownerExport(exportOperation(source, 'json', 2)))
  assert.equal(limited.rows.length, 2)
  assert.equal(limited.truncated, true)
  const capped = parse(await ownerExport(exportOperation(source, 'json', 200, 1024)))
  assert.ok(capped.rows.length < 6)
  assert.equal(capped.truncated, true)
  const clipped = parse(
    await ownerExport(
      exportOperation({ ...source, criteria: { ...source.criteria, filters: [] } }),
    ),
  )
  assert.equal(clipped.rows.length, 6)
  assert.equal(clipped.truncated, true)

  const { fixture } = context
  const pg = fixture.engine === 'postgresql'
  const report = preview([
    { schema: pg ? 'report_sales' : fixture.database, table: 'report_orders' },
    { schema: pg ? 'report_lookup' : fixture.database + '_reports', table: 'report_matches' },
  ])
  const visible = await read(report)
  const downloaded = parse(await adminExport(exportOperation(report, 'json', 100)))
  assert.deepEqual(downloaded.columns, visible.columns)
  const normalized = (rows) =>
    rows
      .map(([day, count, sum, matches]) =>
        JSON.stringify([day, Number(count), Number(sum), Number(matches)]),
      )
      .sort()
  assert.deepEqual(normalized(downloaded.rows), normalized(visible.rows))
}
