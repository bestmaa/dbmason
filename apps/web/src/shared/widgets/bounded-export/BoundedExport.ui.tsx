import type { ReactNode } from 'react'
export interface BoundedExportUIProps {
  toggleSlot: ReactNode
  reviewSlot: ReactNode
}
export function BoundedExportUI(props: BoundedExportUIProps) {
  return (
    <div className="bounded-export">
      {props.toggleSlot}
      {props.reviewSlot}
    </div>
  )
}
