import { useEffect, useRef, useState } from 'react'
import { run, failure } from './reader.logic'
import type { ReadResult, Mode, Source } from './reader.logic'
export function useReader(source: Source) {
  const [mode, setMode] = useState<Mode>('catalog')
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
    active.current?.abort()
    active.current = null
    setResult(undefined)
    setMessage('')
    setBusy(false)
  }
  function reset(form: HTMLFormElement, field: string) {
    clear()
    if (['user', 'database', 'host', 'mode'].includes(field)) {
      const input = form.querySelector<HTMLInputElement>('input[name=password]')
      if (input) input.value = ''
    }
  }
  async function submit(form: HTMLFormElement) {
    if (active.current) return
    const fields = new FormData(form)
    reset(form, 'user')
    const controller = new AbortController()
    active.current = controller
    setBusy(true)
    try {
      const data = await run(source, fields, mode, controller.signal)
      if (!controller.signal.aborted) setResult(data)
    } catch (error) {
      if (!controller.signal.aborted) setMessage(failure(error))
    } finally {
      fields.delete('password')
      if (!controller.signal.aborted) {
        active.current = null
        setBusy(false)
      }
    }
  }
  return { mode, setMode, result, message, busy, reset, submit, clear }
}
export type { ReadResult, Mode, Source } from './reader.logic'
