import { useEffect, useRef } from 'react'
import { cancelQuery } from '../../../../../../../shared/capabilities/query-stream/queryStream.api'
import type { Source } from '../../../reader.logic'
import { readFailure } from '../../../reader.logic'
import { cleared, loadSuggestions, runQuery } from '../query.logic'
import type { QueryTab, UpdateTab } from '../query.types'

type Task = { controller: AbortController; kind: 'query' | 'completion'; job?: string }

export function useQueryRuns(source: Source, update: UpdateTab, onActivity: () => void) {
  const tasks = useRef(new Map<number, Task>())
  useEffect(
    () => () => {
      for (const task of tasks.current.values()) task.controller.abort()
      tasks.current.clear()
    },
    [],
  )

  function stop(id: number) {
    tasks.current.get(id)?.controller.abort()
    tasks.current.delete(id)
  }
  function begin(id: number, kind: Task['kind']): Task {
    stop(id)
    const task: Task = { controller: new AbortController(), kind }
    tasks.current.set(id, task)
    return task
  }
  function owns(id: number, task: Task) {
    return tasks.current.get(id) === task && !task.controller.signal.aborted
  }
  function finish(id: number, task: Task) {
    if (owns(id, task)) tasks.current.delete(id)
  }

  async function run(tab: QueryTab, password: string) {
    const task = begin(tab.id, 'query')
    const started = performance.now()
    const elapsed = () => Math.round(performance.now() - started)
    update(tab.id, (current) => ({ ...cleared(current), phase: 'running' }))
    try {
      const result = await runQuery(source, tab, password, task.controller.signal, {
        job: (id) => {
          if (owns(tab.id, task)) task.job = id
        },
        progress: (result) => {
          if (owns(tab.id, task)) update(tab.id, (current) => ({ ...current, result }))
        },
      })
      if (owns(tab.id, task)) {
        onActivity()
        update(tab.id, (current) => ({
          ...current,
          phase: 'idle',
          result,
          elapsed: elapsed(),
          message: result.historyWarning ? 'Query completed. History could not be recorded.' : '',
        }))
      }
    } catch (error) {
      if (owns(tab.id, task)) {
        update(tab.id, (current) => ({
          ...cleared(current),
          suggestions: null,
          elapsed: elapsed(),
          message: readFailure(error).message,
        }))
      }
    } finally {
      finish(tab.id, task)
    }
  }

  async function complete(tab: QueryTab, password: string) {
    const task = begin(tab.id, 'completion')
    update(tab.id, (current) => ({ ...current, suggestions: null, message: '', phase: 'loading' }))
    try {
      const suggestions = await loadSuggestions(source, tab, password, task.controller.signal)
      if (owns(tab.id, task)) {
        update(tab.id, (current) => ({ ...current, suggestions, phase: 'idle' }))
      }
    } catch (error) {
      if (owns(tab.id, task))
        update(tab.id, (current) => ({ ...cleared(current), message: readFailure(error).message }))
    } finally {
      finish(tab.id, task)
    }
  }

  async function cancel(tab: QueryTab) {
    const task = tasks.current.get(tab.id)
    if (!task) return
    if (task.kind === 'completion' || !task.job) {
      stop(tab.id)
      update(tab.id, (current) => ({
        ...cleared(current),
        message: task.kind === 'query' ? 'Query interrupted.' : 'Suggestions interrupted.',
      }))
      return
    }
    update(tab.id, (current) => ({ ...current, phase: 'cancelling' }))
    try {
      await cancelQuery(source.engine, task.job, task.controller.signal)
    } catch {
      if (owns(tab.id, task)) {
        update(tab.id, (current) => ({
          ...current,
          phase: 'running',
          message: 'Could not request cancellation. The query is still running.',
        }))
      }
    }
  }
  return { stop, run, complete, cancel }
}
