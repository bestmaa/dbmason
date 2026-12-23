import type { ReactNode } from 'react'
export interface ChunkUIProps {
  segmentLabel: string
  contentSlot: ReactNode
}
export function ChunkUI(props: ChunkUIProps) {
  return (
    <section className="sheet-detail" aria-label={props.segmentLabel}>
      {props.contentSlot}
    </section>
  )
}
