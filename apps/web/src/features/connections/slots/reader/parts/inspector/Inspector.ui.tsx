import type { ReactNode } from 'react'
export interface InspectorUIProps {
  objectLabel: string
  summarySlot: ReactNode
  columnsSlot: ReactNode
  indexesSlot: ReactNode
  linksSlot: ReactNode
}
export function InspectorUI(props: InspectorUIProps) {
  return (
    <section className="inspector" aria-label={props.objectLabel}>
      <header role="status">{props.summarySlot}</header>
      {props.columnsSlot}
      {props.indexesSlot}
      {props.linksSlot}
    </section>
  )
}
