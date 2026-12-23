import { useState, useEffect, useRef } from 'react'
import type { Saved } from '../../../connections.logic'
import {
  profiles,
  fromProfile,
  type Binding,
  empty,
  scopes,
  options,
  labels,
  submitGrants,
  type Batch,
  type Report,
  type Delta,
  type Scope,
} from '../permissions.logic'

const titles = {
  noop: 'No changes needed',
  preview: 'Review changes',
  verified: 'Permissions verified',
  partial: 'Some steps remain outstanding',
  uncertain: 'Check live permissions before retrying',
}
export function usePermissionsScoped(row: Saved) {
  const mysql = row.engine === 'mysql'
  const [batch, setBatch] = useState<Batch>({
    user: '',
    host: '',
    database: row.target?.database ?? '',
    steps: [empty(mysql)],
  })
  const [menu, setMenu] = useState<Awaited<ReturnType<typeof profiles>>>()
  const item = menu?.profiles.find((p) => p.key === batch.profile?.key)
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
  function pick(key: string) {
    const entry = menu?.profiles.find((p) => p.key === key)
    edit(entry ? fromProfile(entry) : { profile: undefined, steps: [empty(mysql)] })
  }
  function fill(patch: Partial<Pick<Binding, 'schema' | 'table' | 'sequence' | 'creator'>>) {
    if (item && batch.profile) edit(fromProfile(item, { ...batch.profile, ...patch }))
  }
  async function load() {
    if (active.current) return
    if (batch.profile) pick('')
    else edit({})
    const controller = new AbortController()
    active.current = controller
    working(true)
    try {
      const list = await profiles(row, controller.signal)
      if (!controller.signal.aborted) setMenu(list)
    } catch {
      setMenu(undefined)
      fail('Cannot load access profiles. Check your session and refresh.')
    } finally {
      active.current = null
      working(false)
    }
  }
  function change(index: number, fields: Partial<Delta>) {
    edit({ steps: batch.steps.map((s, i) => (i === index ? { ...s, ...fields } : s)) })
  }
  async function run(apply: boolean) {
    if (
      !batch.steps.length ||
      active.current ||
      (apply && (!result?.proof || (result.create && !allow)))
    )
      return
    const controller = new AbortController()
    active.current = controller
    working(true)
    show(undefined)
    fail('')
    acknowledge(false)
    try {
      const reply = await submitGrants(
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
          ? item
            ? 'Profile or permissions changed, or review expired. Refresh profiles and preview again.'
            : 'Review expired or permissions changed. Preview again.'
          : code === '403'
            ? mysql
              ? 'Cannot verify the account, grant authority or exact scope. Check wider grants and role links.'
              : 'Cannot verify this role, object, creator or grant authority.'
            : code === '400'
              ? mysql
                ? 'Check the account host, object names and conflicting steps.'
                : 'Check names, duplicate steps and privilege choices. Review database CREATE separately.'
              : apply
                ? 'Outcome unknown. Check live rights before trying again.'
                : 'Could not load a preview. Check the server and try again.',
      )
    } finally {
      active.current = null
      working(false)
    }
  }
  const single =
    !mysql &&
    batch.steps.some(
      (s) => s.scope === 'database' && s.right === 'CREATE' && s.operation === 'grant',
    )
  return {
    invalid: !batch.steps.length || (single && batch.steps.length > 1),
    blocked: busy || (result?.create && !allow),
    menu,
    item,
    pick,
    fill,
    load,
    batch,
    title: result ? titles[result.status] : '',
    result,
    busy,
    error,
    edit,
    allow,
    acknowledge,
    change,
    mysql,
    scopes: scopes(mysql),
    labels,
    options: (scope: Scope) => options(mysql, scope),
    scope: (index: number, scope: Scope) => change(index, empty(mysql, scope)),
    add: () => edit({ steps: [...batch.steps, empty(mysql)] }),
    remove: (index: number) => edit({ steps: batch.steps.filter((_, i) => i !== index) }),
    single,
    preview: () => void run(false),
    apply: () => void run(true),
  }
}
