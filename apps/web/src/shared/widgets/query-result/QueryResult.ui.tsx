import type { ReactNode } from 'react'
export interface QueryResultUIProps {
  status: string
  gridSlot: ReactNode
}
export function QueryResultUI(props: QueryResultUIProps) {
  return (
    <section aria-label="Query result">
      <p role="status">{props.status}</p>
      {props.gridSlot}
    </section>
  )
}
