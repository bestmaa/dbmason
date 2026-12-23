import type { ReactNode } from 'react'
export interface QueryTargetUIProps {
  fieldsSlot: ReactNode
  actionsSlot: ReactNode
  passwordSlot: ReactNode
}
export function QueryTargetUI(props: QueryTargetUIProps) {
  return (
    <div className="query-target">
      {props.fieldsSlot}
      {props.actionsSlot}
      {props.passwordSlot}
    </div>
  )
}
