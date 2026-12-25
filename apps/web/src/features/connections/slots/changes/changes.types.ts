export type Operation = 'insert' | 'update' | 'delete' | 'import'
export type Duplicates = 'reject' | 'skipExact'
export type Row = Record<string, string | null>

export type Selection = {
  database: string
  user: string
  schema: string
  table: string
  operation: Operation
  rows: Row[]
  duplicates: Duplicates
}

export type Command = Selection & {
  action: 'recordChange'
  connection: { id: string; revision: string }
  password: string
  confirm?: string
}

export type Outcome = 'ready' | 'inserted' | 'updated' | 'deleted' | 'skipped' | 'invalid' | 'conflict'
export type Progress = {
  status: 'blocked' | 'verified' | 'failed'
  outcomes: (Outcome | 'notApplied')[]
  target: Omit<Selection, 'rows' | 'operation'> | null
}

export type Result = {
  status: 'preview' | 'verified' | 'blocked'
  proof?: string | undefined
  keys: string[]
  before: (Row | null)[]
  results: Outcome[]
}

export type Issue = 'input' | 'size' | 'denied' | 'stale' | 'busy' | 'previewFailed' | 'uncertain'
