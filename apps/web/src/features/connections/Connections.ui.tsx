import type { ReactNode } from 'react'

export interface ConnectionsUIProps {
  onBack: () => void
  busy: boolean
  message: string
  title: string
  account: string
  navigationSlot: ReactNode
  navigationToggleSlot: ReactNode
  contextSlot: ReactNode
  detailSlot: ReactNode
  copy: { account: string; working: string }
}
export function ConnectionsUI(props: ConnectionsUIProps) {
  return (
    <main className="connections">
      <header>
        <span className="brand">DBMason</span>
        <span className="account-label">{props.account}</span>
        <button disabled={props.busy} onClick={props.onBack}>
          {props.copy.account}
        </button>
        {props.navigationToggleSlot}
      </header>
      <div className="servers">
        {props.navigationSlot}
        <section className="server-panel">
          <h1>{props.title}</h1>
          {props.contextSlot}

          {props.busy && <p role="status">{props.copy.working}</p>}
          <p role="alert">{props.message}</p>
          {props.detailSlot}
        </section>
      </div>
    </main>
  )
}
