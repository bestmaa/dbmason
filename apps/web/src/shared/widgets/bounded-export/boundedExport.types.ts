import type {
  ExportEngine,
  ExportFormat,
} from '../../capabilities/bounded-export/boundedExport.api'
export type ExportReview = {
  engine: ExportEngine
  kind: 'rows' | 'report'
  target: string
  sources: string[]
  fields: string[]
  filters: { field: string; operator: string; values: string[] }[]
  scope: { message: string; values?: Record<string, string | number> }[]
  defaultRows: number
  maxRows: number
  body: (format: ExportFormat, maxRows: number, maxBytes: number, password: string) => string
}
