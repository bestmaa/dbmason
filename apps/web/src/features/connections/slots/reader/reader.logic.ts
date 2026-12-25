import { readWorkspace, ReadRequestSchema } from './reader.api'
import type { ReadExportSource, ReadRequest, ReadResult } from './reader.api'
import type { Saved } from '../../connections.logic'
export { label as environmentLabel } from '../../connections.logic'
export type { ReadRequest, ReadResult } from './reader.api'
export type Source = Pick<Saved, 'name' | 'id' | 'revision' | 'engine' | 'environment'>
export type ReaderContext = {
  database: string
  path: (path: string[]) => void
  activity: () => void
}
export type Mode = Exclude<
  ReadRequest['operation']['kind'],
  | 'confirm'
  | 'page'
  | 'cell'
  | 'search'
  | 'inspect'
  | 'related'
  | 'completion'
  | 'reportFields'
  | 'export'
>
export type ReaderTarget = { database: string; user: string; host: string }
export const emptyTarget: ReaderTarget = { database: '', user: '', host: '' }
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
  mode: Exclude<Mode, 'query' | 'report'>,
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
        : mode === 'structure' || mode === 'relationships'
          ? inspect(source.engine === 'mysql' ? database : value('schema'), value('table'), cursor)
          : pageRequest(
              source.engine === 'mysql' ? database : value('schema'),
              value('table'),
              cursor,
            )
  const request = {
    connection: { id: source.id, revision: source.revision },
    database,
    user: value('user').trim(),
    host: value('host').trim() || null,
    password: String(form.get('password') ?? ''),
    operation,
  }
  const { password, ...scope } = request
  return readWorkspace(source.engine, { ...scope, password }, signal).then((data) => ({
    data,
    scope,
  }))
}

export function targetFields(values: FormData): ReaderTarget {
  return {
    user: String(values.get('user') ?? '').trim(),
    host: String(values.get('host') ?? '').trim(),
    database: String(values.get('database') ?? ''),
  }
}
export function exportBody(
  scope: Omit<ReadRequest, 'password'>,
  source: ReadExportSource,
  format: 'csv' | 'json',
  maxRows: number,
  maxBytes: number,
  password: string,
) {
  return JSON.stringify(
    ReadRequestSchema.parse({
      ...scope,
      password,
      operation: { kind: 'export', format, maxRows, maxBytes, source },
    }),
  )
}
export function identityText({ user, host, database }: ReaderTarget) {
  return user ? user + (host ? '@' + host : '') + (database ? ' / ' + database : '') : ''
}
export function readFailure(error: unknown) {
  const code =
    error instanceof TypeError ? 'disconnected' : error instanceof Error ? error.message : ''
  const messages: Record<string, string> = {
    disconnected: 'Connection interrupted. Check your connection and try again.',
    '400': 'Check the fields, supported table types and SELECT syntax.',
    '401': 'Session expired. Sign in again.',
    '403':
      'Access denied. The object or field may be missing or restricted. Check its name and the selected login.',
    '404': 'Object unavailable. Check the name or refresh the list of visible objects.',
    '409': 'This connection changed. Refresh it and try again.',
    '429': 'The read queue is full or the wait expired. Try again shortly.',
    '504': 'Read timed out. Try a smaller query.',
    cancelled: 'Query cancelled.',
    'incomplete-stream': 'Query stream ended before completion. Read again.',
    'invalid-stream': 'Query stream could not be verified. Read again.',
  }
  return {
    message: Object.hasOwn(messages, code)
      ? (messages[code] ?? '')
      : 'Could not read from this server. Check the login and the selected database.',
    retry: ['disconnected', '429', '502', '503', '504'].includes(code),
    denied: code === '403',
  }
}
function inspect(schema: string, table: string, { link, offset }: Cursor): Operation {
  return link
    ? { kind: 'related', schema, table, relation: link.id, offset }
    : { kind: 'inspect', schema, table }
}
export type Inspection = Extract<ReadResult, { inspection: unknown }>
type Operation = ReadRequest['operation']
type Cell = Omit<Extract<Operation, { kind: 'cell' }>, 'kind' | 'schema' | 'table'>
export type PageData = Extract<ReadResult, { page: unknown }>
export type Criteria = Extract<Operation, { kind: 'search' }>['criteria']
export type Fields = Extract<ReadResult, { search: unknown }>['search']['fields']
type Anchor = { offset: number; after: Criteria['after'] }
export type Cursor = {
  offset: number
  limit: number
  previous: Anchor[]
  columns: string[]
  fields: Fields
  criteria: Criteria
  link?: Inspection['inspection']['links'][number] | undefined
  cell?: Cell | undefined
}
export const empty: Criteria = { filters: [], sort: [], after: [] }
export const firstPage: Cursor = {
  offset: 0,
  limit: 50,
  previous: [],
  columns: [],
  fields: [],
  criteria: empty,
}

export function restart(current: Cursor, criteria = current.criteria): Cursor {
  return {
    ...current,
    offset: 0,
    previous: [],
    cell: undefined,
    criteria: { ...criteria, after: [] },
  }
}
export function advance(
  current: Cursor,
  data: ReadResult | undefined,
  fields: FormData,
  step: string,
): Cursor {
  const limit = Number(fields.get('limit') ?? 50)
  const { offset, previous, cell, criteria } = current
  if (step.startsWith('link-') && data && 'inspection' in data) {
    return { ...firstPage, link: data.inspection.links[Number(step.slice(5))] }
  }
  if (!step.startsWith('page-')) {
    const base = step === '' && fields.has('offset') ? restart(current) : firstPage
    return { ...base, limit, offset: Number(fields.get('offset') ?? 0) }
  }
  if (step === 'page-columns') {
    const picked = fields.getAll('pick').map(String)
    const columns = picked.map((name) => current.fields.find((f) => f.name === name)?.id ?? '')
    return { ...restart(current), limit, columns }
  }
  if (step === 'page-apply') return { ...restart(current), limit }
  if (step === 'page-return') return { ...current, cell: undefined }
  if (!data || !('page' in data)) return current
  if (step === 'page-next' && data.page.more && data.rows.length) {
    const after = 'search' in data ? data.search.after : []
    const history = [...previous.slice(-63), { offset, after: criteria.after }]
    return {
      ...current,
      previous: history,
      offset: offset + data.rows.length,
      criteria: { ...criteria, after },
    }
  }
  if (step === 'page-back') {
    const last = previous.at(-1)
    return {
      ...current,
      previous: previous.slice(0, -1),
      offset: last?.offset ?? Math.max(0, offset - limit),
      criteria: { ...criteria, after: last?.after ?? [] },
    }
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
  return {
    kind: 'search',
    page: { schema, table, columns, limit, offset, describe: true },
    criteria: cursor.criteria,
  }
}
