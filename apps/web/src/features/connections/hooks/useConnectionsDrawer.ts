import { useEffect, useState, type KeyboardEvent } from 'react'

export function useConnectionsDrawer() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const narrow = window.matchMedia('(max-width: 820px)')
    const resize = () => {
      if (!narrow.matches) setOpen(false)
    }
    narrow.addEventListener('change', resize)
    return () => narrow.removeEventListener('change', resize)
  }, [])
  useEffect(() => {
    if (!open) return
    const background = document.querySelectorAll<HTMLElement>(
      '.connections > header, .server-panel, .locale-control',
    )
    background.forEach((node) => {
      node.inert = true
    })
    return () => {
      background.forEach((node) => {
        node.inert = false
      })
    }
  }, [open])

  function show() {
    setOpen(true)
    window.requestAnimationFrame(() => document.getElementById('navigation-close')?.focus())
  }
  function close(restoreFocus = true) {
    if (!open) return
    setOpen(false)
    if (restoreFocus)
      window.requestAnimationFrame(() => document.getElementById('navigation-toggle')?.focus())
  }
  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (!open) return
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
    }
    if (event.key !== 'Tab') return
    const controls = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>('button, input, select, [tabindex]'),
    ).filter(
      (node) => node.tabIndex >= 0 && !node.matches(':disabled') && node.getClientRects().length,
    )
    const first = controls[0]
    const last = controls.at(-1)
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last?.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first?.focus()
    }
  }
  return { open, show, close, onKeyDown }
}
