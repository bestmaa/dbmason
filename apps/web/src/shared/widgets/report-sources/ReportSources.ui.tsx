import type { ReactNode } from 'react'
export interface ReportSourcesUIProps {
  sourcesLabel: string
  heading: string
  sourcesSlot: ReactNode
  actionsSlot: ReactNode
}
export function ReportSourcesUI(props: ReportSourcesUIProps) {
  return (
    <section className="report-section" aria-label={props.sourcesLabel}>
      <h3>{props.heading}</h3>
      {props.sourcesSlot}
      {props.actionsSlot}
    </section>
  )
}
