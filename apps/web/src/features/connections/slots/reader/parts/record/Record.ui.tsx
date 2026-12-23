import type { ReactNode } from 'react'
export interface RecordUIProps {
  closeLabel: string
  onClose: () => void
  headingSlot: ReactNode
  contentSlot: ReactNode
  statusSlot: ReactNode
}
export function RecordUI(props: RecordUIProps) {
  return (
    <div className="record-shell">
      <header>
        <div>{props.headingSlot}</div>
        <button type="button" onClick={props.onClose}>
          {props.closeLabel}
        </button>
      </header>
      {props.contentSlot}
      <footer role="status">{props.statusSlot}</footer>
    </div>
  )
}
