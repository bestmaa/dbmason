import type { ReactNode } from 'react'
export interface ReportUIProps {
  reportLabel: string
  formSlot: ReactNode
  resultSlot: ReactNode
}
export function ReportUI(props: ReportUIProps) {
  return (
    <section className="report-builder" aria-label={props.reportLabel}>
      {props.formSlot}
      {props.resultSlot}
    </section>
  )
}
