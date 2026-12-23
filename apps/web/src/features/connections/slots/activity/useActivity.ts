import { useEffect, useRef, useState } from 'react'
import { activity, type Saved } from '../../connections.logic'
export function useActivity(row: Saved) {
  const active = useRef<AbortController | null>(null)
  const [data, setData] = useState<Awaited<ReturnType<typeof activity>>>()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => () => active.current?.abort(), [])
  async function refresh() {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setBusy(true)
    setData(undefined)
    setMessage('')
    try {
      const snapshot = await activity(row, controller.signal)
      if (!controller.signal.aborted) setData(snapshot)
    } catch {
      if (!controller.signal.aborted)
        setMessage(
          'Snapshot unavailable. Check access to server statistics and refresh the connection.',
        )
    } finally {
      if (!controller.signal.aborted) {
        active.current = null
        setBusy(false)
      }
    }
  }
  return { data, busy, message, refresh }
}
