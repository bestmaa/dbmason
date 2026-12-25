import { useEffect, useRef, useState } from 'react'
import type { Locale } from '../../../../shared/capabilities/locale/locale.types'
import type { Saved } from '../../connections.api'
import { change, changesCopy, InputError, jsonRows, name, readImport, SizeError } from './changes.logic'
import type { Issue, Operation, Outcome, Progress, Result, Selection } from './changes.types'

type Review = { selection: Selection; result: Result }
type Notice = { issue: Issue; requestId?: string }
type Feedback = { review?: Review; progress?: Progress; notice?: Notice }

export function report(selected: Selection, outcomes?: Outcome[], status: Progress['status'] = 'failed'): Progress {
  const { database, user, schema, table, duplicates, operation } = selected
  return {
    status,
    outcomes: outcomes ?? selected.rows.map(() => 'notApplied'),
    target: operation === 'import' ? { database, user, schema, table, duplicates } : null,
  }
}

function field(form: FormData, key: string) {
  const raw = form.get(key)
  if (typeof raw !== 'string') throw new InputError()
  return raw
}

async function selection(form: FormData, operation: Operation): Promise<Selection> {
  const target = {
    database: name(field(form, 'database')),
    user: name(field(form, 'user')),
    schema: name(field(form, 'schema')),
    table: name(field(form, 'table')),
    operation,
  }
  if (operation === 'import') {
    const file = form.get('file')
    if (!(file instanceof File) || !file.size) throw new InputError()
    const duplicates = field(form, 'duplicates')
    if (duplicates !== 'reject' && duplicates !== 'skipExact') throw new InputError()
    return { ...target, rows: await readImport(file), duplicates }
  }
  return { ...target, rows: jsonRows(field(form, 'records'), false), duplicates: 'reject' }
}

export function failure(error: unknown, applying: boolean): Notice {
  if (error instanceof SizeError) return { issue: 'size' }
  if (error instanceof InputError) return { issue: 'input' }
  const message = error instanceof Error ? error.message : ''
  if (message === '409') return { issue: 'stale' }
  if (message === '401' || message === '403') return { issue: 'denied' }
  if (message === '400' || message === '422') return { issue: 'input' }
  if (message === '413') return { issue: 'size' }
  if (message === '429') return { issue: 'busy' }
  const requestId = /^audit\/([a-f0-9]{32})$/u.exec(message)?.[1]
  if (applying) return requestId ? { issue: 'uncertain', requestId } : { issue: 'uncertain' }
  return { issue: 'previewFailed' }
}

export function useChanges(row: Saved, locale: Locale) {
  const [open, setOpen] = useState(false)
  const [operation, setOperation] = useState<Operation>('insert')
  const [epoch, setEpoch] = useState(0)
  const [pending, setPending] = useState<'preview' | 'apply' | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const review = feedback?.review ?? null
  const progress = feedback?.progress ?? null
  const notice = feedback?.notice ?? null
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [])
  useEffect(() => {
    if (!review || pending) return
    const timer = setTimeout(() => {
      if (active.current) return
      setEpoch((value) => value + 1)
      setFeedback({ notice: { issue: 'stale' } })
    }, 120_000)
    return () => clearTimeout(timer)
  }, [review, pending])

  function reset() {
    setOperation('insert')
    setEpoch((value) => value + 1)
    setFeedback((value) => value?.notice?.issue === 'uncertain' ? value : null)
  }

  function cancel() {
    if (pending === 'apply') return
    active.current?.abort()
    active.current = null
    setPending(null)
    reset()
  }

  function toggle(expanded: boolean) {
    if (!expanded) cancel()
    setOpen(expanded)
  }

  function reselect() {
    if (active.current || review?.selection.operation !== 'import' || review.result.status !== 'blocked') return
    setEpoch((value) => value + 1)
    setFeedback({ progress: report(review.selection, review.result.results, 'blocked') })
  }

  async function submit(formElement: HTMLFormElement) {
    if (active.current || notice?.issue === 'uncertain') return
    const proof = review?.result.proof
    if (review && (review.result.status !== 'preview' || !proof)) return
    const form = new FormData(formElement)
    const input = formElement.elements.namedItem('password')
    if (input instanceof HTMLInputElement) input.value = ''
    const controller = new AbortController()
    active.current = controller
    if (!review) setFeedback(null)
    setPending(proof ? 'apply' : 'preview')
    let selected = review?.selection
    try {
      const password = field(form, 'password')
      form.delete('password')
      if (!password) throw new InputError()
      selected ??= await selection(form, operation)
      if (controller.signal.aborted) return
      const result = await change(row, selected, password, controller.signal, proof)
      if (controller.signal.aborted) return
      if (result.status === 'verified') {
        setEpoch((value) => value + 1)
        setOperation(selected.operation === 'import' ? 'import' : 'insert')
        setFeedback({ progress: report(selected, result.results, 'verified') })
      } else {
        setFeedback({ review: { selection: selected, result } })
      }
    } catch (error) {
      if (controller.signal.aborted) return
      const notice = failure(error, !!proof)
      if (proof || operation === 'import') setEpoch((value) => value + 1)
      if (selected?.operation === 'import' && notice.issue !== 'uncertain') {
        setFeedback({ notice, progress: report(selected) })
      } else {
        setFeedback({ notice })
      }
    } finally {
      if (active.current === controller) {
        active.current = null
        setPending(null)
      }
    }
  }

  return { open, operation, epoch, pending, review, progress, notice, copy: changesCopy(locale), setOperation, toggle, cancel, submit, reselect }
}
