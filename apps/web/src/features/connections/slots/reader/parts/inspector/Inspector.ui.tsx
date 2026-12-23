import type { ReactNode } from 'react'
export interface InspectorUIProps {
  summarySlot: ReactNode
  columnsSlot: ReactNode
  indexesSlot: ReactNode
  linksSlot: ReactNode
}
export function InspectorUI(props: InspectorUIProps) {
  return (
    <section className="inspector" aria-label="Object details">
      <header role="status">{props.summarySlot}</header>
      {props.columnsSlot}
      {props.indexesSlot}
      {props.linksSlot}
    </section>
  )
}
