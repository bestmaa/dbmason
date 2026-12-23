import type { ReactNode } from 'react'

export interface EditorUIProps {
  fieldsSlot: ReactNode
  busy: boolean
  onCancel: () => void
  reviewLabel: string
  cancelLabel: string
}
export function EditorUI(props: EditorUIProps) {
  return (
    <div className="connection-fields">
      {props.fieldsSlot}
      <div className="server-actions">
        <button type="submit" disabled={props.busy}>
          {props.reviewLabel}
        </button>
        <button type="button" disabled={props.busy} onClick={props.onCancel}>
          {props.cancelLabel}
        </button>
      </div>
    </div>
  )
}
