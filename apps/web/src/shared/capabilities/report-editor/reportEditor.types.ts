export type FieldKind = 'text' | 'number' | 'date' | 'instant' | 'other'
export type Column = { name: string; kind: FieldKind }
export type SourceDraft = {
  schema: string
  table: string
  columns: Column[] | null
  clipped: boolean
}
export type Reference = { source: number; column: string }
export type FieldFunction = 'value' | 'day' | 'count' | 'sum'
export type FilterOperator = 'eq' | 'ne' | 'lt' | 'lte' | 'gt' | 'gte' | 'isNull' | 'notNull'
export type JoinDraft = { kind: 'inner' | 'left'; left: Reference; right: Reference }
export type FieldDraft = { kind: FieldFunction; field: Reference }
export type FilterDraft = { field: Reference; op: FilterOperator; value: string }
export type ReportDraft = {
  sources: SourceDraft[]
  joins: JoinDraft[]
  fields: FieldDraft[]
  filters: FilterDraft[]
  limit: string
}
