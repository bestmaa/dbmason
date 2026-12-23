import { readWorkspace } from './reader.api'
import type { ReadRequest } from './reader.api'
export type { ReadResult } from './reader.api'
export type Source = { id: string; revision: string; engine: 'mysql' | 'postgresql' }
export type Mode = ReadRequest['operation']['kind']
export function run(source: Source, form: FormData, mode: Mode, signal: AbortSignal) {
  const value = (name: string) => String(form.get(name) ?? '').trim()
  const database = value('database')
  const operation: ReadRequest['operation'] =
    mode === 'catalog'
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
      user: value('user'),
      host: value('host') || null,
      password: String(form.get('password') ?? ''),
      operation,
    },
    signal,
  )
}
export function failure(error: unknown) {
  const code = error instanceof Error ? error.message : ''
  const messages: Record<string, string> = {
    '400': 'Check the fields and enter one supported SELECT statement.',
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
