import { readWorkspace } from '../../reader.api'
import { copy } from '../../../../connections.api'
import type { Snapshot } from '../../hooks/useReader'
export type { Snapshot }
export type Actor = (signal: AbortSignal) => Promise<boolean>
export type Props = {
  record: Snapshot
  actor: Actor
  invalidate: (expired?: boolean) => void
  close: () => void
}

export function verifier(record: Snapshot, actor: Actor, pass: string, signal: AbortSignal) {
  const expires = Date.now() + 60000
  const check = () => {
    signal.throwIfAborted()
    if (Date.now() >= expires || document.hidden) throw new Error('Expired')
  }
  return async (index?: number) => {
    check()
    const deadline = AbortSignal.any([signal, AbortSignal.timeout(8000)])
    if (!(await actor(deadline))) throw new Error('Access changed')
    check()
    const result = await readWorkspace(
      record.engine,
      { ...record.request, password: pass },
      deadline,
    )
    check()
    if (result.columns.length || result.rows.length || result.truncated)
      throw new Error('Unexpected response')
    if (index === undefined) return ''
    const field = record.fields[index]
    if (!field || field.partial || field.value === null) return 'Value unavailable'
    try {
      await copy(field.value)
      return { name: 'Copied {name}', values: { name: field.name } }
    } catch {
      return 'Clipboard unavailable'
    }
  }
}
