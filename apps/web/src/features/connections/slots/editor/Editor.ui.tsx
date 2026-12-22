import type { ReactNode } from 'react'

export interface EditorUIProps {
  fieldsSlot: ReactNode
  busy: boolean
  onCancel: () => void
}
export function EditorUI(props: EditorUIProps) {
  return (
    <div className="connection-fields">
      {props.fieldsSlot}
      <div className="server-actions">
        <button type="submit" disabled={props.busy}>
          Review changes
        </button>
        <button type="button" disabled={props.busy} onClick={props.onCancel}>
          Cancel
        </button>
      </div>
    </div>
  )
}
