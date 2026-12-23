import type { ReactNode } from 'react'
export interface ReportFiltersUIProps {
  filtersLabel: string
  heading: string
  filtersHint: string
  filtersSlot: ReactNode
  actionsSlot: ReactNode
}
export function ReportFiltersUI(props: ReportFiltersUIProps) {
  return (
    <section className="report-section" aria-label={props.filtersLabel}>
      <h3>{props.heading}</h3>
      <p>{props.filtersHint}</p>
      {props.filtersSlot}
      {props.actionsSlot}
    </section>
  )
}
