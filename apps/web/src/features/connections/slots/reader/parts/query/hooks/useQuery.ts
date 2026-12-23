import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { emptyTarget } from '../../../reader.logic'
import type { ReaderTarget, Source } from '../../../reader.logic'
import {
  cleared,
  createTab,
  formatSql,
  suggestionLifetime,
  tabLimit,
  targetLabel,
  validTarget,
  libraryTarget,
  needsRetarget,
  openedTab,
} from '../query.logic'
import type { QueryTab, UpdateTab } from '../query.types'
import type {
  LibraryItem,
  LibraryKind,
  LibraryMetadata,
} from '../../../../../../../shared/capabilities/query-library/queryLibrary.api'
import { useQueryRuns } from './useQueryRuns'

export function useQuery(
  source: Source,
  seed: ReaderTarget,
  onTarget: (target: ReaderTarget, confirmed: boolean) => void,
  onActivity: () => void,
) {
  const mysql = source.engine === 'mysql'
  const [{ tabs, active }, setWorkspace] = useState(() => ({
    tabs: [createTab(1, seed)],
    active: 1,
  }))
  const setTabs = useCallback(
    (change: (current: QueryTab[]) => QueryTab[]) =>
      setWorkspace((current) => ({ ...current, tabs: change(current.tabs) })),
    [],
  )
  const setActive = (id: number) => setWorkspace((current) => ({ ...current, active: id }))
  const nextId = useRef(2)
  const passwordInput = useRef<HTMLInputElement>(null)
  const editor = useRef<HTMLTextAreaElement>(null)
  const attachPassword = useCallback((node: HTMLInputElement | null) => {
    passwordInput.current = node
  }, [])
  const attachEditor = useCallback((node: HTMLTextAreaElement | null) => {
    editor.current = node
  }, [])
  const selected = tabs.find((item) => item.id === active)
  if (!selected) throw new Error('Missing query tab')
  const tab = selected
  const update: UpdateTab = (id, change) =>
    setTabs((current) => current.map((item) => (item.id === id ? change(item) : item)))
  const runs = useQueryRuns(source, update, onActivity)
  const publish = useEffectEvent(onTarget)
  useEffect(() => publish(tab.target, tab.confirmed), [tab.target, tab.confirmed])
  const expiresAt = Math.min(
    ...tabs.map((item) =>
      item.suggestions ? item.suggestions.checked + suggestionLifetime : Infinity,
    ),
  )
  useEffect(() => {
    if (!Number.isFinite(expiresAt)) return
    const timer = window.setTimeout(
      () => {
        const now = Math.max(expiresAt, Date.now())
        setTabs((current) =>
          current.map((item) =>
            item.suggestions && item.suggestions.checked + suggestionLifetime <= now
              ? { ...item, suggestions: null }
              : item,
          ),
        )
      },
      Math.max(0, expiresAt - Date.now()),
    )
    return () => window.clearTimeout(timer)
  }, [expiresAt, setTabs])

  function clearPassword() {
    if (passwordInput.current) passwordInput.current.value = ''
  }
  function select(id: number) {
    if (id === active) return
    clearPassword()
    const now = Date.now()
    update(id, (item) =>
      item.suggestions && now - item.suggestions.checked >= suggestionLifetime
        ? { ...item, suggestions: null }
        : item,
    )
    setActive(id)
  }
  function focusTab(id: number) {
    window.requestAnimationFrame(() => document.getElementById('sql-tab-' + id)?.focus())
  }
  function add() {
    if (tabs.length >= tabLimit) return
    const id = nextId.current++
    append(createTab(id, emptyTarget))
  }
  function append(next: QueryTab) {
    clearPassword()
    setWorkspace((current) =>
      current.tabs.length < tabLimit ? { tabs: [...current.tabs, next], active: next.id } : current,
    )
    focusTab(next.id)
  }
  function openLibrary(kind: LibraryKind, item: LibraryItem) {
    if (tabs.length >= tabLimit) return false
    append(openedTab(nextId.current++, source, kind, item))
    return true
  }
  function savedLibrary(id: number, metadata: LibraryMetadata) {
    update(id, (item) => ({ ...item, origin: { kind: 'saved', metadata } }))
  }
  function close() {
    if (tabs.length === 1) return
    clearPassword()
    runs.stop(active)
    const index = tabs.findIndex((item) => item.id === active)
    const neighbor = tabs[index + 1] ?? tabs[index - 1]
    if (!neighbor) return
    setTabs((current) => current.filter((item) => item.id !== active))
    setActive(neighbor.id)
    focusTab(neighbor.id)
  }
  function editTarget(field: keyof ReaderTarget, value: string) {
    clearPassword()
    runs.stop(tab.id)
    update(tab.id, (item) => ({
      ...cleared(item),
      target: { ...item.target, [field]: value },
      confirmed: false,
      suggestions: null,
    }))
  }
  function confirm() {
    if (!validTarget(tab.target, mysql)) return
    clearPassword()
    update(tab.id, (item) => ({
      ...item,
      target: {
        ...item.target,
        user: item.target.user.trim(),
        host: mysql ? item.target.host.trim() : '',
      },
      confirmed: true,
    }))
  }
  function editSql(sql: string) {
    runs.stop(tab.id)
    update(tab.id, (item) => ({ ...cleared(item), sql: sql.slice(0, 32768) }))
  }
  function format(applyLimit = false) {
    try {
      editSql(formatSql(tab.sql, applyLimit ? Number(tab.limit) : undefined))
    } catch (error) {
      const message =
        error instanceof Error && error.message === 'limit'
          ? 'Choose a row limit from 1 to 200.'
          : 'Formatting supports one limited SELECT. Keep the draft or correct its syntax.'
      update(tab.id, (item) => ({ ...item, message }))
    }
  }
  function editCompletion(field: 'schema' | 'search', value: string) {
    if (tab.phase === 'loading') runs.stop(tab.id)
    update(tab.id, (item) => ({
      ...item,
      [field]: value,
      suggestions: null,
      phase: item.phase === 'loading' ? 'idle' : item.phase,
    }))
  }
  function insert(text: string) {
    const start = editor.current?.selectionStart ?? tab.sql.length
    const end = editor.current?.selectionEnd ?? start
    const next = tab.sql.slice(0, start) + text + tab.sql.slice(end)
    if (next.length > 32768) return
    const focused = document.activeElement
    const input = editor.current
    editSql(next)
    window.requestAnimationFrame(() => {
      const current = document.activeElement
      if (!input || editor.current !== input) return
      if (current !== focused && current !== input && current !== document.body) return
      input.focus()
      input.setSelectionRange(start + text.length, start + text.length)
    })
  }
  function start(kind: 'query' | 'completion') {
    if (!tab.confirmed || tab.phase !== 'idle') return
    const password = passwordInput.current?.value ?? ''
    clearPassword()
    if (!password) {
      update(tab.id, (item) => ({ ...item, message: 'Enter the temporary password.' }))
      return
    }
    if (kind === 'query') {
      if (tab.sql.trim()) void runs.run(tab, password)
    } else void runs.complete(tab, password)
  }
  return {
    mysql,
    tabs,
    tab,
    active,
    select,
    add,
    close,
    attachPassword,
    attachEditor,
    editTarget,
    confirm,
    editSql,
    format,
    editCompletion,
    insert,
    start,
    canConfirm: !tab.confirmed && validTarget(tab.target, mysql),
    canAdd: tabs.length < tabLimit,
    canClose: tabs.length > 1,
    targetLabel,
    library: {
      id: tab.id,
      target: libraryTarget(source, tab.target),
      confirmed: tab.confirmed,
      sql: tab.sql,
      origin: tab.origin,
      requiresRetarget: Boolean(tab.origin && needsRetarget(source, tab.origin.metadata)),
    },
    openLibrary,
    savedLibrary,
    setLimit: (limit: string) => update(tab.id, (item) => ({ ...item, limit })),
    cancel: () => void runs.cancel(tab),
    clearResults: () => update(tab.id, cleared),
  }
}
