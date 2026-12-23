import type { ReactNode } from 'react'
export interface ActionUIProps {
  formSlot: ReactNode
  resultSlot: ReactNode
  error: string
}
export function ActionUI(props: ActionUIProps) {
  return (
    <section>
      <p>
        Check live catalog permissions without running the action. The result does not verify a
        password, network access or which rows are visible.
      </p>
      {props.formSlot}
      <p role="alert">{props.error}</p>
      {props.resultSlot}
    </section>
  )
}
