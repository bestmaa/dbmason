import { z } from 'zod'
import { ReadRequestSchema, readWorkspace } from '../../reader.api'
import type { ReadReport, ReadRequest } from '../../reader.api'
import type { ReaderTarget, Source } from '../../reader.logic'
import { streamQuery } from '../../../../../../shared/capabilities/query-stream/queryStream.api'
import type { StreamCallbacks } from '../../../../../../shared/capabilities/query-stream/queryStream.api'
import { nullOperator } from '../../../../../../shared/capabilities/report-editor/reportEditor.logic'
import type {
  ReportDraft,
  SourceDraft,
} from '../../../../../../shared/capabilities/report-editor/reportEditor.types'
import type { ExportReview } from '../../../../../../shared/widgets/bounded-export/boundedExport.types'

const metadataRow = z.tuple([
  z.string().min(1).max(64),
  z.enum(['text', 'number', 'date', 'instant', 'other']),
])

function request(
  source: Source,
  target: ReaderTarget,
  password: string,
  operation: ReadRequest['operation'],
) {
  return ReadRequestSchema.parse({
    connection: { id: source.id, revision: source.revision },
    database: target.database,
    user: target.user.trim(),
    host: source.engine === 'mysql' ? target.host.trim() : null,
    password,
    operation,
  })
}
export function validTarget(target: ReaderTarget, mysql: boolean) {
  return Boolean(target.database && target.user.trim() && (!mysql || target.host.trim()))
}
export function targetLabel(target: ReaderTarget, confirmed: boolean) {
  if (!confirmed) return 'Select target'
  return target.database + ' / ' + target.user + (target.host ? '@' + target.host : '')
}
export async function loadFields(
  source: Source,
  target: ReaderTarget,
  relation: SourceDraft,
  password: string,
  signal: AbortSignal,
) {
  const body = request(source, target, password, {
    kind: 'reportFields',
    schema: relation.schema,
    table: relation.table,
  })
  const result = await readWorkspace(source.engine, body, signal)
  if (result.columns.join('\0') !== 'column\0type') throw new Error('invalid-report-fields')
  const fields = result.rows.map((row) => {
    const [name, kind] = metadataRow.parse(row)
    return { name, kind }
  })
  if (new Set(fields.map((field) => field.name)).size !== fields.length)
    throw new Error('invalid-report-fields')
  return { columns: fields, clipped: result.truncated }
}
function reportOperation(draft: ReportDraft): ReadReport {
  return {
    kind: 'report',
    sources: draft.sources.map(({ schema, table }) => ({ schema, table })),
    joins: draft.joins,
    fields: draft.fields,
    filters: draft.filters.map(({ field, op, value }) => ({
      field,
      op,
      value: nullOperator(op) ? null : value,
    })),
    limit: Number(draft.limit),
  }
}
export function previewReport(
  source: Source,
  target: ReaderTarget,
  draft: ReportDraft,
  password: string,
  signal: AbortSignal,
  callbacks: StreamCallbacks,
) {
  const body = request(source, target, password, reportOperation(draft))
  return streamQuery(source.engine, JSON.stringify(body), signal, callbacks)
}

export function reportReview(
  source: Source,
  target: ReaderTarget,
  draft: ReportDraft,
): ExportReview {
  const operation = reportOperation(draft)
  const ref = (field: { source: number; column: string }) =>
    's' + (field.source + 1) + '.' + field.column
  return {
    engine: source.engine,
    kind: 'report',
    target: source.name + ' · ' + targetLabel(target, true),
    sources: operation.sources.map(
      (relation, index) => 's' + (index + 1) + ': ' + relation.schema + '.' + relation.table,
    ),
    fields: operation.fields.map(({ kind, field }) =>
      kind === 'value' ? ref(field) : kind + '(' + ref(field) + ')',
    ),
    filters: operation.filters.map(({ field, op, value }) => ({
      field: ref(field),
      operator: op,
      values: value === null ? [] : [value],
    })),
    scope: operation.joins.length
      ? operation.joins.map((join) => ({
          message:
            join.kind === 'inner' ? 'inner join {left} = {right}' : 'left join {left} = {right}',
          values: { left: ref(join.left), right: ref(join.right) },
        }))
      : [{ message: 'Single source' }],
    defaultRows: operation.limit,
    maxRows: 100,
    body: (format, maxRows, maxBytes, password) =>
      JSON.stringify(
        request(source, target, password, {
          kind: 'export',
          format,
          maxRows,
          maxBytes,
          source: { ...operation, limit: maxRows },
        }),
      ),
  }
}
