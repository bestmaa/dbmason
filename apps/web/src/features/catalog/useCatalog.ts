import { useEffect, useRef, useState } from 'react'
import type { Translate } from '../../shared/capabilities/locale/useLocale'
import { inventory, session } from './catalog.logic'
import type { Catalog, Engine } from './catalog.types'

export function useCatalog(t: Translate) {
  const [engine, setEngine] = useState<Engine>('postgresql')
  const [data, setData] = useState<Catalog | null>(null)
  const [status, setStatus] = useState<'locked' | 'loading' | 'ready' | 'error'>('loading')
  const [revision, reload] = useState(0)
  const [filter, setFilter] = useState('')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)

  const active = useRef<AbortController | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    active.current = controller
    const { signal } = controller
    inventory(engine, signal)
      .then((result) => {
        if (signal.aborted) return
        setData(result)
        setStatus(result ? 'ready' : 'locked')
      })
      .catch(() => {
        if (!signal.aborted) setStatus('error')
      })
    return () => controller.abort()
  }, [engine, revision])

  const select = (next: Engine) => {
    active.current?.abort()
    setData(null)
    setFilter('')
    setStatus('loading')
    setEngine(next)
    reload((value) => value + 1)
  }

  const authenticate = async (key?: string) => {
    setPending(true)
    setMessage('')
    try {
      if (!(await session(key))) {
        setMessage(
          key === undefined ? 'Sign out failed. Try again.' : 'Invalid or expired launch key.',
        )
        return
      }
      if (key === undefined) {
        active.current?.abort()
        setData(null)
        setFilter('')
        setStatus('locked')
      } else select(engine)
    } catch {
      setMessage('Cannot reach the local service.')
    } finally {
      setPending(false)
    }
  }
  return {
    engine,
    data,
    status,
    filter,
    setFilter,
    select,
    authenticate,
    message: message ? t(message) : '',
    pending,
  }
}
