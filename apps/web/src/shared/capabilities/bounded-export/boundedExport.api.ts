import { z } from 'zod'

export type ExportFormat = 'csv' | 'json'
export type ExportEngine = 'mysql' | 'postgresql'
export type ExportResult = { chunks: string[]; rows: number; bytes: number; truncated: boolean }
const frame = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('job'), id: z.string().regex(/^[0-9a-f]{32}$/u) }),
  z.strictObject({ kind: z.literal('chunk'), text: z.string().min(1).max(16384) }),
  z.strictObject({
    kind: z.literal('complete'),
    rows: z.number().int().min(0).max(200),
    bytes: z.number().int().min(0).max(1048576),
    truncated: z.boolean(),
  }),
  z.strictObject({
    kind: z.literal('error'),
    code: z.string().regex(/^(?:[45][0-9]{2}|cancelled)$/u),
  }),
])

export async function fetchExport(
  engine: ExportEngine,
  body: string,
  maxRows: number,
  maxBytes: number,
  signal: AbortSignal,
  onJob: (id: string) => void,
) {
  const response = await fetch('/api/v1/workspace/' + engine + '/stream', {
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
    throw new Error('invalid-export')
  }
  const reader = response.body.getReader()
  try {
    return await readFrames(reader, maxRows, maxBytes, onJob)
  } finally {
    void reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}

async function readFrames(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  maxRows: number,
  maxBytes: number,
  onJob: (id: string) => void,
): Promise<ExportResult> {
  const decoder = new TextDecoder('utf-8', { fatal: true })
  const encoder = new TextEncoder()
  const chunks: string[] = []
  let wireBytes = 0
  let bytes = 0
  let buffer = ''
  let job = false
  let terminal: Omit<ExportResult, 'chunks'> | undefined

  function consume(line: string) {
    const raw: unknown = JSON.parse(line)
    const event = frame.parse(raw)
    if (terminal) throw new Error('invalid-export')
    if (!job && event.kind === 'job') {
      job = true
      onJob(event.id)
      return
    }
    if (!job || event.kind === 'job') throw new Error('invalid-export')
    if (event.kind === 'error') throw new Error(event.code)
    if (event.kind === 'complete') {
      if (event.rows > maxRows || event.bytes !== bytes) throw new Error('invalid-export')
      terminal = { rows: event.rows, bytes, truncated: event.truncated }
      return
    }
    const size = encoder.encode(event.text).byteLength
    if (size > 16384 || bytes + size > maxBytes) throw new Error('invalid-export')
    bytes += size
    chunks.push(event.text)
  }
  while (true) {
    const next = await reader.read()
    if (next.done) break
    wireBytes += next.value.byteLength
    // JSON escaping can grow text on the wire while decoded output stays bounded.
    if (wireBytes > maxBytes * 6 + 65536) throw new Error('invalid-export')
    buffer += decoder.decode(next.value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) consume(line)
  }
  if (buffer + decoder.decode() || !terminal) throw new Error('incomplete-export')
  return { ...terminal, chunks }
}

export function downloadExport(
  result: ExportResult,
  format: ExportFormat,
  kind: 'rows' | 'report',
) {
  const mime = format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8'
  const file = new Blob(result.chunks, { type: mime })
  if (file.size !== result.bytes) throw new Error('invalid-export')
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = 'dbmason-' + kind + (result.truncated ? '-truncated' : '') + '.' + format
  try {
    document.body.append(link)
    link.click()
  } finally {
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
  }
}
