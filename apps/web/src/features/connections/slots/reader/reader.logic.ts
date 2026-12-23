import { readWorkspace } from './reader.api'
import type { ReadRequest, ReadResult } from './reader.api'
export type { ReadResult } from './reader.api'
export type Source = { name: string; id: string; revision: string; engine: 'mysql' | 'postgresql' }
export type Mode = ReadRequest['operation']['kind']
export type Branch = { path: string[]; search: string; offset: number; table?: string }
export const root: Branch = { path: [], search: '', offset: 0 }
export function navigate(branch: Branch, action: string, data?: ReadResult): Branch {
  const { path, search, offset } = branch
  if (action.startsWith('up-')) return { ...root, path: path.slice(0, Number(action.slice(3))) }
  if (action.startsWith('open-')) {
    const [name, kind] = data?.rows[Number(action.slice(5))] ?? []
    if (name && (kind === 'schema' || kind === 'database'))
      return { ...root, path: [...path, name] }
    if (name && kind === 'table') return { path, search, offset, table: name }
  }
  const start =
    action === 'next' ? offset + 100 : action === 'previous' ? Math.max(offset - 100, 0) : 0
  return { path, search, offset: start }
}
export function level(path: string[], mysql: boolean) {
  return !path.length ? 'databases' : mysql || path.length === 2 ? 'relations' : 'schemas'
}
function explore(source: Source, branch: Branch): ReadRequest['operation'] {
  const { path, search, offset, table } = branch
  if (table) return { kind: 'rows', schema: path[1] ?? path[0] ?? '', table, offset: 0, limit: 50 }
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
) {
  const value = (name: string) => String(form.get(name) ?? '')
  const database = branch.path[0] ?? value('database')
  const operation: ReadRequest['operation'] =
    mode === 'explore'
      ? explore(source, branch)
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
            : {
                kind: mode,
                schema: source.engine === 'mysql' ? database : value('schema'),
                table: value('table'),
                limit: Number(value('limit')),
                offset: Number(value('offset')),
              }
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
