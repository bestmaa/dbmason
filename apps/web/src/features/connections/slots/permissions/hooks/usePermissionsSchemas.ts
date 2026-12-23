import { useEffect, useRef, useState } from 'react'
import type { Saved } from '../../../connections.logic'
import { querySchemas, type SchemaResult, type SchemaTarget } from '../permissions.logic'

export function usePermissionsSchemas(row: Saved) {
  const [database, setDatabase] = useState(row.target?.database ?? '')
  const [target, setTarget] = useState<SchemaTarget>({ name: '', owner: '' })
  const [pages, setPages] = useState<string[]>([])
  const [inventory, setInventory] = useState<Extract<SchemaResult, { status: 'listed' }>>()
  const [review, setReview] = useState<Exclude<SchemaResult, { status: 'listed' }>>()
  const [busy, working] = useState(false)
  const [error, fail] = useState('')
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [])
  function clear() {
    setReview(undefined)
    fail('')
  }
  function select(value: string) {
    clear()
    setDatabase(value)
    setInventory(undefined)
    setTarget({ name: '', owner: '' })
  }
  function edit(values: Partial<SchemaTarget>) {
    clear()
    setTarget({ ...target, ...values })
  }
  async function run(kind: 'list' | 'preview' | 'confirm', history: string[] = []) {
    if (active.current || (kind === 'confirm' && review?.status !== 'preview')) return
    const controller = new AbortController()
    active.current = controller
    const proof = kind === 'confirm' && review?.status === 'preview' ? review.proof : null
    clear()
    if (kind !== 'preview') setInventory(undefined)
    working(true)
    try {
      const data = await querySchemas(
        row,
        database,
        history.at(-1) ?? null,
        kind === 'list' ? null : target,
        proof,
        controller.signal,
      )
      if (controller.signal.aborted) return
      if (data.status === 'listed') {
        setInventory(data)
        setPages(history)
      } else setReview(data)
    } catch (reason) {
      if (controller.signal.aborted) return
      const code = reason instanceof Error ? reason.message : ''
      fail(
        code === '409'
          ? 'This name is taken or the review is stale. Reload schemas and review again.'
          : code === '403'
            ? 'Check database CREATE, permission to assume this owner and the owner’s default schema privileges.'
            : code === '400'
              ? 'Use an application database, a non-reserved schema name and an explicit owner.'
              : proof
                ? 'Creation could not be verified. Reload schemas before retrying.'
                : 'Could not inspect this database. Check the connection and try again.',
      )
    } finally {
      active.current = null
      working(false)
    }
  }
  return {
    database,
    target,
    inventory,
    review,
    busy,
    error,
    select,
    edit,
    clear,
    page: pages.length + 1,
    next: () => {
      const last = inventory?.schemas.at(-1)
      if (last && inventory?.truncated) void run('list', [...pages, last.name])
    },
    previous: () => void run('list', pages.slice(0, -1)),
    list: () => void run('list'),
    preview: () => void run('preview'),
    confirm: () => void run('confirm'),
  }
}
