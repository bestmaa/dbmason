import { useEffect, useRef, useState } from 'react'
import { cancelQuery } from '../../../../../../../shared/capabilities/query-stream/queryStream.api'
import type {
  Column,
  ReportDraft,
  SourceDraft,
} from '../../../../../../../shared/capabilities/report-editor/reportEditor.types'
import { readFailure } from '../../../reader.logic'
import type { ReaderTarget, Source, ReadResult } from '../../../reader.logic'
import { loadFields, previewReport } from '../report.logic'

type Phase = 'idle' | 'loading' | 'preview' | 'cancelling'
type Result = Pick<ReadResult, 'columns' | 'rows' | 'truncated'>
type State = {
  phase: Phase
  loading: number | null
  result: Result | null
  elapsed: number | null
  message: string
}
type Task = { controller: AbortController; kind: 'loading' | 'preview'; job?: string }
const empty: State = { phase: 'idle', loading: null, result: null, elapsed: null, message: '' }

export function useReportWork(source: Source, onActivity: () => void) {
  const [state, setState] = useState<State>(empty)
  const active = useRef<Task | null>(null)
  useEffect(
    () => () => {
      active.current?.controller.abort()
    },
    [],
  )
  function stop(message = '') {
    active.current?.controller.abort()
    active.current = null
    setState({ ...empty, message })
  }
  function start(kind: Task['kind'], loading: number | null = null) {
    active.current?.controller.abort()
    const task: Task = { controller: new AbortController(), kind }
    active.current = task
    setState({ ...empty, phase: kind, loading })
    return task
  }
  function owns(task: Task) {
    return active.current === task && !task.controller.signal.aborted
  }
  function finish(task: Task, next: State) {
    if (!owns(task)) return
    active.current = null
    setState(next)
  }
  async function load(
    target: ReaderTarget,
    relation: SourceDraft,
    sourceIndex: number,
    password: string,
    onLoaded: (columns: Column[], clipped: boolean) => void,
  ) {
    const task = start('loading', sourceIndex)
    try {
      const { columns, clipped } = await loadFields(
        source,
        target,
        relation,
        password,
        task.controller.signal,
      )
      if (owns(task)) onLoaded(columns, clipped)
      finish(task, {
        ...empty,
        message: clipped
          ? 'Authorized field list clipped.'
          : columns.length
            ? 'Authorized fields loaded.'
            : 'No authorized fields found.',
      })
    } catch (error) {
      finish(task, { ...empty, message: readFailure(error).message })
    }
  }
  async function preview(target: ReaderTarget, draft: ReportDraft, password: string) {
    const task = start('preview')
    const started = performance.now()
    try {
      const result = await previewReport(source, target, draft, password, task.controller.signal, {
        job: (id) => {
          if (owns(task)) task.job = id
        },
        progress: () => {},
      })
      if (owns(task)) onActivity()
      finish(task, { ...empty, result, elapsed: Math.round(performance.now() - started) })
    } catch (error) {
      const message =
        error instanceof Error && error.message === 'cancelled'
          ? 'Report cancelled.'
          : readFailure(error).message
      finish(task, { ...empty, message })
    }
  }
  async function cancel() {
    const task = active.current
    if (!task) return
    if (!task.job) {
      stop(task.kind === 'preview' ? 'Report interrupted.' : 'Field load interrupted.')
      return
    }
    setState({ ...empty, phase: 'cancelling' })
    try {
      await cancelQuery(source.engine, task.job, task.controller.signal)
    } catch {
      if (owns(task))
        setState({
          ...empty,
          phase: 'preview',
          message: 'Could not request cancellation. The report is still running.',
        })
    }
  }
  return { ...state, stop, load, preview, cancel }
}
