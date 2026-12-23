import type { Cursor, PageData } from '../../reader.logic'
import { ChunkUI } from './Chunk.ui'
type Props = { data: PageData; cursor: Cursor }
export function ChunkConnector({ data, cursor }: Props) {
  const cell = cursor.cell
  if (!cell) return null
  const text = data.rows[0]?.[0]
  if (text === undefined) return <p role="alert">Cell unavailable</p>
  const partial = data.page.clipped.length > 0
  return (
    <ChunkUI
      contentSlot={
        <>
          <strong>
            <bdi>{cell.column}</bdi> · Segment {cell.start / 32768 + 1} of up to 4
          </strong>
          <p role="status">
            {cell.start ? 'Continuation · ' : ''}
            {partial ? 'Truncated · More text remains' : 'End of value'} · Up to 32,768 characters
            per read
          </p>
          <pre>{text === null ? <em>NULL</em> : text}</pre>
          {partial && cell.start === 98304 && (
            <p>Display limit reached. The value is incomplete.</p>
          )}
          <div className="sheet-actions">
            <button name="step" value="page-return">
              Back to page
            </button>
            <button name="step" value="page-earlier" disabled={!cell.start}>
              Previous segment
            </button>
            <button name="step" value="page-later" disabled={!partial || cell.start >= 98304}>
              Next segment
            </button>
          </div>
        </>
      }
    />
  )
}
