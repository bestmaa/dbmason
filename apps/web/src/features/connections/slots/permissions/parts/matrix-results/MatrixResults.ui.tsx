import type { ReactNode } from 'react'

interface MatrixResultsUIProps {
  label: string
  contentSlot: ReactNode
}

export function MatrixResultsUI(props: MatrixResultsUIProps) {
  return (
    <section aria-label={props.label} className="matrix-results">
      {props.contentSlot}
    </section>
  )
}
