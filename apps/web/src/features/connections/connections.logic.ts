import { Profile, copy, actionDecision, matrix } from './connections.api'
import type { Saved, Draft, Change } from './connections.api'
export {
  activity,
  inspectPrivileges,
  inspectMysql,
  lifecycle,
  check,
  list,
  save,
  remove,
  principals,
  modes,
} from './connections.api'
export type { Saved, Draft, Change, Outcome } from './connections.api'

export function proposal(fields: FormData, row?: Saved) {
  const value = (key: string) => String(fields.get(key) ?? '').trim()
  const address = (prefix: string) => ({
    host: value(prefix + 'host'),
    port: Number(value(prefix + 'port')),
    sslMode: value(prefix + 'tls'),
  })
  const draft = Profile.parse({
    engine: row?.engine ?? value('engine'),
    name: value('name'),
    target: {
      ...address(''),
      username: String(fields.get('username') ?? ''),
      database: String(fields.get('database') ?? ''),
    },
    external: value('external-host') ? address('external-') : null,
  })
  const previous = row?.target
  const keep =
    previous &&
    (Object.keys(draft.target) as (keyof Draft['target'])[]).every(
      (k) => previous[k] === draft.target[k],
    )
  const replacement = String(fields.get('replacement') ?? '') || null
  if (!keep && !replacement) throw new Error('replace')
  return { draft, replacement }
}

export function messageFor(error: unknown) {
  if (error instanceof Error && /^audit\/[0-9a-f]{32}$/u.test(error.message)) {
    return (
      'Completion record missing for request ' +
      error.message.slice(6) +
      '. Check the audit trail and live state before another change.'
    )
  }
  const messages: Record<string, string> = {
    replace: 'Enter a fresh management password for the new destination or login.',
    '400': 'Check the fields and provide a new password for any destination change.',
    '401': 'Your session expired. Return to your account to sign in.',
    '403': 'Your role or server host policy does not allow this request.',
    '409': 'This record changed. Refresh the list before editing again.',
    '429': 'The service is busy. Try again shortly.',
    '502': 'Connection verification failed. Check the address, TLS settings and login.',
    '504': 'The lookup or login timed out. The saved record is unchanged.',
  }
  return (
    (error instanceof Error && messages[error.message]) ||
    'Could not confirm the result. Refresh the list and check the record.'
  )
}

