import type { ReactNode } from 'react'

export interface ReviewUIProps {
  tableSlot: ReactNode
  description: string
  actionSlot: ReactNode
}

export function ReviewUI(props: ReviewUIProps) {
  return (
    <section>
      {props.tableSlot}
      <p>{props.description}</p>
      {props.actionSlot}
    </section>
  )
}
