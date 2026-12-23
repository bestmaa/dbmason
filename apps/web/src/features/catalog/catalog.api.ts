import { z } from 'zod'
export const EngineSchema = z.enum(['postgresql', 'mysql'])
export type Engine = z.infer<typeof EngineSchema>
export const CounterSchema = z.string().regex(new RegExp('^[0-9]+$')).nullable()
export type Counter = z.infer<typeof CounterSchema>
export const RelationSchema = z.strictObject({
  schema: z.string(),
  name: z.string(),
  kind: z.enum(['table', 'partitioned-table', 'view', 'materialized-view', 'foreign-table']),
  estimatedRows: CounterSchema,
  sizeBytes: CounterSchema,
})
export type Relation = z.infer<typeof RelationSchema>
export const CatalogSchema = z.strictObject({
  database: z.string(),
  relations: z.array(RelationSchema).max(100),
  truncated: z.boolean(),
})
export type Catalog = z.infer<typeof CatalogSchema>
export const FailureSchema = z.strictObject({
  error: z.strictObject({
    code: z.enum([
      'INVALID_INPUT',
      'UNAUTHENTICATED',
      'FORBIDDEN',
      'UNSUPPORTED_ENGINE',
      'UNSUPPORTED_OPERATION',
      'REQUEST_TOO_LARGE',
      'BUSY',
      'DATABASE_UNAVAILABLE',
      'DATABASE_TIMEOUT',
      'STALE_CONNECTION',
    ]),
  }),
})
export type Failure = z.infer<typeof FailureSchema>
export const sessionPath = '/api/v1/session'
export async function changeSession(key?: string) {
  const options = key === undefined ? { method: 'DELETE' } : { method: 'POST', body: key }
  return fetch(sessionPath, options)
}
export async function readCatalog(engine: Engine, signal: AbortSignal) {
  const url = '/api/v1/workspace/{engine}/catalog'.replace('{engine}', EngineSchema.parse(engine))
  const response = await fetch(url, { signal, cache: 'no-store' })
  const data: unknown = await response.json()
  if (!response.ok)
    return { ok: false as const, status: response.status, ...FailureSchema.parse(data) }
  return { ok: true as const, catalog: CatalogSchema.parse(data) }
}
