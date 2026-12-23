import { useEffect, useRef, useState } from 'react'
import type { Saved } from '../../connections.logic'
import { entries, failure, requestLocations } from './locations.logic'
import type { Entry, Location, LocationListing } from './locations.logic'
export type { Entry, Location } from './locations.logic'

export function useLocations(
  rows: Saved[],
  activity: number,
  onOpen: (location: Location) => boolean,
) {
  const [visible, setVisible] = useState(false)
  const [data, setData] = useState<LocationListing | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const task = useRef<{ controller: AbortController; background: boolean } | null>(null)
  const lastActivity = useRef(activity)
  useEffect(
    () => () => {
      task.current?.controller.abort()
    },
    [],
  )

  function refresh() {
    void work({ action: 'list' })
  }
  async function work(command: Parameters<typeof requestLocations>[0]) {
    if (task.current && !task.current.background) return
    task.current?.controller.abort()
    const controller = new AbortController()
    const pending = { controller, background: false }
    task.current = pending
    setBusy(true)
    setMessage('')
    try {
      const result = await requestLocations(command, controller.signal)
      if (!controller.signal.aborted) setData(result)
    } catch (error) {
      if (!controller.signal.aborted) setMessage(failure(error))
    } finally {
      if (task.current === pending) {
        task.current = null
        setBusy(false)
      }
    }
  }
  useEffect(() => {
    if (!visible) {
      lastActivity.current = activity
      return
    }
    if (lastActivity.current === activity || task.current) return
    lastActivity.current = activity
    const controller = new AbortController()
    const pending = { controller, background: true }
    task.current = pending
    requestLocations({ action: 'list' }, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setData(result)
      })
      .catch((error) => {
        if (!controller.signal.aborted) setMessage(failure(error))
      })
      .finally(() => {
        if (task.current === pending) task.current = null
      })
    return () => {
      controller.abort()
      if (task.current === pending) task.current = null
    }
  }, [activity, visible, busy])

  function toggle() {
    if (visible) {
      task.current?.controller.abort()
      task.current = null
      setBusy(false)
      setData(null)
      setMessage('')
      setVisible(false)
    } else {
      setVisible(true)
      refresh()
    }
  }
  function open(entry: Entry) {
    const { connection, database } = entry.item
    if (!onOpen({ connection, database })) {
      setMessage('Location changed. Refresh the saved servers and locations.')
      return
    }
    window.requestAnimationFrame(() => document.getElementById('tab-read')?.focus())
  }
  function favorite(entry: Entry) {
    const { connection, database, favorite } = entry.item
    void work({ action: 'setFavorite', location: { connection, database }, enabled: !favorite })
  }
  return {
    visible,
    busy,
    message,
    ready: Boolean(data),
    toggle,
    refresh,
    open,
    favorite,
    favorites: entries(data?.favorites ?? [], rows),
    recent: entries(data?.recent ?? [], rows),
    clearRecent: () => void work({ action: 'clearRecent' }),
  }
}
