import type { ReactNode } from 'react'
export interface ReportSourcesUIProps {
  sourcesSlot: ReactNode
  actionsSlot: ReactNode
}
export function ReportSourcesUI(props: ReportSourcesUIProps) {
  return (
    <section className="report-section" aria-label="Report sources">
      <h3>Sources and relationships</h3>
      {props.sourcesSlot}
      {props.actionsSlot}
    </section>
  )
}
