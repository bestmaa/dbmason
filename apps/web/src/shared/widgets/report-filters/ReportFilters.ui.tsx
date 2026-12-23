import type { ReactNode } from 'react'
export interface ReportFiltersUIProps {
  filtersSlot: ReactNode
  actionsSlot: ReactNode
}
export function ReportFiltersUI(props: ReportFiltersUIProps) {
  return (
    <section className="report-section" aria-label="Report filters">
      <h3>Filters</h3>
      <p>Every condition must match before grouping. Date and time values use ISO formats.</p>
      {props.filtersSlot}
      {props.actionsSlot}
    </section>
  )
}
