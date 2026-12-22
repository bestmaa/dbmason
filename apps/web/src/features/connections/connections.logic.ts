import { Profile, copy } from './connections.api'
import type { Saved, Draft } from './connections.api'
export { check, list, save, remove, principals, modes } from './connections.api'
export type { Saved, Draft } from './connections.api'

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
