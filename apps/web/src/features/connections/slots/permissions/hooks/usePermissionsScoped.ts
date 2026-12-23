import { useState, useEffect, useRef } from 'react'
import type { Saved } from '../../../connections.logic'
import {
  empty,
  choices,
  scopedGrants,
  type Batch,
  type Report,
  type Delta,
  type Scope,
} from '../permissions.logic'

export function usePermissionsScoped(row: Saved) {
  const [batch, setBatch] = useState<Batch>({
    user: '',
    database: row.target?.database ?? '',
    steps: [empty()],
  })
  const [result, show] = useState<Report>()
  const [allow, acknowledge] = useState(false)
  const [busy, working] = useState(false)
  const [error, fail] = useState('')
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [])
  function edit(values: Partial<Batch>) {
    if (active.current) return
    show(undefined)
    fail('')
    acknowledge(false)
    setBatch({ ...batch, ...values })
  }
  function change(index: number, fields: Partial<Delta>) {
    edit({ steps: batch.steps.map((s, i) => (i === index ? { ...s, ...fields } : s)) })
  }
  async function run(apply: boolean) {
    if (active.current || (apply && (!result?.proof || (result.create && !allow)))) return
    const controller = new AbortController()
    active.current = controller
    working(true)
    show(undefined)
    fail('')
    acknowledge(false)
    try {
      const reply = await scopedGrants(
        row,
        batch,
        apply ? (result?.proof ?? null) : null,
        apply && allow,
        controller.signal,
      )
      if (!controller.signal.aborted) show(reply)
    } catch (reason) {
      const code = reason instanceof Error ? reason.message : ''
      fail(
        code === '409'
          ? 'Review expired or permissions changed. Preview again.'
          : code === '403'
            ? 'Cannot verify this role, object, creator or grant authority.'
            : code === '400'
              ? 'Check names, duplicate steps and privilege choices. Review database CREATE separately.'
              : apply
                ? 'Outcome unknown. Check live rights before trying again.'
                : 'Could not load a preview. Check the server and try again.',
      )
    } finally {
      active.current = null
      working(false)
    }
  }
  const single = batch.steps.some(
    (s) => s.scope === 'database' && s.right === 'CREATE' && s.operation === 'grant',
  )
  return {
    batch,
    result,
    busy,
    error,
    edit,
    allow,
    acknowledge,
    change,
    choices,
    scope: (index: number, scope: Scope) => change(index, empty(scope)),
    add: () => edit({ steps: [...batch.steps, empty()] }),
    remove: (index: number) => edit({ steps: batch.steps.filter((_, i) => i !== index) }),
    single,
    preview: () => void run(false),
    apply: () => void run(true),
  }
}
