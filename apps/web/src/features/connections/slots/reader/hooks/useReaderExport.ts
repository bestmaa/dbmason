import { useState } from 'react'
import { exportBody } from '../reader.logic'
import type { ReadRequest, ReadResult, Source } from '../reader.logic'
import type { ExportReview } from '../../../../../shared/widgets/bounded-export/boundedExport.types'

type Scope = Omit<ReadRequest, 'password'>
function reviewRows(source: Source, scope: Scope, data: ReadResult): ExportReview | null {
  const operation = scope.operation
  if (operation.kind !== 'search' || !('search' in data) || !data.columns.length) return null
  const fields = data.search.fields
  const mapping = new Map(fields.map((field) => [field.name, field.id]))
  const selected = data.columns.map((name) => mapping.get(name) ?? '')
  if (selected.some((id) => !id) || new Set(selected).size !== selected.length) return null
  const nameFor = (id: string) => fields.find((field) => field.id === id)?.name ?? id
  const page = { ...operation.page, columns: selected }
  const criteria = operation.criteria
  return {
    engine: source.engine,
    kind: 'rows',
    target:
      source.name +
      ' · ' +
      scope.database +
      ' / ' +
      scope.user +
      (scope.host ? '@' + scope.host : ''),
    sources: [page.schema + '.' + page.table],
    fields: data.columns,
    filters: criteria.filters.map((filter) => ({
      field: nameFor(filter.field),
      operator: filter.op,
      values: filter.values,
    })),
    scope: [
      criteria.sort.length
        ? {
            message: 'Order: {order}',
            values: {
              order: criteria.sort
                .map((sort) => nameFor(sort.field) + ' ' + sort.direction)
                .join(', '),
            },
          }
        : { message: 'Current page order' },
      criteria.after.length
        ? { message: 'Current page cursor retained' }
        : { message: 'Offset {offset}', values: { offset: page.offset } },
    ],
    defaultRows: page.limit,
    maxRows: 200,
    body: (format, maxRows, maxBytes, password) =>
      exportBody(
        scope,
        { ...operation, page: { ...page, limit: maxRows } },
        format,
        maxRows,
        maxBytes,
        password,
      ),
  }
}
export function useReaderExport(source: Source) {
  const [review, setReview] = useState<ExportReview | null>(null)
  return {
    review,
    clear: () => setReview(null),
    capture: (scope: Scope, data: ReadResult) => setReview(reviewRows(source, scope, data)),
  }
}
