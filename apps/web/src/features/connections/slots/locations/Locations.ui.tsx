import type { ReactNode } from 'react'
export interface LocationsUIProps {
  toggleSlot: ReactNode
  panelSlot: ReactNode
}
export function LocationsUI(props: LocationsUIProps) {
  return (
    <section className="workspace-locations" aria-label="Database locations">
      {props.toggleSlot}
      {props.panelSlot}
    </section>
  )
}
