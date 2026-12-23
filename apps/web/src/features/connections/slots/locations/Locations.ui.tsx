import type { ReactNode } from 'react'
export interface LocationsUIProps {
  toggleSlot: ReactNode
  panelSlot: ReactNode
  label: string
}
export function LocationsUI(props: LocationsUIProps) {
  return (
    <section className="workspace-locations" aria-label={props.label}>
      {props.toggleSlot}
      {props.panelSlot}
    </section>
  )
}
