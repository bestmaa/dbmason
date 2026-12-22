import { useState } from 'react'
import type { Change, Outcome, Saved } from '../../connections.logic'
import { lifecycle, describeFailure, changeFrom } from '../../connections.logic'

export function useLifecycle(row: Saved, setBusy: (value: boolean) => void) {
  const [kind, setKind] = useState<Change['kind']>('createDatabase')
  const [result, setResult] = useState<Outcome>()
  const [message, setMessage] = useState('')
  async function submit(change: Change, confirm?: string) {
    setBusy(true)
    setMessage('')
    setResult(undefined)
    try {
      setResult(await lifecycle(row, change, confirm))
    } catch (error) {
      setMessage(describeFailure(error))
    } finally {
      setBusy(false)
    }
  }
  function review(form: HTMLFormElement) {
    void submit(changeFrom(new FormData(form), kind))
  }
  function apply() {
    if (result?.status === 'preview') void submit(result.change, result.proof)
  }
  return { kind, result, message, setKind, review, apply, reset: () => setResult(undefined) }
}
