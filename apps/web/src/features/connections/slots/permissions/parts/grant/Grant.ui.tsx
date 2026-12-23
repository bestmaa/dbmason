import type { ReactNode } from 'react'
interface GrantUIProps {
  formSlot: ReactNode
  resultSlot: ReactNode
  error: string
}
export function GrantUI(props: GrantUIProps) {
  return (
    <section>
      <p>
        Review one direct table privilege. Other accounts, tables, schemas and databases stay
        unchanged.
      </p>
      <p>Rechecking a preview reads current permissions again. It does not apply changes.</p>
      {props.formSlot}
      <p role="alert">{props.error}</p>
      {props.resultSlot}
    </section>
  )
}
