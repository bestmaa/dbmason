import { useEffect, useRef, useState } from 'react'
import {
  actionChoices,
  checkAction,
  inspectPrivileges,
  inspectMysql,
  messageFor,
  type Saved,
} from '../../connections.logic'
type Report = Awaited<ReturnType<typeof inspectPrivileges>>
export function usePermissions(row: Saved) {
  return useInspection(row, inspectPrivileges)
}
export function useMysqlPermissions(row: Saved) {
  return useInspection(row, inspectMysql)
}
export function useAction(row: Saved) {
  const [operation, setOperation] = useState('login')
  const mysql = row.engine === 'mysql'
  const state = useInspection(row, checkAction)
  return {
    ...state,
    operation,
    setOperation,
    mysql,
    choices: actionChoices(mysql),
    schema: !mysql && !['login', 'connect', 'createSchema'].includes(operation),
    table: ['select', 'insert', 'update', 'delete', 'insertWithSequence'].includes(operation),
    sequence: ['nextValue', 'insertWithSequence'].includes(operation),
  }
}
function useInspection<T>(
  row: Saved,
  request: (row: Saved, fields: FormData, signal: AbortSignal) => Promise<T>,
) {
  const active = useRef<AbortController | null>(null)
  const [report, setReport] = useState<T>()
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
      const result = await request(row, new FormData(form), controller.signal)
      if (!controller.signal.aborted) setReport(result)
    } catch (error) {
      if (!controller.signal.aborted)
        setError(
          error instanceof Error && error.message === '400'
            ? row.engine === 'mysql'
              ? 'Check the exact user and host, a non-system database and the table for any column.'
              : 'Check the exact names. Use a non-system database and schema and at most 63 bytes per name.'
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
