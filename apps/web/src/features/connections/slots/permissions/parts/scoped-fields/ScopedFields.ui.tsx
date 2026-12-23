import type { ReactNode } from 'react'

interface ScopedFieldsUIProps {
  contentSlot: ReactNode
}

export function ScopedFieldsUI(props: ScopedFieldsUIProps) {
  return <div className="scoped-fields">{props.contentSlot}</div>
}
