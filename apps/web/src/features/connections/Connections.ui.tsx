import type { ReactNode } from 'react'

export interface ConnectionsUIProps {
  onBack: () => void
  onRefresh: () => void
  onCreate: () => void
  busy: boolean
  canCreate: boolean
  message: string
  title: string
  account: string
  listSlot: ReactNode
  contextSlot: ReactNode
  detailSlot: ReactNode
  selectorSlot: ReactNode
}
export function ConnectionsUI(props: ConnectionsUIProps) {
  return (
    <main className="connections">
      <header>
        <span className="brand">DBMason</span>
        <span className="account-label">{props.account}</span>
        <button disabled={props.busy} onClick={props.onBack}>
          My account
        </button>
      </header>
      <div className="servers">
        <aside aria-label="Saved servers">
          {props.selectorSlot}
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
          {props.contextSlot}

          {props.busy && <p role="status">Working…</p>}
          <p role="alert">{props.message}</p>
          {props.detailSlot}
        </section>
      </div>
    </main>
  )
}
