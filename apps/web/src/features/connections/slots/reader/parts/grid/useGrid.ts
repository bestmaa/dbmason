import { useRef, useState } from 'react'
import type { PointerEvent, KeyboardEvent } from 'react'
import type { Cursor, PageData } from '../../reader.logic'

export function emptyPage(data: PageData, cursor: Cursor) {
  if (data.page.more) return 'No rows fit in the response. Select fewer columns.'
  if (cursor.offset) return 'No visible rows on this page. Try the previous page.'
  return cursor.criteria.filters.length
    ? 'No visible rows match these filters.'
    : 'No rows are visible to this login.'
}

export function useGrid(data: PageData) {
  const [top, setTop] = useState(0)
  const [selected, setSelected] = useState(data.columns)
  const [inspect, setInspect] = useState<{ row: number; col: number }>()
  const [widths, setWidths] = useState(() =>
    data.columns.map((name, i) =>
      name === data.page.key
        ? 112
        : Math.min(
            264,
            Math.max(
              136,
              name.length * 9 + 42,
              ...data.rows.slice(0, 15).map((row) => (row[i]?.length ?? 0) * 8 + 28),
            ),
          ),
    ),
  )
  const drag = useRef<{ start: number; width: number } | undefined>(undefined)
  function resize(index: number, width: number) {
    setWidths((previous) =>
      previous.map((value, i) => (i === index ? Math.min(720, Math.max(88, width)) : value)),
    )
  }
  function grip(index: number) {
    const width = widths[index] ?? 180
    return {
      onPointerDown(event: PointerEvent<HTMLElement>) {
        event.preventDefault()
        event.currentTarget.setPointerCapture(event.pointerId)
        drag.current = { start: event.clientX, width }
      },
      onPointerMove(event: PointerEvent<HTMLElement>) {
        if (drag.current && event.currentTarget.hasPointerCapture(event.pointerId))
          resize(index, drag.current.width + event.clientX - drag.current.start)
      },
      onLostPointerCapture() {
        drag.current = undefined
      },
      onKeyDown(event: KeyboardEvent<HTMLElement>) {
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault()
          resize(index, width + (event.key === 'ArrowRight' ? 24 : -24))
        }
      },
    }
  }
  const first = Math.max(0, Math.floor(top / 36) - 6)
  const end = Math.min(data.rows.length, first + 23)
  return {
    first,
    end,
    setTop,
    widths,
    grip,
    selected,
    inspect,
    setInspect,
    toggle: (name: string) =>
      setSelected((previous) =>
        previous.includes(name) ? previous.filter((n) => n !== name) : [...previous, name],
      ),
    clear: () => setSelected([]),
    clipped: new Set(data.page.clipped),
  }
}
