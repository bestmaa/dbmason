import type { ReactNode } from 'react'
export interface QueryResultUIProps {
  resultLabel: string
  status: string
  gridSlot: ReactNode
}
export function QueryResultUI(props: QueryResultUIProps) {
  return (
    <section aria-label={props.resultLabel}>
      <p role="status">{props.status}</p>
      {props.gridSlot}
    </section>
  )
}
