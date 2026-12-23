import type { ReactNode } from 'react'
export interface SqlCompletionUIProps {
  fieldsSlot: ReactNode
  actionsSlot: ReactNode
  suggestionsSlot: ReactNode
}
export function SqlCompletionUI(props: SqlCompletionUIProps) {
  return (
    <div className="query-completion">
      {props.fieldsSlot}
      {props.actionsSlot}
      {props.suggestionsSlot}
    </div>
  )
}
