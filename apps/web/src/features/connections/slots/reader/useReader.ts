import { useEffect, useRef, useState } from 'react'
import { firstPage, advance, restart } from './reader.logic'
import { run, failure, navigate, root, level } from './reader.logic'
import type { ReadResult, Mode, Source, Criteria } from './reader.logic'
export function useReader(source: Source, initial: Mode, identify: (value: string) => void) {
  const [offset, setOffset] = useState('0')
  const [cursor, setCursor] = useState(firstPage)
  const [mode, setMode] = useState<Mode>(initial)
  const [branch, setBranch] = useState(root)
  const [result, setResult] = useState<ReadResult>()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const active = useRef<AbortController | null>(null)
  useEffect(
    () => () => {
      active.current?.abort()
    },
    [],
  )
  function clear() {
    setOffset('0')
    setCursor(firstPage)
    setBranch(root)
    active.current?.abort()
    active.current = null
    setResult(undefined)
    setMessage('')
    setBusy(false)
  }
  function search(text: string) {
    clear()
    setResult(undefined)
    setMessage('')
    setBranch({ ...root, path: branch.path, search: text })
  }
  function revise(criteria: Criteria) {
    setOffset('0')
    setMessage('')
    setCursor(restart(cursor, criteria))
    setResult(undefined)
  }
  function reset(form: HTMLFormElement, field: string) {
    if (field === 'criteria' || field === 'pick' || field === 'password' || field === 'search')
      return
    if (field === 'limit' || field === 'offset') {
      active.current?.abort()
      active.current = null
      setBusy(false)
      setResult(undefined)
      const limit = form.querySelector<HTMLInputElement>('[name=limit]')
      setCursor({ ...restart(cursor), limit: Number(limit?.value ?? 50) })
      setMessage('')
      if (field === 'limit') setOffset('0')
      return
    }
    clear()
    if (['user', 'database', 'host', 'mode'].includes(field)) {
      const input = form.querySelector<HTMLInputElement>('input[name=password]')
      if (input) input.value = ''
      const values = new FormData(form)
      const user = String(values.get('user') ?? '').trim()
      const host = String(values.get('host') ?? '').trim()
      const database = String(values.get('database') ?? '')
      identify(user ? user + (host ? '@' + host : '') + (database ? ' / ' + database : '') : '')
      if (field !== 'mode') {
        for (const node of form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
          '[name=table],[name=sql],[name=schema]',
        ))
          node.value = node.name === 'schema' ? 'public' : ''
      }
    }
  }
  async function submit(form: HTMLFormElement, submitter: HTMLElement | null) {
    active.current?.abort()
    const fields = new FormData(form, submitter)
    const step = String(fields.get('step') ?? '')
    const next =
      mode !== 'explore' ? root : step.startsWith('page-') ? branch : navigate(branch, step, result)
    const move = advance(cursor, result, fields, step)
    const password = form.querySelector<HTMLInputElement>('input[name=password]')
    if (password) password.value = ''
    setOffset(String(move.offset))
    setMessage('')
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
      const data = await run(source, fields, mode, controller.signal, next, move)
      if (!controller.signal.aborted) {
        if ('search' in data) setCursor({ ...move, fields: data.search.fields })
        setResult(data)
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setOffset('0')
        setBranch(root)
        setCursor(firstPage)
        identify('')
        setMessage(failure(error))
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
    offset,
    setOffset,
    revise,
    cursor,
    branch,
    level: level(branch.path, source.engine === 'mysql'),
    mode,
    setMode,
    result,
    message,
    busy,
    reset,
    submit,
    search,
    clear: () => {
      clear()
      identify('')
    },
  }
}
export type { ReadResult, Mode, Source, Criteria } from './reader.logic'
