import { useEffect, useRef, useState } from 'react'
import type { Saved } from '../../connections.logic'
import { useLocale } from '../../../../shared/capabilities/locale/useLocale'
import { copyReport, diagnose, displayReport } from './doctor.logic'
type Result = Awaited<ReturnType<typeof diagnose>>
export function useDoctor(row: Saved) {
  const { locale, t } = useLocale()
  const active = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState(false)
  const [application, setApplication] = useState(false)
  const [report, show] = useState<Result>()
  const [error, fail] = useState('')
  const [message, notify] = useState('')
  const version = useRef(0)
  useEffect(
    () => () => {
      active.current?.abort()
      version.current++
    },
    [],
  )
  function clear() {
    version.current++
    show(undefined)
    fail('')
    notify('')
  }
  async function run(form: HTMLFormElement) {
    if (active.current) return
    clear()
    const data = new FormData(form)
    const password = form.elements.namedItem('password')
    if (password instanceof HTMLInputElement) password.value = ''
    const controller = new AbortController()
    active.current = controller
    setBusy(true)
    try {
      const result = await diagnose(row, data, controller.signal)
      if (!controller.signal.aborted) show(result)
    } catch (reason) {
      if (!controller.signal.aborted)
        fail(
          reason instanceof Error && reason.message === '409'
            ? 'Connection changed. Refresh and try again.'
            : 'Could not run checks. Review the fields, session and server availability.',
        )
    } finally {
      if (!controller.signal.aborted) {
        active.current = null
        setBusy(false)
      }
    }
  }
  async function copy() {
    if (!report) return
    const current = version.current
    try {
      await copyReport(displayReport(report, locale, t), t)
      if (current === version.current) notify('Redacted report copied.')
    } catch {
      if (current === version.current) notify('Copy unavailable. Check clipboard access.')
    }
  }
  return {
    busy,
    application,
    setApplication,
    report: report && displayReport(report, locale, t),
    error: t(error),
    message: t(message),
    copy,
    run,
    clear,
  }
}
