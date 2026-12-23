import type {
  LibraryItem,
  LibraryKind,
  LibraryMetadata,
  LibraryTarget,
} from '../../capabilities/query-library/queryLibrary.api'

export type LibraryDraft = {
  id: number
  target: LibraryTarget
  confirmed: boolean
  sql: string
  origin: { kind: LibraryKind; metadata: LibraryMetadata } | null
  requiresRetarget: boolean
}
export type LibraryContext = {
  draft: LibraryDraft
  canOpen: boolean
  onOpen: (kind: LibraryKind, item: LibraryItem) => boolean
  onSaved: (id: number, item: LibraryMetadata) => void
}
