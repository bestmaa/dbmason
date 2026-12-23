import type { ReactNode } from 'react'
export interface ReaderUIProps {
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
      <p className="eyebrow">{props.engine} · Read only</p>
      <p>{props.hint}</p>
      <p>Use a restricted login. Page reads clear the password. Record checks ask separately.</p>
      {props.formSlot}
      <p role="alert">{props.message}</p>
      {props.resultSlot}
      <button type="button" onClick={props.onBack}>
        Back to connection
      </button>
    </section>
  )
}
