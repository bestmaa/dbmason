import { z } from 'zod'

const entry = z.strictObject({
  id: z.number().int(),
  requestId: z.string(),
  actorId: z.number().int(),
  at: z.string().nullable(),
  action: z.string(),
  engine: z.string(),
  target: z.string(),
  plan: z.string().nullable(),
  connectionId: z.number().int().nullable(),
  missing: z.boolean(),
  durationMs: z.number().nullable(),
  outcome: z.enum(['requested', 'succeeded', 'failed']),
  reason: z.string().nullable(),
  export: z
    .strictObject({
      rows: z.number().int().min(0).max(200),
      bytes: z.number().int().min(0).max(1048576),
      truncated: z.boolean(),
    })
    .nullable(),
})
const page = z.strictObject({ events: z.array(entry).max(50), more: z.boolean() })
export type Page = z.infer<typeof page>
export async function fetchEvents(
  missing: boolean,
  before: number | undefined,
  signal: AbortSignal,
) {
  const view = missing ? 'missing' : 'all'
  const response = await fetch('/api/v1/audit/' + view + '/' + (before ?? 'latest'), {
    signal,
    cache: 'no-store',
  })
  if (!response.ok) throw new Error('Unavailable')
  const body: unknown = await response.json()
  return page.parse(body)
}
