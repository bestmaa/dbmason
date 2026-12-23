import type { ReactNode } from 'react'
interface DoctorUIProps {
  copy: { description: string; checking: string }
  formSlot: ReactNode
  resultSlot: ReactNode
  error: string
  message: string
  busy: boolean
}
export function DoctorUI(props: DoctorUIProps) {
  return (
    <section className="doctor-content">
      <p>{props.copy.description}</p>
      {props.formSlot}
      <p role="alert">{props.error}</p>
      <p role="status">{props.busy ? props.copy.checking : props.message}</p>
      {props.resultSlot}
    </section>
  )
}
