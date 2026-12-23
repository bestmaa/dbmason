import type { ReactNode } from 'react'
interface SchemasUIProps {
  copy: { description: string }
  formSlot: ReactNode
  inventorySlot: ReactNode
  resultSlot: ReactNode
  error: string
}
export function SchemasUI(props: SchemasUIProps) {
  return (
    <section>
      <p>{props.copy.description}</p>
      {props.formSlot}
      <p role="alert">{props.error}</p>
      {props.resultSlot}
      {props.inventorySlot}
    </section>
  )
}
