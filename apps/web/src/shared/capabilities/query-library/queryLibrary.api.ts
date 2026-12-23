import { z } from 'zod'

const id = z.string().regex(/^[0-9a-f]{32}$/u)
const version = z.number().int().positive()
const kind = z.enum(['saved', 'history'])
export type LibraryKind = z.infer<typeof kind>
const target = z.strictObject({
  connection: z.strictObject({ id: z.string().min(1), revision: z.string().min(1) }),
  engine: z.enum(['postgresql', 'mysql']),
  database: z.string().min(1).max(64),
  user: z.string().min(1).max(64),
  host: z.string().max(255).nullable(),
})
const name = z.string().trim().min(1).max(80)
const sql = z.string().min(1).max(32768)
const savedRetention = z.number().int().min(1).max(365).nullable()
const historyRetention = z.number().int().min(1).max(30)
const metadata = z.strictObject({
  id,
  version,
  name,
  target,
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
  expiresAt: z.number().int().nonnegative().nullable(),
  requiresRetarget: z.boolean(),
})
const item = metadata.extend({ sql })
const listing = z.strictObject({ items: z.array(metadata).max(25), truncated: z.boolean() })
const settings = z.strictObject({ enabled: z.boolean(), retentionDays: historyRetention })
const ok = z.strictObject({ ok: z.literal(true) })
const input = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('list'), kind, offset: z.number().int().min(0).max(100) }),
  z.strictObject({ action: z.literal('open'), kind, id }),
  z.strictObject({
    action: z.literal('save'),
    previous: z.strictObject({ id, version }).nullable(),
    name,
    target,
    sql,
    retentionDays: savedRetention,
  }),
  z.strictObject({ action: z.literal('delete'), kind, id, version }),
  z.strictObject({ action: z.literal('settings') }),
  z.strictObject({
    action: z.literal('setHistory'),
    enabled: z.boolean(),
    retentionDays: historyRetention,
  }),
  z.strictObject({ action: z.literal('clearHistory') }),
])
type Input = z.infer<typeof input>
export type LibraryTarget = z.infer<typeof target>
export type LibraryMetadata = z.infer<typeof metadata>
export type LibraryItem = z.infer<typeof item>
export type LibraryListing = z.infer<typeof listing>
export type HistorySettings = z.infer<typeof settings>
export type LibrarySave = Omit<Extract<Input, { action: 'save' }>, 'action'>

async function post<T>(
  request: Input,
  responseSchema: z.ZodType<T>,
  signal: AbortSignal,
): Promise<T> {
  const response = await fetch('/api/v1/query-library', {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input.parse(request)),
    signal,
  })
  if (!response.ok) throw new Error(String(response.status))
  const value: unknown = await response.json()
  return responseSchema.parse(value)
}

export const queryLibrary = {
  list: (kind: LibraryKind, offset: number, signal: AbortSignal) =>
    post({ action: 'list', kind, offset }, listing, signal),
  open: (kind: LibraryKind, id: string, signal: AbortSignal) =>
    post({ action: 'open', kind, id }, z.strictObject({ item }), signal),
  save: (fields: LibrarySave, signal: AbortSignal) =>
    post({ ...fields, action: 'save' }, z.strictObject({ item: metadata }), signal),
  remove: (kind: LibraryKind, entry: LibraryMetadata, signal: AbortSignal) =>
    post({ action: 'delete', kind, id: entry.id, version: entry.version }, ok, signal),
  settings: (signal: AbortSignal) => post({ action: 'settings' }, settings, signal),
  setHistory: (values: HistorySettings, signal: AbortSignal) =>
    post({ action: 'setHistory', ...values }, settings, signal),
  clearHistory: (signal: AbortSignal) => post({ action: 'clearHistory' }, ok, signal),
}
