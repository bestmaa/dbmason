import type { ReactNode } from 'react'
export interface TemplatesUIProps {
  formSlot: ReactNode
  title: string
}
export function TemplatesUI(props: TemplatesUIProps) {
  return (
    <section>
      <h2>{props.title}</h2>
      {props.formSlot}
    </section>
  )
}
