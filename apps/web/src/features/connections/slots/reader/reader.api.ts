import { z } from 'zod'
export const ReadReportSourceSchema = z.strictObject({
  schema: z.string().max(64),
  table: z.string().max(64),
})
export type ReadReportSource = z.infer<typeof ReadReportSourceSchema>
export const ReadReportColumnSchema = z.strictObject({
  source: z.number().int().min(0).max(2),
  column: z.string().max(64),
})
export type ReadReportColumn = z.infer<typeof ReadReportColumnSchema>
export const ReadReportJoinSchema = z.strictObject({
  kind: z.enum(['inner', 'left']),
  left: ReadReportColumnSchema,
  right: ReadReportColumnSchema,
})
export type ReadReportJoin = z.infer<typeof ReadReportJoinSchema>
export const ReadReportFieldSchema = z.strictObject({
  kind: z.enum(['value', 'day', 'count', 'sum']),
  field: ReadReportColumnSchema,
})
export type ReadReportField = z.infer<typeof ReadReportFieldSchema>
export const ReadReportFilterSchema = z.strictObject({
  field: ReadReportColumnSchema,
  op: z.enum(['eq', 'ne', 'lt', 'lte', 'gt', 'gte', 'isNull', 'notNull']),
  value: z.string().max(256).nullable(),
})
export type ReadReportFilter = z.infer<typeof ReadReportFilterSchema>
export const ReadReportSchema = z.strictObject({
  kind: z.enum(['report']),
  sources: z.array(ReadReportSourceSchema).min(1).max(3),
  joins: z.array(ReadReportJoinSchema).max(2),
  fields: z.array(ReadReportFieldSchema).min(1).max(16),
  filters: z.array(ReadReportFilterSchema).max(6),
  limit: z.number().int().min(1).max(100),
})
export type ReadReport = z.infer<typeof ReadReportSchema>
export const ReadReportFieldsSchema = z.strictObject({
  kind: z.enum(['reportFields']),
  schema: z.string().max(64),
  table: z.string().max(64),
})
export type ReadReportFields = z.infer<typeof ReadReportFieldsSchema>
export const ReadPageSchema = z.strictObject({
  kind: z.enum(['page']),
  schema: z.string(),
  table: z.string(),
  limit: z.number().int().min(1).max(200),
  offset: z.number().int().min(0).max(100000),
  columns: z.array(z.string()).max(32),
  describe: z.boolean(),
})
export type ReadPage = z.infer<typeof ReadPageSchema>
export const ReadSearchSchema = z.strictObject({
  kind: z.enum(['search']),
  page: z.strictObject({
    schema: z.string(),
    table: z.string(),
    limit: z.number().int().min(1).max(200),
    offset: z.number().int().min(0).max(100000),
    columns: z.array(z.string().max(32)).max(32),
    describe: z.boolean(),
  }),
  criteria: z.strictObject({
    filters: z
      .array(
        z.strictObject({
          field: z.string().max(32),
          op: z.enum([
            'eq',
            'ne',
            'lt',
            'lte',
            'gt',
            'gte',
            'between',
            'contains',
            'isNull',
            'notNull',
            'day',
          ]),
          values: z.array(z.string().max(256)).max(2),
        }),
      )
      .max(6),
    sort: z
      .array(z.strictObject({ field: z.string().max(32), direction: z.enum(['asc', 'desc']) }))
      .max(3),
    after: z.array(z.string().nullable()).max(7),
  }),
})
export type ReadSearch = z.infer<typeof ReadSearchSchema>
export const ReadExportSourceSchema = z.union([ReadPageSchema, ReadSearchSchema, ReadReportSchema])
export type ReadExportSource = z.infer<typeof ReadExportSourceSchema>
export const ReadExportSchema = z.strictObject({
  kind: z.enum(['export']),
  format: z.enum(['csv', 'json']),
  maxRows: z.number().int().min(1).max(200),
  maxBytes: z.number().int().min(1024).max(1048576),
  source: ReadExportSourceSchema,
})
export type ReadExport = z.infer<typeof ReadExportSchema>
export const ReadRequestSchema = z.strictObject({
  connection: z.strictObject({ id: z.string(), revision: z.string() }),
  database: z.string(),
  user: z.string(),
  host: z.string().nullable(),
  password: z.string(),
  operation: z.union([
    ReadReportSchema,
    ReadReportFieldsSchema,
    ReadExportSchema,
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
      kind: z.enum(['completion']),
      schema: z.string().max(64),
      search: z.string().max(128),
    }),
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
    ReadPageSchema,
    z.strictObject({
      kind: z.enum(['cell']),
      schema: z.string(),
      table: z.string(),
      column: z.string(),
      key: z.string(),
      value: z.string(),
      start: z.number().int().min(0).max(98304),
    }),
    ReadSearchSchema,
    z.strictObject({ kind: z.enum(['inspect']), schema: z.string(), table: z.string() }),
    z.strictObject({
      kind: z.enum(['related']),
      schema: z.string(),
      table: z.string(),
      relation: z.string().max(32),
      offset: z.number().int().min(0).max(100000),
    }),
    z.strictObject({
      kind: z.enum(['confirm']),
      schema: z.string(),
      table: z.string(),
      relation: z.string().max(32),
      columns: z.array(z.string()).max(32),
      values: z.array(z.string().nullable()).max(32),
      clipped: z.array(z.number().int().min(0).max(31)).max(32),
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
    search: z.strictObject({
      fields: z
        .array(
          z.strictObject({
            id: z.string().max(32),
            name: z.string(),
            kind: z.enum(['text', 'number', 'date', 'instant', 'other']),
          }),
        )
        .max(512),
      stable: z.boolean(),
      order: z.array(z.string()).max(7),
      after: z.array(z.string().nullable()).max(7),
    }),
  }),
  z.strictObject({
    columns: z.array(z.string()).max(32),
    rows: z.array(z.array(z.string().nullable()).max(32)).max(500),
    truncated: z.boolean(),
    inspection: z.strictObject({
      kind: z.string(),
      policy: z.string(),
      columnsIncomplete: z.boolean(),
      indexes: z
        .array(
          z.strictObject({
            name: z.string(),
            kind: z.string(),
            method: z.string(),
            fields: z.array(z.string()).max(200),
            included: z.array(z.string()).max(200),
          }),
        )
        .max(200),
      indexesIncomplete: z.boolean(),
      links: z
        .array(
          z.strictObject({
            id: z.string().max(32),
            name: z.string(),
            schema: z.string(),
            table: z.string(),
            source: z.array(z.string()).max(32),
            target: z.array(z.string()).max(32),
          }),
        )
        .max(32),
      linksIncomplete: z.boolean(),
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
