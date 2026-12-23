import type { ReactNode } from 'react'
export interface ActionUIProps {
  copy: { description: string }
  formSlot: ReactNode
  resultSlot: ReactNode
  error: string
}
export function ActionUI(props: ActionUIProps) {
  return (
    <section>
      <p>{props.copy.description}</p>
      {props.formSlot}
      <p role="alert">{props.error}</p>
      {props.resultSlot}
    </section>
  )
}
