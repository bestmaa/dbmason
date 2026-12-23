import type { ReactNode } from 'react'
export interface FiltersUIProps {
  filterHint: string
  conditionsSlot: ReactNode
  sortsSlot: ReactNode
  actionsSlot: ReactNode
}
export function FiltersUI(props: FiltersUIProps) {
  return (
    <div className="filter-editor">
      <p>{props.filterHint}</p>
      {props.conditionsSlot}
      {props.sortsSlot}
      {props.actionsSlot}
    </div>
  )
}
