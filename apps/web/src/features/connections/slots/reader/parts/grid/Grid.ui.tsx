import type { ReactNode } from 'react'
export interface GridUIProps {
  controlsSlot: ReactNode
  gridSlot: ReactNode
  detailSlot: ReactNode
  pagingSlot: ReactNode
}
export function GridUI(props: GridUIProps) {
  return (
    <section className="data-sheet" aria-label="Browse results">
      {props.controlsSlot}
      {props.gridSlot}
      {props.detailSlot}
      {props.pagingSlot}
    </section>
  )
}
