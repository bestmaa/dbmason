import type { ReactNode } from 'react'
export interface ChunkUIProps {
  contentSlot: ReactNode
}
export function ChunkUI(props: ChunkUIProps) {
  return (
    <section className="sheet-detail" aria-label="Cell segment">
      {props.contentSlot}
    </section>
  )
}
