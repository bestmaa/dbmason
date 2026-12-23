import type { ReactNode } from 'react'
export interface ActivityUIProps {
  statsSlot: ReactNode
  onRefresh: () => void
  message: string
  busy: boolean
}
export function ActivityUI(props: ActivityUIProps) {
  return (
    <section className="activity">
      <h2>Server activity</h2>
      <p>Read a server-wide snapshot with the saved login. Session counts include this check.</p>
      <button disabled={props.busy} onClick={props.onRefresh}>
        Refresh activity
      </button>
      {props.busy && <p role="status">Reading statistics…</p>}
      <p role="alert">{props.message}</p>
      {props.statsSlot}
    </section>
  )
}
