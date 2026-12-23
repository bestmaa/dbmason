import type { ReactNode } from 'react'
interface DoctorUIProps {
  formSlot: ReactNode
  resultSlot: ReactNode
  error: string
  message: string
  busy: boolean
}
export function DoctorUI(props: DoctorUIProps) {
  return (
    <section className="doctor-content">
      <p>
        Check a login against the saved server. These checks read permissions without changing data
        or granting access.
      </p>
      {props.formSlot}
      <p role="alert">{props.error}</p>
      <p role="status">{props.busy ? 'Checking the connection…' : props.message}</p>
      {props.resultSlot}
    </section>
  )
}
