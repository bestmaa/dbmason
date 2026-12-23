import type { ReactNode } from 'react'
export interface ExplorerUIProps {
  searchSlot: ReactNode
  treeSlot: ReactNode
  truncated: boolean
  treeLabel: string
  truncatedMessage: string
}
export function ExplorerUI(props: ExplorerUIProps) {
  return (
    <div className="explorer">
      {props.searchSlot}
      <div role="tree" aria-label={props.treeLabel} className="server-list">
        {props.treeSlot}
      </div>
      {props.truncated && <p>{props.truncatedMessage}</p>}
    </div>
  )
}
