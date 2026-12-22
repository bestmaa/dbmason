import { changeSession, readCatalog } from './catalog.api'
import type { Catalog, Engine } from './catalog.types'

export async function inventory(engine: Engine, signal: AbortSignal): Promise<Catalog | null> {
  const result = await readCatalog(engine, signal)
  if (result.ok) return result.catalog
  if (result.error.code === 'UNAUTHENTICATED') return null
  throw new Error(result.error.code)
}

export async function session(key?: string): Promise<boolean> {
  const response = await changeSession(key)
  return response.ok || (key === undefined && response.status === 401)
}
