import type { ReactNode } from 'react'
export interface FiltersUIProps {
  conditionsSlot: ReactNode
  sortsSlot: ReactNode
  actionsSlot: ReactNode
}
export function FiltersUI(props: FiltersUIProps) {
  return (
    <div className="filter-editor">
      <p>Match every condition. Dates and timestamps use UTC. Ranges include both ends.</p>
      {props.conditionsSlot}
      {props.sortsSlot}
      {props.actionsSlot}
    </div>
  )
}
