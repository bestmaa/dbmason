import type { ReactNode } from 'react'
export interface AuditUIProps {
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
        <span className="badge">Read only</span>
        <button onClick={props.onBack}>My account</button>
      </header>
      <h1>Audit trail</h1>
      <div className="toolbar">
        <button aria-pressed={props.allPressed} onClick={props.onAll}>
          All events
        </button>
        <button aria-pressed={props.missingPressed} onClick={props.onMissing}>
          Missing completion
        </button>
        <button onClick={props.onRefresh}>Refresh latest</button>
      </div>
      <p>
        A missing completion can mean work is still running. Check the live server and match the
        request and plan before making another change.
      </p>
      {props.eventsSlot}
    </main>
  )
}
