import { useEffect, useRef, useState } from 'react'
import { inspectPrivileges, messageFor, type Saved } from '../../connections.logic'
type Report = Awaited<ReturnType<typeof inspectPrivileges>>
export function usePermissions(row: Saved) {
  const active = useRef<AbortController | null>(null)
  const [report, setReport] = useState<Report>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => () => active.current?.abort(), [])
  function clear() {
    active.current?.abort()
    active.current = null
    setReport(undefined)
    setBusy(false)
    setError('')
  }
  async function inspect(form: HTMLFormElement) {
    if (active.current) return
    clear()
    const controller = new AbortController()
    active.current = controller
    setBusy(true)
    try {
      const result = await inspectPrivileges(row, new FormData(form), controller.signal)
      if (!controller.signal.aborted) setReport(result)
    } catch (error) {
      if (!controller.signal.aborted)
        setError(
          error instanceof Error && error.message === '400'
            ? 'Check the exact names. Use a non-system database and schema and at most 63 bytes per name.'
            : messageFor(error),
        )
    } finally {
      if (!controller.signal.aborted) {
        active.current = null
        setBusy(false)
      }
    }
  }
  return { busy, error, report, clear, inspect }
}
export type { Report }
