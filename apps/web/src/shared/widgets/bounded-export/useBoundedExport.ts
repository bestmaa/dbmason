import { useEffect, useRef, useState } from 'react'
import { downloadExport, fetchExport } from '../../capabilities/bounded-export/boundedExport.api'
import type { ExportFormat } from '../../capabilities/bounded-export/boundedExport.api'
import { cancelQuery } from '../../capabilities/query-stream/queryStream.api'
import type { ExportReview } from './boundedExport.types'

type Phase = 'idle' | 'running' | 'cancelling'
type Task = { controller: AbortController; job?: string; cancelled?: boolean }
function failure(error: unknown) {
  const code = error instanceof Error ? error.message : ''
  const messages: Record<string, string> = {
    '400': 'Check the export selection and limits.',
    '401': 'Session expired. Sign in again.',
    '403': 'Export access denied. Check the login, grants and application role.',
    '409': 'Connection or access changed. Review the source again.',
    '429': 'The export queue is busy. Try again.',
    '504': 'Export timed out. Narrow the selection.',
    cancelled: 'Export cancelled.',
    'incomplete-export': 'Export ended before completion. No file was created.',
    'invalid-export': 'Export data could not be verified. No file was created.',
  }
  return messages[code] ?? 'Could not complete the export. No file was created.'
}
export function useBoundedExport(review: ExportReview, onActivity: () => void) {
  const [visible, setVisible] = useState(false)
  const [format, setFormat] = useState<ExportFormat>('csv')
  const [rows, setRows] = useState(String(review.defaultRows))
  const [bytes, setBytes] = useState('1048576')
  const [phase, setPhase] = useState<Phase>('idle')
  const [message, setMessage] = useState('')
  const [downloaded, setDownloaded] = useState<{
    rows: number
    bytes: number
    truncated: boolean
  } | null>(null)
  const [failed, setFailed] = useState(false)
  const active = useRef<Task | null>(null)
  useEffect(
    () => () => {
      active.current?.controller.abort()
    },
    [],
  )
  const valid =
    Number.isInteger(Number(rows)) &&
    Number(rows) >= 1 &&
    Number(rows) <= review.maxRows &&
    Number.isInteger(Number(bytes)) &&
    Number(bytes) >= 1024 &&
    Number(bytes) <= 1048576
  function stop(message = '') {
    active.current?.controller.abort()
    active.current = null
    setPhase('idle')
    setDownloaded(null)
    setMessage(message)
    setFailed(Boolean(message))
  }
  function close() {
    stop()
    setVisible(false)
  }
  function owns(task: Task) {
    return active.current === task && !task.controller.signal.aborted
  }
  async function start(form: HTMLFormElement) {
    if (!valid || phase !== 'idle') return
    const input = form.querySelector<HTMLInputElement>('input[name=exportPassword]')
    const password = input?.value ?? ''
    if (input) input.value = ''
    if (!password) return
    const task: Task = { controller: new AbortController() }
    active.current = task
    setPhase('running')
    setMessage('')
    setDownloaded(null)
    setFailed(false)
    try {
      const rowLimit = Number(rows)
      const byteLimit = Number(bytes)
      const body = review.body(format, rowLimit, byteLimit, password)
      const result = await fetchExport(
        review.engine,
        body,
        rowLimit,
        byteLimit,
        task.controller.signal,
        (id) => {
          if (owns(task)) task.job = id
        },
      )
      if (!owns(task)) return
      if (task.cancelled) {
        setFailed(true)
        setMessage('Export cancelled. No file was created.')
        return
      }
      downloadExport(result, format, review.kind)
      onActivity()
      setDownloaded({ rows: result.rows, bytes: result.bytes, truncated: result.truncated })
    } catch (error) {
      if (owns(task)) {
        setFailed(true)
        setMessage(failure(error))
      }
    } finally {
      if (owns(task)) {
        active.current = null
        setPhase('idle')
      }
    }
  }
  async function cancel() {
    const task = active.current
    if (!task) return
    task.cancelled = true
    if (!task.job) {
      stop('Export interrupted. No file was created.')
      return
    }
    setPhase('cancelling')
    try {
      await cancelQuery(review.engine, task.job, task.controller.signal)
    } catch {
      if (owns(task)) {
        setPhase('running')
        setFailed(true)
        setMessage('Could not request cancellation. The export is still running.')
      }
    }
  }
  return {
    visible,
    show: () => setVisible(true),
    close,
    format,
    setFormat,
    rows,
    setRows,
    bytes,
    setBytes,
    phase,
    valid,
    message,
    downloaded,
    failed,
    start,
    cancel: () => void cancel(),
  }
}
