import type { ReactNode } from 'react'
export interface BranchUIProps {
  pathSlot: ReactNode
  searchSlot: ReactNode
  submitSlot: ReactNode
  summarySlot: ReactNode
  nodesSlot: ReactNode
  pagingSlot: ReactNode
}
export function BranchUI(props: BranchUIProps) {
  return (
    <section className="object-browser" aria-label="Object explorer">
      <div className="object-search">
        {props.searchSlot}
        {props.submitSlot}
      </div>
      <div className="object-path" role="group" aria-label="Selected path">
        {props.pathSlot}
      </div>
      {props.summarySlot}
      {props.nodesSlot}
      <div className="server-actions">{props.pagingSlot}</div>
    </section>
  )
}
