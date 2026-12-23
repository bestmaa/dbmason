import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import type { ReaderTarget, Source } from '../../../reader.logic'
import {
  columnAt,
  firstColumn,
  invalidateSource,
  newReport,
  newSource,
  operatorsFor,
  validReport,
} from '../../../../../../../shared/capabilities/report-editor/reportEditor.logic'
import type {
  FieldDraft,
  FilterDraft,
  JoinDraft,
  ReportDraft,
} from '../../../../../../../shared/capabilities/report-editor/reportEditor.types'
import { reportReview, targetLabel, validTarget } from '../report.logic'
import { useReportWork } from './useReportWork'

export function useReport(
  source: Source,
  seed: ReaderTarget,
  onTarget: (target: ReaderTarget, confirmed: boolean) => void,
  onActivity: () => void,
) {
  const mysql = source.engine === 'mysql'
  const [target, setTarget] = useState(seed)
  const [confirmed, setConfirmed] = useState(false)
  const [draft, setDraft] = useState(() => newReport(mysql ? seed.database : 'public'))
  const passwordInput = useRef<HTMLInputElement>(null)
  const attachPassword = useCallback((node: HTMLInputElement | null) => {
    passwordInput.current = node
  }, [])
  const work = useReportWork(source, onActivity)
  const publish = useEffectEvent(onTarget)
  useEffect(() => publish(target, confirmed), [target, confirmed])

  function clearPassword() {
    if (passwordInput.current) passwordInput.current.value = ''
  }
  function password() {
    const value = passwordInput.current?.value ?? ''
    clearPassword()
    if (!value) work.stop('Enter the temporary password.')
    return value
  }
  function editTarget(field: keyof ReaderTarget, value: string) {
    const next = { ...target, [field]: value }
    clearPassword()
    work.stop()
    setConfirmed(false)
    setTarget(next)
    setDraft(newReport(mysql ? next.database : 'public'))
  }
  function confirm() {
    if (!validTarget(target, mysql)) return
    clearPassword()
    setTarget({ ...target, user: target.user.trim(), host: mysql ? target.host.trim() : '' })
    setConfirmed(true)
  }
  function edit(change: (current: ReportDraft) => ReportDraft) {
    work.stop()
    setDraft(change)
  }
  function changeSource(sourceIndex: number, field: 'schema' | 'table', value: string) {
    const relation = draft.sources[sourceIndex]
    if (!relation) return
    clearPassword()
    edit((current) =>
      invalidateSource(current, sourceIndex, {
        ...relation,
        [field]: value,
        columns: null,
        clipped: false,
      }),
    )
  }
  function load(sourceIndex: number) {
    const relation = draft.sources[sourceIndex]
    if (!confirmed || work.phase !== 'idle' || !relation || !relation.schema || !relation.table)
      return
    const secret = password()
    if (!secret) return
    setDraft((current) =>
      invalidateSource(current, sourceIndex, { ...relation, columns: null, clipped: false }),
    )
    void work.load(target, relation, sourceIndex, secret, (columns, clipped) => {
      setDraft((current) => ({
        ...current,
        sources: current.sources.map((value, index) =>
          index === sourceIndex ? { ...value, columns, clipped } : value,
        ),
      }))
    })
  }
  function addSource() {
    if (draft.sources.length >= 3) return
    clearPassword()
    edit((current) => {
      const index = current.sources.length
      return {
        ...current,
        sources: [...current.sources, newSource(mysql ? target.database : 'public')],
        joins: [
          ...current.joins,
          {
            kind: 'inner',
            left: { source: index - 1, column: '' },
            right: { source: index, column: '' },
          },
        ],
      }
    })
  }
  function removeSource() {
    if (draft.sources.length <= 1) return
    clearPassword()
    edit((current) => {
      const last = current.sources.length - 1
      return {
        ...current,
        sources: current.sources.slice(0, -1),
        joins: current.joins.slice(0, -1),
        fields: current.fields.filter((item) => item.field.source !== last),
        filters: current.filters.filter((item) => item.field.source !== last),
      }
    })
  }
  function setJoin(index: number, join: JoinDraft) {
    edit((current) => ({
      ...current,
      joins: current.joins.map((item, row) => (row === index ? join : item)),
    }))
  }
  function addField() {
    if (draft.fields.length >= 16) return
    const field = firstColumn(draft.sources)
    if (!field.column) return
    edit((current) => ({ ...current, fields: [...current.fields, { kind: 'value', field }] }))
  }
  function setField(index: number, field: FieldDraft) {
    edit((current) => ({
      ...current,
      fields: current.fields.map((item, row) => (row === index ? field : item)),
    }))
  }
  function removeField(index: number) {
    edit((current) => ({ ...current, fields: current.fields.filter((_, row) => row !== index) }))
  }
  function addFilter() {
    if (draft.filters.length >= 6) return
    const field = firstColumn(draft.sources)
    const op = operatorsFor(columnAt(draft.sources, field)?.kind)[0]
    if (!op) return
    edit((current) => ({ ...current, filters: [...current.filters, { field, op, value: '' }] }))
  }
  function setFilter(index: number, filter: FilterDraft) {
    edit((current) => ({
      ...current,
      filters: current.filters.map((item, row) => (row === index ? filter : item)),
    }))
  }
  function removeFilter(index: number) {
    edit((current) => ({ ...current, filters: current.filters.filter((_, row) => row !== index) }))
  }
  function preview() {
    if (!confirmed || work.phase !== 'idle' || !validReport(draft)) return
    const secret = password()
    if (secret) void work.preview(target, draft, secret)
  }
  return {
    mysql,
    target,
    confirmed,
    attachPassword,
    editTarget,
    confirm,
    canConfirm: !confirmed && validTarget(target, mysql),
    targetLabel: targetLabel(target, confirmed),
    draft,
    work,
    load,
    changeSource,
    addSource,
    removeSource,
    setJoin,
    addField,
    setField,
    removeField,
    addFilter,
    setFilter,
    removeFilter,
    setLimit: (limit: string) => edit((current) => ({ ...current, limit })),
    canPreview: confirmed && work.phase === 'idle' && validReport(draft),
    exportReview:
      confirmed && work.phase === 'idle' && work.result && validReport(draft)
        ? reportReview(source, target, draft)
        : null,
    preview,
  }
}
