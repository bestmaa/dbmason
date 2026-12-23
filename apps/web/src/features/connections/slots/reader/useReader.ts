import { useEffect, useRef, useState } from 'react'
import { run, failure, navigate, root, level } from './reader.logic'
import type { ReadResult, Mode, Source } from './reader.logic'
export function useReader(source: Source, initial: Mode, identify: (value: string) => void) {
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
    setBranch(root)
    active.current?.abort()
    active.current = null
    setResult(undefined)
    setMessage('')
    setBusy(false)
  }
  function search(text: string) {
    setResult(undefined)
    setMessage('')
    setBranch({ ...root, path: branch.path, search: text })
  }
  function reset(form: HTMLFormElement, field: string) {
    if (mode === 'explore' && (field === 'password' || field === 'search')) return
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
    if (active.current) return
    const fields = new FormData(form, submitter)
    const next =
      mode === 'explore' ? navigate(branch, String(fields.get('step') ?? ''), result) : root
    reset(form, 'mode')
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
      const data = await run(source, fields, mode, controller.signal, next)
      if (!controller.signal.aborted) setResult(data)
    } catch (error) {
      if (!controller.signal.aborted) {
        setBranch(root)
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
export type { ReadResult, Mode, Source } from './reader.logic'
