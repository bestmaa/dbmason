import type { ReactNode } from 'react'
export interface RecordUIProps {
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
          Close record
        </button>
      </header>
      {props.contentSlot}
      <footer role="status">{props.statusSlot}</footer>
    </div>
  )
}
