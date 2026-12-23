import { readWorkspace, ReadRequestSchema } from '../../reader.api'
import type { ReadRequest } from '../../reader.api'
import type { ReaderTarget, Source } from '../../reader.logic'
import { streamQuery } from '../../../../../../shared/capabilities/query-stream/queryStream.api'
import type { StreamCallbacks } from '../../../../../../shared/capabilities/query-stream/queryStream.api'
import type { QueryTab } from './query.types'
import type {
  LibraryItem,
  LibraryKind,
  LibraryMetadata,
  LibraryTarget,
} from '../../../../../../shared/capabilities/query-library/queryLibrary.api'

export const tabLimit = 6
export const suggestionLifetime = 60_000
const queryName = /^[A-Za-z0-9_]{1,64}$/u

export function validTarget(target: ReaderTarget, mysql: boolean) {
  return Boolean(target.database && target.user.trim() && (!mysql || target.host.trim()))
}

export function createTab(id: number, target: ReaderTarget): QueryTab {
  return {
    id,
    target: { ...target },
    confirmed: false,
    sql: '',
    limit: '200',
    schema: 'public',
    search: '',
    suggestions: null,
    result: null,
    elapsed: null,
    message: '',
    phase: 'idle',
    origin: null,
  }
}

export function libraryTarget(source: Source, target: ReaderTarget): LibraryTarget {
  return {
    connection: { id: source.id, revision: source.revision },
    engine: source.engine,
    database: target.database,
    user: target.user,
    host: source.engine === 'mysql' ? target.host : null,
  }
}

export function needsRetarget(source: Source, metadata: LibraryMetadata) {
  const target = metadata.target
  return (
    metadata.requiresRetarget ||
    target.engine !== source.engine ||
    target.connection.id !== source.id ||
    target.connection.revision !== source.revision
  )
}

export function openedTab(
  id: number,
  source: Source,
  kind: LibraryKind,
  item: LibraryItem,
): QueryTab {
  const { sql, ...metadata } = item
  const target = needsRetarget(source, metadata)
    ? { database: '', user: '', host: '' }
    : { database: item.target.database, user: item.target.user, host: item.target.host ?? '' }
  return { ...createTab(id, target), sql, origin: { kind, metadata } }
}

export function targetLabel(
  target: ReaderTarget,
  confirmed: boolean,
  translate: (text: string) => string,
) {
  if (!target.database && !target.user && !target.host) return translate('Target not selected')
  const label =
    (target.database || translate('Database')) +
    ' / ' +
    (target.user || translate('Login')) +
    (target.host ? '@' + target.host : '')
  return confirmed ? label : label + ' · ' + translate('Select target')
}

export function cleared(tab: QueryTab): QueryTab {
  return { ...tab, result: null, elapsed: null, message: '', phase: 'idle' }
}

function request(
  source: Source,
  tab: QueryTab,
  password: string,
  operation: ReadRequest['operation'],
) {
  return ReadRequestSchema.parse({
    connection: { id: source.id, revision: source.revision },
    database: tab.target.database,
    user: tab.target.user.trim(),
    host: source.engine === 'mysql' ? tab.target.host.trim() : null,
    password,
    operation,
  })
}

export function runQuery(
  source: Source,
  tab: QueryTab,
  password: string,
  signal: AbortSignal,
  callbacks: StreamCallbacks,
) {
  const input = request(source, tab, password, { kind: 'query', sql: tab.sql })
  return streamQuery(source.engine, JSON.stringify(input), signal, callbacks)
}

export async function loadSuggestions(
  source: Source,
  tab: QueryTab,
  password: string,
  signal: AbortSignal,
) {
  const schema = source.engine === 'mysql' ? tab.target.database : tab.schema
  const input = request(source, tab, password, { kind: 'completion', schema, search: tab.search })
  const data = await readWorkspace(source.engine, input, signal)
  if (data.columns.join('\0') !== 'schema\0table\0column') throw new Error('invalid-completion')
  const entries = data.rows.map((row) => {
    const [namespace, table, column] = row
    if (
      row.length !== 3 ||
      namespace !== schema ||
      !table ||
      !column ||
      !queryName.test(namespace) ||
      !queryName.test(table) ||
      !queryName.test(column)
    ) {
      throw new Error('invalid-completion')
    }
    return { schema: namespace, table, column }
  })
  return { entries, truncated: data.truncated, checked: Date.now() }
}

// Format only the limited SELECT grammar. Names and numeric operands keep their exact spelling.
export function formatSql(sql: string, maxRows?: number): string {
  const trimmed = sql.trim()
  const trailing = trimmed.endsWith(';')
  const tokens = (trailing ? trimmed.slice(0, -1) : trimmed)
    .replace(/[,.=]/g, ' $& ')
    .trim()
    .split(/\s+/u)
  let at = 0
  function take(token: string) {
    if (tokens[at]?.toUpperCase() !== token) return false
    at++
    return true
  }
  function need(token: string) {
    if (!take(token)) throw new Error('format')
  }
  function name() {
    const token = tokens[at++] ?? ''
    if (!queryName.test(token)) throw new Error('format')
    return token
  }
  function number(signed = false) {
    const token = tokens[at++] ?? ''
    if (!(signed ? /^[+-]?\d+$/u : /^\+?\d+$/u).test(token)) throw new Error('format')
    return token
  }
  need('SELECT')
  const columns: string[] = []
  if (take('*')) columns.push('*')
  else {
    columns.push(name())
    while (take(',')) columns.push(name())
  }
  need('FROM')
  const first = name()
  const relation = take('.') ? first + '.' + name() : first
  const lines = ['SELECT ' + columns.join(', '), 'FROM ' + relation]
  if (take('WHERE')) {
    const column = name()
    need('=')
    lines.push('WHERE ' + column + ' = ' + number(true))
  }
  if (take('ORDER')) {
    need('BY')
    const column = name()
    const direction = take('ASC') ? ' ASC' : take('DESC') ? ' DESC' : ''
    lines.push('ORDER BY ' + column + direction)
  }
  const limit = take('LIMIT') ? number() : null
  if (maxRows !== undefined) {
    if (!Number.isInteger(maxRows) || maxRows < 1 || maxRows > 200) throw new Error('limit')
    lines.push('LIMIT ' + maxRows)
  } else if (limit !== null) lines.push('LIMIT ' + limit)
  if (take('OFFSET')) lines.push('OFFSET ' + number())
  if (at !== tokens.length) throw new Error('format')
  return lines.join('\n') + (trailing ? ';' : '')
}
