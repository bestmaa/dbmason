import type { ReactNode } from 'react'
export interface TemplatesUIProps {
  formSlot: ReactNode
}
export function TemplatesUI(props: TemplatesUIProps) {
  return (
    <section>
      <h2>Build a login URL</h2>
      {props.formSlot}
    </section>
  )
}
