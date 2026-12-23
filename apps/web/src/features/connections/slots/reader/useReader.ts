import type { Branch, Cursor, PageData } from './reader.logic'
import { useEffect, useRef, useState } from 'react'
import { firstPage, advance, restart } from './reader.logic'
import { run, failure, navigate, root, level } from './reader.logic'
import type { ReadResult, Mode, Source, Criteria } from './reader.logic'
export function useReader(source: Source, initial: Mode, identify: (value: string) => void) {
  const [offset, setOffset] = useState('0')
  const [cursor, setCursor] = useState(firstPage)
  const [mode, setMode] = useState<Mode>(initial)
  const [branch, setBranch] = useState(root)
  const [record, setRecord] = useState<ReturnType<typeof snapshot>>()
  function inspect(row: number, origin: HTMLButtonElement) {
    if (result && 'page' in result && origin.form) {
      setRecord(snapshot(source, new FormData(origin.form), branch, cursor, result, row, origin))
    }
  }
  function invalidate(expired = false) {
    clear()
    setMessage(
      expired
        ? 'Record check expired. Read the page again.'
        : 'Record unavailable. Access, connection or values may have changed. Read the page again.',
    )
  }
  const [result, setResult] = useState<ReadResult>()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const active = useRef<AbortController | null>(null)
  useEffect(
    () => () => {
      active.current?.abort()
    },
    [],
  )
  function clear() {
    setOffset('0')
    setCursor(firstPage)
    setBranch(root)
    active.current?.abort()
    active.current = null
    setRecord(undefined)
    setResult(undefined)
    setMessage('')
    setBusy(false)
  }
  function search(text: string) {
    clear()
    setBranch({ ...root, path: branch.path, search: text })
  }
  function revise(criteria: Criteria) {
    setOffset('0')
    setMessage('')
    setCursor(restart(cursor, criteria))
    setRecord(undefined)
    setResult(undefined)
  }
  function reset(form: HTMLFormElement, field: string) {
    setRecord(undefined)
    if (field === 'criteria' || field === 'pick' || field === 'password' || field === 'search')
      return
    if (field === 'limit' || field === 'offset') {
      active.current?.abort()
      active.current = null
      setBusy(false)
      setResult(undefined)
      const limit = form.querySelector<HTMLInputElement>('[name=limit]')
      setCursor({ ...restart(cursor), limit: Number(limit?.value ?? 50) })
      setMessage('')
      if (field === 'limit') setOffset('0')
      return
    }
    clear()
    if (['user', 'database', 'host', 'mode'].includes(field)) {
      const input = form.querySelector<HTMLInputElement>('input[name=password]')
      if (input) input.value = ''
      const values = new FormData(form)
      const user = String(values.get('user') ?? '').trim()
      const host = String(values.get('host') ?? '').trim()
      const database = String(values.get('database') ?? '')
      identify(user ? user + (host ? '@' + host : '') + (database ? ' / ' + database : '') : '')
      if (field !== 'mode') {
        for (const node of form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
          '[name=table],[name=sql],[name=schema]',
        ))
          node.value = node.name === 'schema' ? 'public' : ''
      }
    }
  }
  async function submit(form: HTMLFormElement, submitter: HTMLElement | null) {
    active.current?.abort()
    const fields = new FormData(form, submitter)
    const step = String(fields.get('step') ?? '')
    const next =
      mode !== 'explore' ? root : step.startsWith('page-') ? branch : navigate(branch, step, result)
    const move = advance(cursor, result, fields, step)
    const password = form.querySelector<HTMLInputElement>('input[name=password]')
    if (password) password.value = ''
    setOffset(String(move.offset))
    setMessage('')
    setRecord(undefined)
    setResult(undefined)
    setCursor(move)
    setBranch(next)
    if (next.path.length) {
      const host = String(fields.get('host') ?? '').trim()
      identify(
        String(fields.get('user') ?? '').trim() + (host ? '@' + host : '') + ' / ' + next.path[0],
      )
    }
    const controller = new AbortController()
    active.current = controller
    setBusy(true)
    try {
      const data = await run(source, fields, mode, controller.signal, next, move)
      if (!controller.signal.aborted) {
        if ('search' in data) setCursor({ ...move, fields: data.search.fields })
        setResult(data)
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setOffset('0')
        setBranch(root)
        setCursor(firstPage)
        identify('')
        setMessage(failure(error))
      }
    } finally {
      fields.delete('password')
      if (!controller.signal.aborted) {
        active.current = null
        setBusy(false)
      }
    }
  }
  return {
    drawer: record && { record, invalidate, close: () => setRecord(undefined) },
    inspect,
    offset,
    setOffset,
    revise,
    cursor,
    branch,
    level: level(branch.path, source.engine === 'mysql'),
    mode,
    setMode,
    result,
    message,
    busy,
    reset,
    submit,
    search,
    clear: () => {
      clear()
      identify('')
    },
  }
}
export type { ReadResult, Mode, Source, Criteria } from './reader.logic'

function snapshot(
  source: Source,
  form: FormData,
  branch: Branch,
  cursor: Cursor,
  data: PageData,
  row: number,
  origin: HTMLButtonElement,
) {
  const values = data.rows[row]
  if (!values || values.length !== data.columns.length) return
  const field = (name: string) => String(form.get(name) ?? '')
  const database = branch.path[0] ?? field('database')
  const schema = source.engine === 'mysql' ? database : (branch.path[1] ?? field('schema'))
  const table = branch.table ?? field('table')
  const { columns } = data
  const clipped = columns
    .map((_, i) => i)
    .filter((i) => data.page.clipped.includes(row * columns.length + i))
  const fields = columns.map((name, i) => ({
    name,
    value: values[i] ?? null,
    partial: clipped.includes(i),
  }))
  const json = JSON.stringify(
    {
      values: Object.fromEntries(fields.filter((f) => !f.partial).map((f) => [f.name, f.value])),
      truncated: fields.filter((f) => f.partial).map((f) => f.name),
    },
    null,
    2,
  )
  const request = {
    connection: { id: source.id, revision: source.revision },
    database,
    user: field('user').trim(),
    host: field('host').trim() || null,
    operation: {
      kind: 'confirm' as const,
      schema,
      table,
      columns,
      values,
      clipped,
      relation: cursor.link?.id ?? '',
    },
  }
  return {
    engine: source.engine,
    table: cursor.link?.table ?? table,
    request,
    fields,
    json,
    origin,
    number: cursor.offset + row + 1,
  }
}
export type Snapshot = NonNullable<ReturnType<typeof snapshot>>
