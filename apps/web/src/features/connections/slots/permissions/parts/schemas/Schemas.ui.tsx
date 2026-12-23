import type { ReactNode } from 'react'
interface SchemasUIProps {
  formSlot: ReactNode
  inventorySlot: ReactNode
  resultSlot: ReactNode
  error: string
}
export function SchemasUI(props: SchemasUIProps) {
  return (
    <section>
      <p>
        Inspect existing schemas or create one with an explicit owner. Creating a schema does not
        grant permission to create other schemas.
      </p>
      {props.formSlot}
      <p role="alert">{props.error}</p>
      {props.resultSlot}
      {props.inventorySlot}
    </section>
  )
}
