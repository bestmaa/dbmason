import { z } from 'zod'
export const ReadRequestSchema = z.strictObject({
  connection: z.strictObject({ id: z.string(), revision: z.string() }),
  database: z.string(),
  user: z.string(),
  host: z.string().nullable(),
  password: z.string(),
  operation: z.union([
    z.strictObject({ kind: z.enum(['catalog']) }),
    z.strictObject({
      kind: z.enum(['rows']),
      schema: z.string(),
      table: z.string(),
      limit: z.number().int().min(1).max(200),
      offset: z.number().int().min(0).max(100000),
    }),
    z.strictObject({ kind: z.enum(['query']), sql: z.string().max(32768) }),
    z.strictObject({
      kind: z.enum(['structure', 'relationships']),
      schema: z.string(),
      table: z.string(),
    }),
    z.strictObject({
      kind: z.enum(['explore']),
      level: z.enum(['databases', 'schemas', 'relations']),
      schema: z.string(),
      search: z.string().max(128),
      offset: z.number().int().min(0).max(100000),
    }),
    z.strictObject({
      kind: z.enum(['page']),
      schema: z.string(),
      table: z.string(),
      limit: z.number().int().min(1).max(200),
      offset: z.number().int().min(0).max(100000),
      columns: z.array(z.string()).max(32),
      describe: z.boolean(),
    }),
    z.strictObject({
      kind: z.enum(['cell']),
      schema: z.string(),
      table: z.string(),
      column: z.string(),
      key: z.string(),
      value: z.string(),
      start: z.number().int().min(0).max(98304),
    }),
  ]),
})
export type ReadRequest = z.infer<typeof ReadRequestSchema>
export const ReadResultSchema = z.union([
  z.strictObject({
    columns: z.array(z.string()).max(32),
    rows: z.array(z.array(z.string().nullable()).max(32)).max(500),
    truncated: z.boolean(),
  }),
  z.strictObject({
    columns: z.array(z.string()).max(32),
    rows: z.array(z.array(z.string().nullable()).max(32)).max(500),
    truncated: z.boolean(),
    page: z.strictObject({
      more: z.boolean(),
      clipped: z.array(z.number().int().min(0).max(6399)).max(6400),
      key: z.string().nullable(),
      choices: z.array(z.string()).max(512),
    }),
  }),
])
export type ReadResult = z.infer<typeof ReadResultSchema>
export async function readWorkspace(
  engine: 'postgresql' | 'mysql',
  request: ReadRequest,
  signal: AbortSignal,
) {
  const path = '/api/v1/workspace/{engine}/read'.replace('{engine}', engine)
  const response = await fetch(path, {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(ReadRequestSchema.parse(request)),
    signal,
  })
  if (!response.ok) throw new Error(String(response.status))
  const data: unknown = await response.json()
  return ReadResultSchema.parse(data)
}
