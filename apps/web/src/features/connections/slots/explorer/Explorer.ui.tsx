import type { ReactNode } from 'react'
export interface ExplorerUIProps {
  searchSlot: ReactNode
  treeSlot: ReactNode
  truncated: boolean
}
export function ExplorerUI(props: ExplorerUIProps) {
  return (
    <div className="explorer">
      {props.searchSlot}
      <div role="tree" aria-label="Server explorer" className="server-list">
        {props.treeSlot}
      </div>
      {props.truncated && <p>Showing the first 200 connections.</p>}
    </div>
  )
}
