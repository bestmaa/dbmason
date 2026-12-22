import type { Catalog, Engine, Relation } from './catalog.types'

const relation = (row: unknown): row is Relation =>
  Array.isArray(row) && row.length === 3 && row.every((item) => typeof item === 'string')

export async function inventory(engine: Engine, signal: AbortSignal): Promise<Catalog | null> {
  const response = await fetch('/api/v1/catalog/' + engine, { signal, cache: 'no-store' })
  if (response.status === 401) return null
  if (!response.ok) throw new Error('Catalog unavailable')
  const data: unknown = await response.json()
  if (
    !data ||
    typeof data !== 'object' ||
    !('database' in data) ||
    typeof data.database !== 'string' ||
    !('truncated' in data) ||
    typeof data.truncated !== 'boolean' ||
    !('relations' in data) ||
    !Array.isArray(data.relations) ||
    data.relations.length > 100 ||
    !data.relations.every(relation)
  )
    throw new Error('Invalid catalog')
  return { database: data.database, relations: data.relations, truncated: data.truncated }
}

export async function session(key?: string): Promise<boolean> {
  const options = key === undefined ? { method: 'DELETE' } : { method: 'POST', body: key }
  const response = await fetch('/api/v1/session', options)
  return response.ok || (key === undefined && response.status === 401)
}
