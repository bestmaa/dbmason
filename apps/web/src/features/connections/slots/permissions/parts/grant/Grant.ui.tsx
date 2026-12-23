import type { ReactNode } from 'react'
interface GrantUIProps {
  copy: { description: string; recheck: string }
  formSlot: ReactNode
  resultSlot: ReactNode
  error: string
}
export function GrantUI(props: GrantUIProps) {
  return (
    <section>
      <p>{props.copy.description}</p>
      <p>{props.copy.recheck}</p>
      {props.formSlot}
      <p role="alert">{props.error}</p>
      {props.resultSlot}
    </section>
  )
}
