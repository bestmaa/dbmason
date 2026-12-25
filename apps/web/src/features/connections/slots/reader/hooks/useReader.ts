import { useEffect, useRef, useState } from 'react'
import { firstPage, advance, restart } from '../reader.logic'
import {
  run,
  readFailure,
  navigate,
  root,
  level,
  identityText,
  targetFields,
  emptyTarget,
} from '../reader.logic'
import type {
  ReadResult,
  Mode,
  Source,
  Criteria,
  ReaderTarget,
  ReaderContext,
} from '../reader.logic'
import { useReaderRecord } from './useReaderRecord'
import { useReaderExport } from './useReaderExport'
import { locationPath } from './useReaderPath'

export function useReader(
  source: Source,
  initial: Mode,
  identify: (value: string) => void,
  context: ReaderContext,
) {
  const [offset, setOffset] = useState('0')
  const [cursor, setCursor] = useState(firstPage)
  const [mode, setMode] = useState<Mode>(initial)
  const [target, setTarget] = useState({ ...emptyTarget, database: context.database })
  const [branch, setBranch] = useState(root)
  function invalidate(expired = false) {
    clear()
    setOutcome({
      message: expired
        ? 'Record check expired. Read the page again.'
        : 'Record unavailable. Access, connection or values may have changed. Read the page again.',
    })
  }
  const [result, setResult] = useState<ReadResult>()
  const { record, setRecord, inspect } = useReaderRecord(source, branch, cursor, result)
  const exports = useReaderExport(source)
  const [outcome, setOutcome] = useState<{ message: string; retry?: boolean; denied?: boolean }>()
  const [busy, setBusy] = useState(false)
  const active = useRef<AbortController | null>(null)
  useEffect(
    () => () => {
      active.current?.abort()
      active.current = null
    },
    [],
  )
  function stop() {
    active.current?.abort()
    active.current = null
    setBusy(false)
  }
  function clear() {
    exports.clear()
    setOffset('0')
    setCursor(firstPage)
    setBranch(root)
    stop()
    setRecord(undefined)
    setResult(undefined)
    setOutcome(undefined)
  }
  function cancel() {
    stop()
    setOutcome({ message: 'Read cancelled.', retry: true })
  }
  function changeLogin(form: HTMLFormElement | null) {
    const login = form?.querySelector<HTMLInputElement>('input[name=user]')
    if (!form || !login) return
    login.value = ''
    reset(form, 'user')
    login.focus()
  }
  function onQueryTarget(next: ReaderTarget, confirmed: boolean) {
    setTarget(next)
    identify(confirmed ? identityText(next) : '')
    context.path([next.database].filter(Boolean))
  }
  function search(text: string) {
    clear()
    setBranch({ ...root, path: branch.path, search: text })
    context.path(branch.path.length ? branch.path : [target.database].filter(Boolean))
  }
  function revise(criteria: Criteria) {
    exports.clear()
    setOffset('0')
    setOutcome(undefined)
    setCursor(restart(cursor, criteria))
    setRecord(undefined)
    setResult(undefined)
  }
  function reset(form: HTMLFormElement, field: string) {
    setRecord(undefined)
    if (field !== 'password') exports.clear()
    if (field === 'criteria' || field === 'pick' || field === 'password' || field === 'search')
      return
    if (field === 'limit' || field === 'offset') {
      stop()
      setResult(undefined)
      const limit = form.querySelector<HTMLInputElement>('[name=limit]')
      setCursor({ ...restart(cursor), limit: Number(limit?.value ?? 50) })
      setOutcome(undefined)
      if (field === 'limit') setOffset('0')
      return
    }
    clear()
    if (['user', 'database', 'host', 'mode'].includes(field)) {
      const input = form.querySelector<HTMLInputElement>('input[name=password]')
      if (input) input.value = ''
      const next = targetFields(new FormData(form))
      setTarget(next)
      identify(identityText(next))
      context.path([next.database].filter(Boolean))
      if (field !== 'mode') {
        for (const node of form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
          '[name=table],[name=sql],[name=schema]',
        ))
          node.value = node.name === 'schema' ? 'public' : ''
      }
    } else if (field === 'schema' || field === 'table') {
      context.path(locationPath(source, mode, new FormData(form), root, firstPage))
    }
  }
  async function submit(form: HTMLFormElement, submitter: HTMLElement | null) {
    if (mode === 'query' || mode === 'report') return
    stop()
    exports.clear()
    const fields = new FormData(form, submitter)
    const step = String(fields.get('step') ?? '')
    const retry = step === 'retry' && outcome?.retry
    const next =
      mode !== 'explore'
        ? root
        : retry || step.startsWith('page-')
          ? branch
          : navigate(branch, step, result)
    const move = retry ? cursor : advance(cursor, result, fields, step)
    const password = form.querySelector<HTMLInputElement>('input[name=password]')
    if (password) password.value = ''
    setOffset(String(move.offset))
    setOutcome(undefined)
    setRecord(undefined)
    setResult(undefined)
    setCursor(move)
    setBranch(next)
    if (next.path.length) {
      const host = String(fields.get('host') ?? '').trim()
      identify(
        String(fields.get('user') ?? '').trim() + (host ? '@' + host : '') + ' / ' + next.path[0],
      )
    }
    const controller = new AbortController()
    active.current = controller
    setBusy(true)
    try {
      const { data, scope } = await run(source, fields, mode, controller.signal, next, move)
      if (!controller.signal.aborted) {
        if ('search' in data) setCursor({ ...move, fields: data.search.fields })
        setResult(data)
        exports.capture(scope, data)
        context.path(locationPath(source, mode, fields, next, move))
        context.activity()
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        const failure = readFailure(error)
        if (!failure.retry) {
          setOffset('0')
          setBranch(root)
          setCursor(firstPage)
          identify('')
          context.path([target.database].filter(Boolean))
        }
        setOutcome(failure)
      }
    } finally {
      fields.delete('password')
      if (!controller.signal.aborted) {
        active.current = null
        setBusy(false)
      }
    }
  }
  return {
    drawer: record && { record, invalidate, close: () => setRecord(undefined) },
    inspect,
    offset,
    setOffset,
    revise,
    cursor,
    branch,
    level: level(branch.path, source.engine === 'mysql'),
    mode,
    setMode,
    target,
    onQueryTarget,
    result,
    exportReview: exports.review,
    outcome,
    changeLogin,
    busy,
    cancel,
    reset,
    submit,
    search,
  }
}
export type { ReadResult, Mode, Source, Criteria, ReaderContext } from '../reader.logic'

export type { Snapshot } from './useReaderRecord'
