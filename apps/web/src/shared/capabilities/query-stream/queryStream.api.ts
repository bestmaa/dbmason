import { z } from 'zod'

type Engine = 'postgresql' | 'mysql'
type Row = (string | null)[]
type QueryResult = { columns: string[]; rows: Row[]; truncated: boolean; historyWarning?: true }
export type StreamCallbacks = {
  job: (id: string) => void
  progress: (result: QueryResult) => void
}

const jobId = z.string().regex(/^[0-9a-f]{32}$/)
const eventSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('job'), id: jobId }),
  z.strictObject({ kind: z.literal('columns'), columns: z.array(z.string()).min(1).max(32) }),
  z.strictObject({
    kind: z.literal('rows'),
    rows: z
      .array(z.array(z.string().max(65536).nullable()).max(32))
      .min(1)
      .max(200),
  }),
  z.strictObject({
    kind: z.literal('complete'),
    truncated: z.boolean(),
    historyWarning: z.literal(true).optional(),
  }),
  z.strictObject({
    kind: z.literal('error'),
    code: z.string().regex(/^(?:[45][0-9]{2}|cancelled)$/),
  }),
])

function path(engine: Engine, operation: 'stream' | 'cancel') {
  return '/api/v1/workspace/' + engine + '/' + operation
}

export async function cancelQuery(engine: Engine, id: string, signal: AbortSignal) {
  const response = await fetch(path(engine, 'cancel'), {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: jobId.parse(id) }),
    signal,
  })
  // A completed job may leave the registry just before the cancellation arrives.
  if (![204, 404, 409].includes(response.status)) throw new Error(String(response.status))
}

export async function streamQuery(
  engine: Engine,
  body: string,
  signal: AbortSignal,
  callbacks: StreamCallbacks,
): Promise<QueryResult> {
  const response = await fetch(path(engine, 'stream'), {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' },
    body,
    signal,
  })
  if (!response.ok) throw new Error(String(response.status))
  if (
    !response.body ||
    response.headers.get('content-type')?.split(';')[0] !== 'application/x-ndjson'
  ) {
    void response.body?.cancel().catch(() => {})
    throw new Error('invalid-stream')
  }
  const reader = response.body.getReader()
  try {
    return await events(reader, callbacks)
  } finally {
    void reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}

async function events(reader: ReadableStreamDefaultReader<Uint8Array>, callbacks: StreamCallbacks) {
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let bytes = 0
  let buffer = ''
  let job = false
  let columns: string[] | undefined
  const rows: Row[] = []
  let truncated: boolean | undefined
  let historyWarning: true | undefined

  function consume(line: string) {
    const raw: unknown = JSON.parse(line)
    const event = eventSchema.parse(raw)
    if (truncated !== undefined) throw new Error('invalid-stream')
    if (event.kind === 'job' && !job) {
      job = true
      callbacks.job(event.id)
      return
    }
    if (!job || event.kind === 'job') throw new Error('invalid-stream')
    if (event.kind === 'error') throw new Error(event.code)
    if (event.kind === 'columns' && !columns) {
      columns = event.columns
      callbacks.progress({ columns, rows: [], truncated: false })
      return
    }
    if (!columns || event.kind === 'columns') throw new Error('invalid-stream')
    if (event.kind === 'complete') {
      truncated = event.truncated
      historyWarning = event.historyWarning
      return
    }
    if (
      rows.length + event.rows.length > 200 ||
      event.rows.some((row) => row.length !== columns?.length)
    ) {
      throw new Error('invalid-stream')
    }
    rows.push(...event.rows)
    callbacks.progress({ columns, rows: [...rows], truncated: false })
  }

  while (true) {
    const next = await reader.read()
    if (next.done) break
    bytes += next.value.byteLength
    if (bytes > 1_048_576) throw new Error('invalid-stream')
    buffer += decoder.decode(next.value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) consume(line)
  }
  if (buffer + decoder.decode() || !columns || truncated === undefined) {
    throw new Error('incomplete-stream')
  }
  return { columns, rows, truncated, ...(historyWarning ? { historyWarning } : {}) }
}
