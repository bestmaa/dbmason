import type { ReactNode } from 'react'
export interface ReaderUIProps {
  readOnlyLabel: string
  safetyHint: string
  backLabel: string
  engine: string
  hint: string
  formSlot: ReactNode
  resultSlot: ReactNode
  message: string
  onBack: () => void
}
export function ReaderUI(props: ReaderUIProps) {
  return (
    <section className="reader">
      <p className="eyebrow">
        {props.engine} {props.readOnlyLabel}
      </p>
      <p>{props.hint}</p>
      <p>{props.safetyHint}</p>
      {props.formSlot}
      <p role="alert">{props.message}</p>
      {props.resultSlot}
      <button type="button" onClick={props.onBack}>
        {props.backLabel}
      </button>
    </section>
  )
}
