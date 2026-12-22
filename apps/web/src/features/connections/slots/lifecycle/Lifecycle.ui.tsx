import type { ReactNode } from 'react'
export interface LifecycleUIProps {
  target: string
  message: string
  stageSlot: ReactNode
  busy: boolean
  onClose: () => void
}
export function LifecycleUI(props: LifecycleUIProps) {
  return (
    <section className="lifecycle">
      <p className="eyebrow">Databases and logins</p>
      <p>{props.target}</p>
      <p role="alert">{props.message}</p>
      {props.stageSlot}
      <button type="button" disabled={props.busy} onClick={props.onClose}>
        Back to connection
      </button>
    </section>
  )
}
