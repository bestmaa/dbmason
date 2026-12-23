import { useEffect, useState } from 'react'
import { fetchEvents, type Page } from './audit.logic'

export function useAudit() {
  const [query, setQuery] = useState<{ missing: boolean; before?: number }>({ missing: false })
  const [page, setPage] = useState<Page>()
  const [error, setError] = useState(false)
  function load(missing: boolean, before?: number) {
    setError(false)
    setPage(undefined)
    setQuery(before === undefined ? { missing } : { missing, before })
  }
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    fetchEvents(query.missing, query.before, signal)
      .then((result) => {
        if (!signal.aborted) setPage(result)
      })
      .catch(() => {
        if (!signal.aborted) setError(true)
      })
    return () => controller.abort()
  }, [query])
  return { page, error, missing: query.missing, load }
}
