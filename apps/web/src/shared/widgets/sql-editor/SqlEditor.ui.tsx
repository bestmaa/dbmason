import type { ReactNode } from 'react'
export interface SqlEditorUIProps {
  labelSlot: ReactNode
  highlightSlot: ReactNode
  inputSlot: ReactNode
}
export function SqlEditorUI(props: SqlEditorUIProps) {
  return (
    <div className="sql-editor">
      {props.labelSlot}
      <div className="sql-editor-surface">
        {props.highlightSlot}
        {props.inputSlot}
      </div>
    </div>
  )
}
