import type { ReactNode } from 'react'
export interface ContextUIProps {
  environmentSlot: ReactNode
  accessSlot: ReactNode
  tabsSlot: ReactNode
  pathSlot: ReactNode
  account: string
  engine: string
}
export function ContextUI(props: ContextUIProps) {
  return (
    <div>
      <div className="workspace-context">
        <span>{props.engine}</span>
        {props.environmentSlot}
        {props.accessSlot}
      </div>
      <p className="db-identity">{props.account}</p>
      {props.pathSlot}
      <div role="tablist" aria-label="Workspace sections" className="workspace-tabs">
        {props.tabsSlot}
      </div>
    </div>
  )
}
