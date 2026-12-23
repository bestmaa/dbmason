import { z } from 'zod'

const reference = z.strictObject({
  id: z.string().min(1).max(128),
  revision: z.string().regex(/^[0-9a-f]{64}$/u),
})
const database = z
  .string()
  .min(1)
  .refine((value) => !value.includes('\0') && [...value].length <= 64)
const location = z.strictObject({ connection: reference, database })
const item = location.extend({
  favorite: z.boolean(),
  recentAt: z.number().int().nonnegative().nullable(),
})
const listing = z.strictObject({ favorites: z.array(item).max(50), recent: z.array(item).max(20) })
const command = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('list') }),
  z.strictObject({ action: z.literal('setFavorite'), location, enabled: z.boolean() }),
  z.strictObject({ action: z.literal('clearRecent') }),
])
export type Location = z.infer<typeof location>
export type LocationItem = z.infer<typeof item>
export type LocationListing = z.infer<typeof listing>

export async function requestLocations(input: z.infer<typeof command>, signal: AbortSignal) {
  const response = await fetch('/api/v1/locations', {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(command.parse(input)),
    signal,
  })
  if (!response.ok) throw new Error(String(response.status))
  const body: unknown = await response.json()
  return listing.parse(body)
}
