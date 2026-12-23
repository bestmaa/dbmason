import type { ReactNode } from 'react'
interface ScopedUIProps {
  copy: { mysql: string; postgres: string; warning: string }
  mysql: boolean
  formSlot: ReactNode
  resultSlot: ReactNode
  error: string
}
export function ScopedUI(props: ScopedUIProps) {
  return (
    <section>
      {props.mysql ? <p>{props.copy.mysql}</p> : <p>{props.copy.postgres}</p>}
      <p>{props.copy.warning}</p>
      {props.formSlot}
      <p role="alert">{props.error}</p>
      {props.resultSlot}
    </section>
  )
}
