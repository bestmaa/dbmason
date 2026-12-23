import { useState } from 'react'
import type { Source, Branch, Cursor, PageData, ReadResult } from '../reader.logic'
import { environmentLabel } from '../reader.logic'

export function useReaderRecord(
  source: Source,
  branch: Branch,
  cursor: Cursor,
  result: ReadResult | undefined,
) {
  const [record, setRecord] = useState<ReturnType<typeof snapshot>>()
  function inspect(row: number, origin: HTMLButtonElement) {
    if (result && 'page' in result && origin.form) {
      setRecord(snapshot(source, new FormData(origin.form), branch, cursor, result, row, origin))
    }
  }
  return { record, setRecord, inspect }
}
function snapshot(
  source: Source,
  form: FormData,
  branch: Branch,
  cursor: Cursor,
  data: PageData,
  row: number,
  origin: HTMLButtonElement,
) {
  const values = data.rows[row]
  if (!values || values.length !== data.columns.length) return
  const field = (name: string) => String(form.get(name) ?? '')
  const database = branch.path[0] ?? field('database')
  const schema = source.engine === 'mysql' ? database : (branch.path[1] ?? field('schema'))
  const table = branch.table ?? field('table')
  const { columns } = data
  const clipped = columns
    .map((_, i) => i)
    .filter((i) => data.page.clipped.includes(row * columns.length + i))
  const fields = columns.map((name, i) => ({
    name,
    value: values[i] ?? null,
    partial: clipped.includes(i),
  }))
  const json = JSON.stringify(
    {
      values: Object.fromEntries(fields.filter((f) => !f.partial).map((f) => [f.name, f.value])),
      truncated: fields.filter((f) => f.partial).map((f) => f.name),
    },
    null,
    2,
  )
  const request = {
    connection: { id: source.id, revision: source.revision },
    database,
    user: field('user').trim(),
    host: field('host').trim() || null,
    operation: {
      kind: 'confirm' as const,
      schema,
      table,
      columns,
      values,
      clipped,
      relation: cursor.link?.id ?? '',
    },
  }
  return {
    engine: source.engine,
    context: [
      source.name,
      environmentLabel(source.environment),
      database,
      source.engine === 'postgresql' ? (cursor.link?.schema ?? schema) : '',
      cursor.link?.table ?? table,
    ]
      .filter(Boolean)
      .join(' / '),
    table: cursor.link?.table ?? table,
    request,
    fields,
    json,
    origin,
    number: cursor.offset + row + 1,
  }
}
export type Snapshot = NonNullable<ReturnType<typeof snapshot>>
