import type { ReactNode } from 'react'
export interface QueryLibraryUIProps {
  originSlot: ReactNode
  toggleSlot: ReactNode
  panelSlot: ReactNode
}
export function QueryLibraryUI(props: QueryLibraryUIProps) {
  return (
    <div className="query-library">
      {props.originSlot}
      {props.toggleSlot}
      {props.panelSlot}
    </div>
  )
}
