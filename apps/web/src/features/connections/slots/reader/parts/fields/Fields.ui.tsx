import type { ReactNode } from 'react'

export interface FieldsUIProps {
  fieldsSlot: ReactNode
}

export function FieldsUI(props: FieldsUIProps) {
  return <div className="reader-fields">{props.fieldsSlot}</div>
}
