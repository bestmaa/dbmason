import { useCallback, useEffectEvent, useEffect, useRef, useState } from 'react'
import { verifier } from './record.logic'
import type { Props } from './record.logic'

export type { Props, Snapshot } from './record.logic'
export function useRecord({ record, actor, close, invalidate }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const attach = useCallback((node: HTMLDialogElement | null) => {
    dialog.current = node
  }, [])
  const current = useRef<AbortController | null>(null)
  const verify = useRef<ReturnType<typeof verifier> | null>(null)
  const timer = useRef<number>(0)
  const expiry = useRef<number>(0)
  const [ready, setReady] = useState(false)
  const [json, setJson] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | { name: string; values: Record<string, string> }>(
    '',
  )
  function stop() {
    current.current?.abort()
    current.current = null
    verify.current = null
    window.clearTimeout(timer.current)
    window.clearTimeout(expiry.current)
  }
  function dismiss() {
    stop()
    dialog.current?.close()
    close()
    record.origin.focus()
  }
  function expire(expired = false) {
    stop()
    dialog.current?.close()
    invalidate(expired)
  }
  const onHide = useEffectEvent(() => expire())
  useEffect(() => {
    const node = dialog.current
    node?.showModal()
    node?.querySelector('input')?.focus()
    const hide = () => {
      if (document.hidden) onHide()
    }
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('pagehide', onHide)
    return () => {
      stop()
      node?.close()
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('pagehide', onHide)
    }
  }, [record])
  useEffect(() => {
    if (ready)
      dialog.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.focus()
  }, [ready])
  async function confirm(index?: number) {
    const pending = current.current
    if (!pending || !verify.current) return
    window.clearTimeout(timer.current)
    setBusy(true)
    try {
      const status = await verify.current(index)
      if (pending.signal.aborted) return
      setBusy(false)
      setReady(true)
      if (status) setMessage(status)
      timer.current = window.setTimeout(() => void confirm(), 5000)
    } catch {
      if (!pending.signal.aborted) expire()
    }
  }
  function unlock(form: HTMLFormElement) {
    if (current.current) return
    const input = form.querySelector('input')
    if (!input?.value) return
    const controller = new AbortController()
    current.current = controller
    verify.current = verifier(record, actor, input.value, controller.signal)
    input.value = ''
    expiry.current = window.setTimeout(() => expire(true), 60000)
    void confirm()
  }
  return {
    attach,
    ready,
    busy,
    json,
    setJson,
    unlock,
    dismiss,
    message,
    copy: (i: number) => void confirm(i),
  }
}
