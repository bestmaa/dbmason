import type { ReactNode } from 'react'
export interface ReportFieldsUIProps {
  fieldsLabel: string
  fieldsHint: string
  fieldSlot: ReactNode
  actionsSlot: ReactNode
}
export function ReportFieldsUI(props: ReportFieldsUIProps) {
  return (
    <section className="report-section" aria-label={props.fieldsLabel}>
      <h3>{props.fieldsLabel}</h3>
      <p>{props.fieldsHint}</p>
      {props.fieldSlot}
      {props.actionsSlot}
    </section>
  )
}
