import { useEffect, useRef, useState } from 'react'
import {
  pages,
  permissions,
  engineLabel,
  type Access,
  check,
  list,
  save,
  remove,
  principals,
  modes,
  proposal,
  messageFor,
  copyFor,
} from './connections.logic'
import type { Saved, Draft } from './connections.logic'
export type View =
  | 'structure'
  | 'relationships'
  | 'permissions'
  | 'activity'
  | 'read'
  | 'manage'
  | 'empty'
  | 'detail'
  | 'edit'
  | 'review'
  | 'remove'
  | 'copy'
export function useConnections(props: Access) {
  const [rows, setRows] = useState<Saved[]>([])
  const [truncated, setTruncated] = useState(false)
  const [row, setRow] = useState<Saved>()
  const [view, setView] = useState<View>('empty')
  const [draft, setDraft] = useState<Draft>()
  const [names, setNames] = useState<string[]>([])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(true)
  const [reader, setReader] = useState('')
  const generation = useRef(0)
  const replacement = useRef<string | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    list(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return
        setRows(result.connections)
        setTruncated(result.truncated)
      })
      .catch((error) => {
        if (!controller.signal.aborted) setMessage(messageFor(error))
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false)
      })
    return () => {
      controller.abort()
      replacement.current = null
    }
  }, [])
  function show(next: Saved | undefined, mode: View = next ? 'detail' : 'empty') {
    replacement.current = null
    generation.current++
    setReader('')
    setRow(next)
    setDraft(undefined)
    setView(mode)
    setMessage('')
    setNames([])
  }
  async function run(work: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      await work()
    } catch (error) {
      if (view === 'review') show(row, row ? 'detail' : 'empty')
      if (error instanceof Error && (error.message === '401' || error.message === '409')) {
        show(undefined)
        setRows([])
      }
      setMessage(messageFor(error))
    } finally {
      setBusy(false)
    }
  }
  function refresh() {
    show(undefined)
    void run(async () => {
      const data = await list()
      setRows(data.connections)
      setTruncated(data.truncated)
    })
  }
  function preview(form: HTMLFormElement) {
    setMessage('')
    const fields = new FormData(form)
    const input = form.querySelector<HTMLInputElement>('input[name="replacement"]')
    if (input) input.value = ''
    try {
      const result = proposal(fields, row)
      replacement.current = result.replacement
      setDraft(result.draft)
      setView('review')
    } catch (error) {
      setMessage(messageFor(error))
    }
  }
  function commit() {
    if (!draft) return
    const password = replacement.current
    replacement.current = null
    void run(async () => {
      const saved = await save(row, draft, password)
      setRows((current) => [saved, ...current.filter((item) => item.id !== saved.id)])
      show(saved)
      setMessage('Verified and saved. The remote login is unchanged.')
    })
  }
  function forget() {
    if (row)
      void run(async () => {
        await remove(row)
        setRows((current) => current.filter((item) => item.id !== row.id))
        show(undefined)
        setMessage('Removed locally. The remote server is unchanged.')
      })
  }
  function verify() {
    if (row)
      void run(async () => {
        await check(row)
        setMessage('Login verified.')
      })
  }
  function templates() {
    if (row)
      void run(async () => {
        const items = await principals(row)
        if (items.length) {
          setNames(items)
          setView('copy')
        } else setMessage('No eligible login accounts found.')
      })
  }
  async function copy(form: HTMLFormElement, template: boolean) {
    if (!row) return
    const version = generation.current
    const fields = new FormData(form)
    clearPassword(form)
    try {
      await copyFor(row, names, fields, template)
      if (version !== generation.current) return
      setMessage(template ? 'Template copied.' : 'URL copied. The password field has been cleared.')
    } catch {
      if (version === generation.current)
        setMessage('Check the login, database and clipboard permission.')
    }
  }
  function clearPassword(form: HTMLFormElement) {
    const input = form.querySelector<HTMLInputElement>('input[name="password"]')
    if (input) input.value = ''
    setMessage('')
  }
  function select(id: string, mode?: View) {
    const next = rows.find((item) => item.id === id)
    if (busy || !next) return
    if (row?.id === id && row.revision === next.revision && (!mode || mode === view)) return
    show(next, mode)
  }
  const access = row ? permissions(row, props) : { manage: props.manage, read: props.canCreate }
  const current = row
    ? (pages(row, props).find(([item]) => item === view)?.[0] ?? 'detail')
    : undefined
  const action =
    view === 'edit'
      ? row
        ? 'Edit connection'
        : 'Add connection'
      : view === 'review'
        ? 'Review changes'
        : view === 'copy'
          ? 'Connection URLs'
          : view === 'remove'
            ? 'Remove locally'
            : (row?.name ?? 'Connections')
  return {
    action,
    current,
    access,
    engineLabel,
    reader,
    setReader,
    select,
    rows,
    truncated,
    row,
    view,
    draft,
    names,
    message,
    busy,
    setBusy,
    modes,
    show,
    preview,
    commit,
    refresh,
    forget,
    verify,
    templates,
    copy,
    clearPassword,
    replacing: replacement.current !== null,
  }
}
