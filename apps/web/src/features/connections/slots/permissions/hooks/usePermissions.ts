import { preview, recheck, type GrantPlan } from '../permissions.logic'
import { useEffect, useRef, useState } from 'react'
import {
  actionChoices,
  compare,
  type Selection,
  checkAction,
  inspectPrivileges,
  inspectMysql,
  messageFor,
  type Saved,
} from '../../../connections.logic'
type Report = Awaited<ReturnType<typeof inspectPrivileges>>
export function usePermissions(row: Saved) {
  return useInspection(row, inspectPrivileges)
}
export function useMysqlPermissions(row: Saved) {
  return useInspection(row, inspectMysql)
}
export function useAction(row: Saved) {
  const [prefill, setPrefill] = useState<Selection>()
  const [version, bump] = useState(0)
  const [operation, setOperation] = useState('login')
  const mysql = row.engine === 'mysql'
  const state = useInspection(row, checkAction)
  return {
    ...state,
    prefill,
    version,
    open(selection: Selection) {
      state.clear()
      setPrefill(selection)
      setOperation(selection.operation)
      bump((n) => n + 1)
    },
    operation,
    setOperation,
    mysql,
    choices: actionChoices(mysql),
    schema: !mysql && !['login', 'connect', 'createSchema'].includes(operation),
    table: ['select', 'insert', 'update', 'delete', 'insertWithSequence'].includes(operation),
    sequence: ['nextValue', 'insertWithSequence'].includes(operation),
  }
}
export function useMatrix(row: Saved) {
  const inspection = useInspection(row, compare)
  const [count, setCount] = useState(2)
  const [page, setPage] = useState(0)
  const [selected, select] = useState<[number, number]>()
  const [stale, setStale] = useState(false)
  const report = inspection.report
  useEffect(() => {
    if (!report) return
    const timer = setTimeout(() => setStale(true), 60000)
    return () => clearTimeout(timer)
  }, [report])
  function clear() {
    inspection.clear()
    setPage(0)
    setStale(false)
    select(undefined)
  }
  function resize(delta: number) {
    clear()
    setCount((n) => Math.min(8, Math.max(1, n + delta)))
  }
  return {
    ...inspection,
    count,
    page,
    selected,
    select,
    stale,
    clear,
    resize,
    mysql: row.engine === 'mysql',
    database: row.target?.database ?? '',
    changePage(next: number) {
      select(undefined)
      setPage(next)
    },
    inspect(form: HTMLFormElement) {
      if (inspection.busy) return
      clear()
      void inspection.inspect(form)
    },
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

export function useGrantPlan(row: Saved) {
  const active = useRef<AbortController | null>(null)
  const [plan, setPlan] = useState<GrantPlan>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => () => active.current?.abort(), [])
  useEffect(() => {
    if (!plan?.proof) return
    const timer = setTimeout(() => {
      setPlan(undefined)
      setError('Preview expired. Request a new preview.')
    }, 120000)
    return () => clearTimeout(timer)
  }, [plan])
  function clear() {
    active.current?.abort()
    active.current = null
    setBusy(false)
    setError('')
    setPlan(undefined)
  }
  async function run(form?: HTMLFormElement) {
    if (active.current || (!form && !plan?.proof)) return
    clear()
    const controller = new AbortController()
    active.current = controller
    setBusy(true)
    try {
      const result = form
        ? await preview(row, form, controller.signal)
        : plan && (await recheck(row, plan, controller.signal))
      if (!controller.signal.aborted) setPlan(result)
    } catch (reason) {
      if (controller.signal.aborted) return
      const code = reason instanceof Error ? reason.message : ''
      setError(
        code === '409'
          ? 'The preview expired or its target changed. Start again.'
          : code === '403'
            ? 'Review blocked. Check your role, the target account, table and grant authority.'
            : code === '400'
              ? 'Check the names and select a supported table privilege.'
              : messageFor(reason),
      )
    } finally {
      if (!controller.signal.aborted) {
        active.current = null
        setBusy(false)
      }
    }
  }
  return {
    plan,
    error,
    busy,
    clear,
    database: row.target?.database ?? '',
    mysql: row.engine === 'mysql',
    submit: (form: HTMLFormElement) => void run(form),
    validate: () => void run(),
  }
}

export { usePermissionsScoped as useScoped } from './usePermissionsScoped'
export { usePermissionsSchemas as useSchemas } from './usePermissionsSchemas'