function encoded(value: string) {
  return encodeURIComponent(value).replace(
    /[!'()*]/gu,
    (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase(),
  )
}

export function copyFor(row: Saved, names: string[], fields: FormData, template: boolean) {
  const endpoint = fields.get('destination') === 'external' ? row.external : row.target
  const name = String(fields.get('principal') ?? '')
  const password = template ? 'PASSWORD' : String(fields.get('password') ?? '')
  const database = String(fields.get('database') ?? '')
  if (
    !endpoint ||
    !names.includes(name) ||
    !name ||
    !password ||
    !database ||
    name === row.target?.username
  )
    throw new Error('invalid')
  const host = endpoint.host.includes(':') ? '[' + endpoint.host + ']' : encoded(endpoint.host)
  const tls = row.engine === 'postgresql' ? '?sslmode=' + encoded(endpoint.sslMode) : ''
  const prefix = row.engine + '://' + encoded(name) + ':' + encoded(password) + '@'
  return copy(prefix + host + ':' + endpoint.port + '/' + encoded(database) + tls)
}

export function changeFrom(fields: FormData, kind: Change['kind']): Change {
  const field = (key: string) => String(fields.get(key) ?? '').trim()
  return {
    kind,
    name: field('name'),
    host: field('host') || null,
    owner: field('owner') || null,
    connect: field('connect')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  }
}
export function describeFailure(error: unknown) {
  const code = error instanceof Error ? error.message : ''
  if (code === '400') return 'Check the engine, name, owner, host and database list.'
  if (code === '403')
    return 'The account or database is protected, or your role does not allow this operation.'
  if (code === '409')
    return 'Target missing, already present or changed. Check the exact identity and preview again.'
  if (code === '401' || code === '429' || code.startsWith('audit/')) return messageFor(error)
  return 'Could not verify the outcome. Inspect live accounts and databases before retrying.'
}

export type Access = { manage: boolean; canCreate: boolean }
export type WorkspaceLocation = { connection: { id: string; revision: string }; database: string }
export function findLocation(rows: Saved[], location: WorkspaceLocation) {
  return rows.find(
    (item) => item.id === location.connection.id && item.revision === location.connection.revision,
  )
}
export const engineLabel = (row: Saved) => (row.engine === 'mysql' ? 'MySQL' : 'PostgreSQL')
export function permissions(row: Saved, rights: Access) {
  return {
    manage: rights.manage && row.capabilities.manage && !!row.target,
    read: rights.canCreate && row.capabilities.read,
    activity: row.capabilities.activity,
  }
}
export function pages(row: Saved, access: Access) {
  const allowed = permissions(row, access)
  return (
    [
      ['detail', 'Overview', true],
      ['read', 'Data', allowed.read],
      ['structure', 'Structure', allowed.read],
      ['relationships', 'Relationships', allowed.read],
      ['permissions', 'Permissions', true],
      ['activity', 'Activity', allowed.activity],
    ] as const
  ).filter(([, , enabled]) => enabled)
}
export type Page = ReturnType<typeof pages>[number][0]
export function label(environment: Saved['environment']) {
  return {
    unknown: 'Unclassified · Treat as production',
    production: 'Production',
    development: 'Development',
    test: 'Test',
    staging: 'Staging',
  }[environment]
}

export function actionChoices(mysql: boolean) {
  const shared = [
    ['login', 'Login eligibility'],
    ['createTable', 'Create table'],
    ['select', 'Table SELECT'],
    ['insert', 'Table INSERT'],
    ['update', 'Table UPDATE'],
    ['delete', 'Table DELETE'],
  ] as const
  return mysql
    ? shared
    : ([
        ...shared,
        ['connect', 'Connect to database'],
        ['createSchema', 'Create schema'],
        ['useSchema', 'Use schema'],
        ['nextValue', 'Advance sequence'],
        ['insertWithSequence', 'Table INSERT with sequence'],
      ] as const)
}
export async function checkAction(row: Saved, fields: FormData, signal: AbortSignal) {
  const name = (key: string) => String(fields.get(key) ?? '')
  const operation = name('operation')
  const user = name('user')
  const host = name('host')
  const table = name('table')
  const database = name('database')
  const schema = name('schema')
  const sequence = name('sequence')
  const mysql = row.engine === 'mysql'
  const target = mysql
    ? { user, host, database, table, column: '', routine: '', routineType: 'PROCEDURE' }
    : { role: user, database, schema: schema || 'public', relation: table, sequence }
  const result = await actionDecision(row, operation, target, signal)
  if (result.identity.user !== user || result.identity.host !== (mysql ? host : null))
    throw new Error('Mismatched identity')
  return { ...result, path: [database, schema, table, sequence].filter(Boolean) }
}
export async function compare(row: Saved, fields: FormData, signal: AbortSignal) {
  const value = (k: string) => String(fields.get(k) ?? '')
  const database = value('database')
  const schema = value('schema')
  const table = value('table')
  const sequence = value('sequence')
  const mysql = row.engine === 'mysql'
  const hosts = fields.getAll('host').map(String)
  const users = fields.getAll('user').map(String)
  const targets = users.map((user, i) =>
    mysql
      ? { user, host: hosts[i], database, table, column: '', routine: '', routineType: 'PROCEDURE' }
      : { role: user, database, schema, relation: table, sequence },
  )
  const columns = actionChoices(mysql).filter(
    ([op]) => sequence || !['nextValue', 'insertWithSequence'].includes(op),
  )
  const rows = await matrix(row, targets, signal)
  rows.forEach(({ identity, cells }, i) => {
    if (
      identity.user !== users[i] ||
      identity.host !== (hosts[i] ?? null) ||
      cells.length !== columns.length ||
      cells.some((c, j) => c.operation !== columns[j]?.[0])
    )
      throw new Error('Unexpected comparison')
  })
  return { rows, columns, database, schema, table, sequence }
}
export type Comparison = Awaited<ReturnType<typeof compare>>
export type Selection = Pick<Comparison, 'database' | 'table' | 'schema' | 'sequence'> & {
  user: string
  host: string | null
  operation: string
}
