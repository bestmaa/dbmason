import type { ReactNode } from 'react'
export interface MysqlUIProps {
  copy: { heading: string; description: string; preset: string }
  formSlot: ReactNode
  resultSlot: ReactNode
  error: string
}
export function MysqlUI(props: MysqlUIProps) {
  return (
    <section className="pg-privileges">
      <h3>{props.copy.heading}</h3>
      <p>{props.copy.description}</p>
      <p>{props.copy.preset}</p>
      {props.formSlot}
      <p role="alert">{props.error}</p>
      {props.resultSlot}
    </section>
  )
}
