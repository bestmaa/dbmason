import type { ReactNode } from 'react'
export interface ActivityUIProps {
  statsSlot: ReactNode
  onRefresh: () => void
  message: string
  busy: boolean
  title: string
  description: string
  refreshLabel: string
  loadingLabel: string
}
export function ActivityUI(props: ActivityUIProps) {
  return (
    <section className="activity">
      <h2>{props.title}</h2>
      <p>{props.description}</p>
      <button disabled={props.busy} onClick={props.onRefresh}>
        {props.refreshLabel}
      </button>
      {props.busy && <p role="status">{props.loadingLabel}</p>}
      <p role="alert">{props.message}</p>
      {props.statsSlot}
    </section>
  )
}
