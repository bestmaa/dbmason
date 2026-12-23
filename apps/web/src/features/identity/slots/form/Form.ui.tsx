import type { ReactNode } from 'react'

export interface FormUIProps {
  formSlot: ReactNode
}

export function FormUI(props: FormUIProps) {
  return <div className="identity-form-slot">{props.formSlot}</div>
}
