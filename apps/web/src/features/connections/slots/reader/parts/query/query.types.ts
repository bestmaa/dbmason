import type { ReaderTarget, ReadResult } from '../../reader.logic'
import type {
  LibraryKind,
  LibraryMetadata,
} from '../../../../../../shared/capabilities/query-library/queryLibrary.api'

export type QueryRows = Pick<ReadResult, 'columns' | 'rows' | 'truncated'>
export type Suggestion = { schema: string; table: string; column: string }
export type Completion = { entries: Suggestion[]; truncated: boolean; checked: number }
export type Phase = 'idle' | 'running' | 'cancelling' | 'loading'
export type QueryTab = {
  id: number
  target: ReaderTarget
  confirmed: boolean
  sql: string
  limit: string
  schema: string
  search: string
  suggestions: Completion | null
  result: QueryRows | null
  elapsed: number | null
  message: string
  phase: Phase
  origin: { kind: LibraryKind; metadata: LibraryMetadata } | null
}
export type UpdateTab = (id: number, change: (tab: QueryTab) => QueryTab) => void
