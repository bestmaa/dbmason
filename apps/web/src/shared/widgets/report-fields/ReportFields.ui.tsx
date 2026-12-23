import type { ReactNode } from 'react'
export interface ReportFieldsUIProps {
  fieldSlot: ReactNode
  actionsSlot: ReactNode
}
export function ReportFieldsUI(props: ReportFieldsUIProps) {
  return (
    <section className="report-section" aria-label="Report fields">
      <h3>Report fields</h3>
      <p>Value and day fields form groups when count or sum is selected.</p>
      {props.fieldSlot}
      {props.actionsSlot}
    </section>
  )
}
