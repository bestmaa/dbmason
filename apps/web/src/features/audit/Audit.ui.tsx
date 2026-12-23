import type { ReactNode } from 'react'
export interface AuditUIProps {
  readOnlyCaption: string
  accountLabel: string
  title: string
  allLabel: string
  missingLabel: string
  refreshLabel: string
  explanation: string
  eventsSlot: ReactNode
  missingPressed: 'true' | 'false'
  allPressed: 'true' | 'false'
  onRefresh: () => void
  onAll: () => void
  onMissing: () => void
  onBack: () => void
}
export function AuditUI(props: AuditUIProps) {
  return (
    <main className="audit">
      <header>
        <span className="brand">DBMason</span>
        <span className="badge">{props.readOnlyCaption}</span>
        <button onClick={props.onBack}>{props.accountLabel}</button>
      </header>
      <h1>{props.title}</h1>
      <div className="toolbar">
        <button aria-pressed={props.allPressed} onClick={props.onAll}>
          {props.allLabel}
        </button>
        <button aria-pressed={props.missingPressed} onClick={props.onMissing}>
          {props.missingLabel}
        </button>
        <button onClick={props.onRefresh}>{props.refreshLabel}</button>
      </div>
      <p>{props.explanation}</p>
      {props.eventsSlot}
    </main>
  )
}
