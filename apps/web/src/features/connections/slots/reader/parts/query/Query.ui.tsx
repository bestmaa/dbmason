import type { ReactNode } from 'react'

export interface QueryUIProps {
  tabsSlot: ReactNode
  actionsSlot: ReactNode
  panelSlot: ReactNode
  activeTab: string
}
export function QueryUI(props: QueryUIProps) {
  return (
    <section className="sql-workspace" aria-label="Read-only SQL editor">
      <div className="sql-tabs" role="tablist" aria-label="SQL queries">
        {props.tabsSlot}
      </div>
      {props.actionsSlot}
      <div role="tabpanel" id="sql-panel" aria-labelledby={props.activeTab}>
        {props.panelSlot}
      </div>
    </section>
  )
}
