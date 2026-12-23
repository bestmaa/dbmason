import type {
  Column,
  FieldKind,
  FieldFunction,
  FilterOperator,
  Reference,
  ReportDraft,
  SourceDraft,
} from './reportEditor.types'

export function newSource(schema: string): SourceDraft {
  return { schema, table: '', columns: null, clipped: false }
}
export function newReport(schema: string): ReportDraft {
  return { sources: [newSource(schema)], joins: [], fields: [], filters: [], limit: '100' }
}
export function columnAt(sources: SourceDraft[], field: Reference): Column | undefined {
  return sources[field.source]?.columns?.find((column) => column.name === field.column)
}
export function firstColumn(sources: SourceDraft[], source?: number): Reference {
  const index = source ?? sources.findIndex((item) => Boolean(item.columns?.length))
  return { source: Math.max(0, index), column: sources[index]?.columns?.[0]?.name ?? '' }
}
export function functionsFor(kind?: FieldKind): FieldFunction[] {
  if (!kind) return []
  const values: FieldFunction[] = ['value', 'count']
  if (kind === 'number') values.push('sum')
  if (kind === 'date' || kind === 'instant') values.push('day')
  return values
}
export function operatorsFor(kind?: FieldKind): FilterOperator[] {
  if (!kind) return []
  const values: FilterOperator[] = ['isNull', 'notNull']
  if (kind !== 'other') values.unshift('eq', 'ne')
  if (kind === 'number' || kind === 'date' || kind === 'instant')
    values.push('lt', 'lte', 'gt', 'gte')
  return values
}
export function nullOperator(op: FilterOperator) {
  return op === 'isNull' || op === 'notNull'
}
export function joinColumns(source: SourceDraft | undefined, matching?: FieldKind) {
  return (source?.columns ?? []).filter(
    (column) => column.kind !== 'other' && (!matching || column.kind === matching),
  )
}
export function compatible(left: Column | undefined, right: Column | undefined) {
  return Boolean(left && right && left.kind !== 'other' && left.kind === right.kind)
}
export function invalidateSource(
  draft: ReportDraft,
  source: number,
  replacement: SourceDraft,
): ReportDraft {
  return {
    ...draft,
    sources: draft.sources.map((item, index) => (index === source ? replacement : item)),
    joins: draft.joins.map((join) => ({
      ...join,
      left: join.left.source === source ? { ...join.left, column: '' } : join.left,
      right: join.right.source === source ? { ...join.right, column: '' } : join.right,
    })),
    fields: draft.fields.filter((field) => field.field.source !== source),
    filters: draft.filters.filter((filter) => filter.field.source !== source),
  }
}
export function validReport(draft: ReportDraft) {
  const limit = Number(draft.limit)
  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100 ||
    !draft.fields.length ||
    draft.fields.length > 16 ||
    draft.filters.length > 6
  )
    return false
  if (
    draft.sources.length < 1 ||
    draft.sources.length > 3 ||
    draft.sources.some((source) => !source.schema || !source.table || !source.columns?.length)
  )
    return false
  if (
    draft.joins.length !== draft.sources.length - 1 ||
    draft.joins.some(
      (join, index) =>
        join.right.source !== index + 1 ||
        join.left.source >= join.right.source ||
        !compatible(columnAt(draft.sources, join.left), columnAt(draft.sources, join.right)),
    )
  )
    return false
  if (
    draft.fields.some(
      ({ field, kind }) => !functionsFor(columnAt(draft.sources, field)?.kind).includes(kind),
    )
  )
    return false
  const labels = draft.fields.map(({ kind, field }) =>
    [kind, field.source, field.column].join('\0'),
  )
  if (new Set(labels).size !== labels.length) return false
  return draft.filters.every(({ field, op, value }) => {
    const kind = columnAt(draft.sources, field)?.kind
    return (
      operatorsFor(kind).includes(op) &&
      (nullOperator(op) || kind === 'text' || Boolean(value.trim()))
    )
  })
}
