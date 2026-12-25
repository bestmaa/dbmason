import type { ReactNode } from 'react'

interface ChangesUIProps {
  intro: string
  bodySlot: ReactNode
}

export function ChangesUI(props: ChangesUIProps) {
  return (
    <section className="record-changes-body">
      <p>{props.intro}</p>
      {props.bodySlot}
    </section>
  )
}
