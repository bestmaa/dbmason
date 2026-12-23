import type { ReactNode } from 'react'
export interface ReportUIProps {
  formSlot: ReactNode
  resultSlot: ReactNode
}
export function ReportUI(props: ReportUIProps) {
  return (
    <section className="report-builder" aria-label="Read-only report builder">
      {props.formSlot}
      {props.resultSlot}
    </section>
  )
}
