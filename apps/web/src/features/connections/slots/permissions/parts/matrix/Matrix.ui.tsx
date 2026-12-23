import type { ReactNode } from 'react'
interface MatrixUIProps {
  copy: { description: string }
  formSlot: ReactNode
  resultsSlot: ReactNode
  hint: string
  error: string
}
export function MatrixUI(props: MatrixUIProps) {
  return (
    <section>
      <p>{props.copy.description}</p>
      <p className="matrix-hint">{props.hint}</p>
      {props.formSlot}
      <p role="alert">{props.error}</p>
      {props.resultsSlot}
    </section>
  )
}
