import type { ReactNode } from 'react'
export interface LifecycleUIProps {
  copy: { heading: string; back: string }
  target: string
  message: string
  stageSlot: ReactNode
  busy: boolean
  onClose: () => void
}
export function LifecycleUI(props: LifecycleUIProps) {
  return (
    <section className="lifecycle">
      <p className="eyebrow">{props.copy.heading}</p>
      <p>{props.target}</p>
      <p role="alert">{props.message}</p>
      {props.stageSlot}
      <button type="button" disabled={props.busy} onClick={props.onClose}>
        {props.copy.back}
      </button>
    </section>
  )
}
