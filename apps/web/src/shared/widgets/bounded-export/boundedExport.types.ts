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
  filters: string[]
  scope: string[]
  defaultRows: number
  maxRows: number
  body: (format: ExportFormat, maxRows: number, maxBytes: number, password: string) => string
}
