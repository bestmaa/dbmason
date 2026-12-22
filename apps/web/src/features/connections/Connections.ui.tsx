import type { ReactNode } from 'react'

export interface ConnectionsUIProps {
  onBack: () => void
  onRefresh: () => void
  onCreate: () => void
  busy: boolean
  canCreate: boolean
  message: string
  title: string
  listSlot: ReactNode
  detailSlot: ReactNode
}
export function ConnectionsUI(props: ConnectionsUIProps) {
  return (
    <main className="connections">
      <header>
        <span className="brand">DBMason</span>
        <span>Local workspace</span>
        <button disabled={props.busy} onClick={props.onBack}>
          My account
        </button>
      </header>
      <div className="servers">
        <aside>
          <p className="eyebrow">Saved connections</p>
          <div className="server-actions">
            {props.canCreate && (
              <button className="selected" disabled={props.busy} onClick={props.onCreate}>
                Add connection
              </button>
            )}
            <button disabled={props.busy} onClick={props.onRefresh}>
              Refresh
            </button>
          </div>
          {props.listSlot}
        </aside>
        <section className="server-panel">
          <h1>{props.title}</h1>
          {props.busy && <p role="status">Working…</p>}
          <p role="alert">{props.message}</p>
          {props.detailSlot}
        </section>
      </div>
    </main>
  )
}
