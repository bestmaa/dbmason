import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { queryLibrary } from '../../capabilities/query-library/queryLibrary.api'
import type {
  HistorySettings,
  LibraryKind,
  LibraryListing,
  LibraryMetadata,
} from '../../capabilities/query-library/queryLibrary.api'
import { describeTarget, dateText, libraryFailure, retentionDefault } from './queryLibrary.logic'
import type { LibraryContext } from './queryLibrary.types'

export function useQueryLibrary(context: LibraryContext) {
  const [visible, setVisible] = useState(false)
  const [kind, setKind] = useState<LibraryKind>('saved')
  const [offset, setOffset] = useState(0)
  const [listing, setListing] = useState<LibraryListing | null>(null)
  const [settings, setSettings] = useState<HistorySettings | null>(null)
  const [history, setHistory] = useState({ enabled: false, retentionDays: 7 })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const pending = useRef<AbortController | null>(null)
  const latest = useRef(context)
  useLayoutEffect(() => {
    latest.current = context
  }, [context])
  useEffect(
    () => () => {
      pending.current?.abort()
    },
    [],
  )

  async function work(run: (signal: AbortSignal) => Promise<void>) {
    if (pending.current) return
    const controller = new AbortController()
    pending.current = controller
    setBusy(true)
    setMessage('')
    try {
      await run(controller.signal)
    } catch (error) {
      if (!controller.signal.aborted) setMessage(libraryFailure(error))
    } finally {
      if (pending.current === controller) {
        pending.current = null
        setBusy(false)
      }
    }
  }
  async function list(next: LibraryKind, start: number, signal: AbortSignal) {
    setKind(next)
    setOffset(start)
    setListing(null)
    const data = await queryLibrary.list(next, start, signal)
    if (!signal.aborted) setListing(data)
  }
  function refresh(next = kind, start = offset) {
    void work((signal) => list(next, start, signal))
  }
  function show() {
    setVisible(true)
    void work(async (signal) => {
      const values = await queryLibrary.settings(signal)
      if (signal.aborted) return
      setSettings(values)
      setHistory(values)
      await list('saved', 0, signal)
    })
  }
  function close() {
    pending.current?.abort()
    pending.current = null
    setVisible(false)
    setBusy(false)
    setListing(null)
    setSettings(null)
    setMessage('')
  }
  function open(entry: LibraryMetadata) {
    if (!context.canOpen) return
    void work(async (signal) => {
      const { item } = await queryLibrary.open(kind, entry.id, signal)
      if (signal.aborted) return
      if (!latest.current.onOpen(kind, item)) {
        setMessage('Close a query tab before opening this draft.')
        return
      }
      setMessage('Draft opened. Select its target before running.')
    })
  }
  function save(form: HTMLFormElement, submitter: HTMLElement | null) {
    const draft = context.draft
    if (!draft.confirmed || !draft.sql.trim()) return
    const fields = new FormData(form, submitter)
    const name = String(fields.get('name') ?? '').trim()
    const days = String(fields.get('retentionDays') ?? '')
    const retentionDays = days ? Number(days) : null
    const linked = draft.origin?.kind === 'saved' ? draft.origin.metadata : null
    const previous =
      fields.get('saveMode') === 'update' && linked
        ? { id: linked.id, version: linked.version }
        : null
    void work(async (signal) => {
      const { item } = await queryLibrary.save(
        { previous, name, target: draft.target, sql: draft.sql, retentionDays },
        signal,
      )
      if (signal.aborted) return
      latest.current.onSaved(draft.id, item)
      await list('saved', 0, signal)
      if (!signal.aborted) setMessage(previous ? 'Saved query updated.' : 'Query saved.')
    })
  }
  function remove(entry: LibraryMetadata) {
    void work(async (signal) => {
      await queryLibrary.remove(kind, entry, signal)
      if (signal.aborted) return
      const start = listing?.items.length === 1 && offset > 0 ? offset - 25 : offset
      await list(kind, start, signal)
      if (!signal.aborted) setMessage('Query deleted.')
    })
  }
  function applyHistory() {
    void work(async (signal) => {
      const values = await queryLibrary.setHistory(history, signal)
      if (signal.aborted) return
      setSettings(values)
      setHistory(values)
      if (kind === 'history') await list(kind, 0, signal)
      if (!signal.aborted)
        setMessage(values.enabled ? 'Query history enabled.' : 'Query history disabled.')
    })
  }
  function clearHistory() {
    void work(async (signal) => {
      await queryLibrary.clearHistory(signal)
      if (signal.aborted) return
      if (kind === 'history') await list(kind, 0, signal)
      if (!signal.aborted) setMessage('Query history cleared.')
    })
  }
  return {
    visible,
    kind,
    offset,
    listing,
    settings,
    history,
    busy,
    message,
    show,
    close,
    refresh,
    open,
    save,
    remove,
    applyHistory,
    clearHistory,
    setHistory,
    describeTarget,
    dateText,
    retentionDefault,
  }
}
