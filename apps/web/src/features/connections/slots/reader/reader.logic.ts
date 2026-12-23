import { readWorkspace } from './reader.api'
import type { ReadRequest, ReadResult } from './reader.api'
export type { ReadResult } from './reader.api'
export type Source = { name: string; id: string; revision: string; engine: 'mysql' | 'postgresql' }
export type Mode = Exclude<ReadRequest['operation']['kind'], 'page' | 'cell'>
export type Branch = { path: string[]; search: string; offset: number; table?: string }
export const root: Branch = { path: [], search: '', offset: 0 }
export function navigate(branch: Branch, action: string, data?: ReadResult): Branch {
  const { path, search, offset } = branch
  if (action.startsWith('up-')) return { ...root, path: path.slice(0, Number(action.slice(3))) }
  if (action.startsWith('open-')) {
    const [name, kind] = data?.rows[Number(action.slice(5))] ?? []
    if (name && (kind === 'schema' || kind === 'database'))
      return { ...root, path: [...path, name] }
    if (name && (kind === 'table' || kind === 'view')) return { path, search, offset, table: name }
  }
  const start =
    action === 'next' ? offset + 100 : action === 'previous' ? Math.max(offset - 100, 0) : 0
  return { path, search, offset: start }
}
export function level(path: string[], mysql: boolean) {
  return !path.length ? 'databases' : mysql || path.length === 2 ? 'relations' : 'schemas'
}
function explore(source: Source, branch: Branch, cursor: Cursor): ReadRequest['operation'] {
  const { path, search, offset, table } = branch
  if (table) return pageRequest(path[1] ?? path[0] ?? '', table, cursor)
  return {
    kind: 'explore',
    level: level(path, source.engine === 'mysql'),
    schema: path[1] ?? '',
    search,
    offset,
  }
}
export function run(
  source: Source,
  form: FormData,
  mode: Mode,
  signal: AbortSignal,
  branch: Branch,
  cursor: Cursor,
) {
  const value = (name: string) => String(form.get(name) ?? '')
  const database = branch.path[0] ?? value('database')
  const operation: ReadRequest['operation'] =
    mode === 'explore'
      ? explore(source, branch, cursor)
      : mode === 'catalog'
        ? { kind: mode }
        : mode === 'query'
          ? { kind: mode, sql: value('sql') }
          : mode === 'structure' || mode === 'relationships'
            ? {
                kind: mode,
                schema: source.engine === 'mysql' ? database : value('schema'),
                table: value('table'),
              }
            : pageRequest(
                source.engine === 'mysql' ? database : value('schema'),
                value('table'),
                cursor,
              )
  return readWorkspace(
    source.engine,
    {
      connection: { id: source.id, revision: source.revision },
      database,
      user: value('user').trim(),
      host: value('host').trim() || null,
      password: String(form.get('password') ?? ''),
      operation,
    },
    signal,
  )
}
export function failure(error: unknown) {
  const code = error instanceof Error ? error.message : ''
  const messages: Record<string, string> = {
    '400': 'Check the fields, supported table types and SELECT syntax.',
    '401': 'Session expired. Sign in again.',
    '403': 'Access denied. Check the exact login, grants and table.',
    '409': 'This connection changed. Refresh it and try again.',
    '429': 'The read queue is full or the wait expired. Try again shortly.',
    '504': 'Read timed out. Try a smaller query.',
  }
  return (
    messages[code] ?? 'Could not read from this server. Check the login and the selected database.'
  )
}
type Operation = ReadRequest['operation']
type Cell = Omit<Extract<Operation, { kind: 'cell' }>, 'kind' | 'schema' | 'table'>
export type PageData = Extract<ReadResult, { page: unknown }>
export type Cursor = {
  offset: number
  limit: number
  previous: number[]
  columns: string[]
  cell?: Cell | undefined
}
export const firstPage: Cursor = { offset: 0, limit: 50, previous: [], columns: [] }

export function advance(
  current: Cursor,
  data: ReadResult | undefined,
  fields: FormData,
  step: string,
): Cursor {
  const limit = Number(fields.get('limit') ?? 50)
  if (!step.startsWith('page-'))
    return {
      ...firstPage,
      limit,
      columns: step === '' ? current.columns : [],
      offset: Number(fields.get('offset') ?? 0),
    }
  if (step === 'page-columns')
    return { ...firstPage, limit, columns: fields.getAll('pick').map(String) }
  if (step === 'page-return') return { ...current, cell: undefined }
  if (!data || !('page' in data)) return current
  const { offset, previous, cell } = current
  if (step === 'page-next' && data.page.more && data.rows.length)
    return { ...current, previous: [...previous, offset], offset: offset + data.rows.length }
  if (step === 'page-back')
    return {
      ...current,
      previous: previous.slice(0, -1),
      offset: previous.at(-1) ?? Math.max(0, offset - limit),
    }
  if (step.startsWith('page-cell-') && data.page.key) {
    const [, , i, j] = step.split('-')
    const key = data.page.key
    const value = data.rows[Number(i)]?.[data.columns.indexOf(key)]
    const column = data.columns[Number(j)]
    if (value && column) return { ...current, cell: { key, value, column, start: 0 } }
  }
  if (cell && (step === 'page-later' || step === 'page-earlier')) {
    const start = cell.start + (step === 'page-later' ? 32768 : -32768)
    return { ...current, cell: { ...cell, start } }
  }
  return current
}

export function pageRequest(schema: string, table: string, cursor: Cursor): Operation {
  const { offset, limit, columns, cell } = cursor
  if (cell) return { kind: 'cell', schema, table, ...cell }
  return { kind: 'page', schema, table, columns, limit, offset, describe: true }
}
