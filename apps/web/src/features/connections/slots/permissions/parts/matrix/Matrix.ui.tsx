import type { ReactNode } from 'react'
interface MatrixUIProps {
  formSlot: ReactNode
  resultsSlot: ReactNode
  hint: string
  error: string
}
export function MatrixUI(props: MatrixUIProps) {
  return (
    <section>
      <p>
        Compare up to eight logins on one table. Each row is a separate live check. Scroll across
        the actions and select a result to see its sources.
      </p>
      <p className="matrix-hint">{props.hint}</p>
      {props.formSlot}
      <p role="alert">{props.error}</p>
      {props.resultsSlot}
    </section>
  )
}
