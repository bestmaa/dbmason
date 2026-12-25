import { z } from 'zod'
import { call } from '../../connections.api'
import type { Command, Result, Selection } from './changes.types'

export const requestLimit = 8192
export class SizeError extends Error {}

const record = z.record(z.string(), z.string().nullable())
const reply = z.strictObject({
  status: z.enum(['preview', 'verified', 'blocked']),
  proof: z.string().min(1).max(128).optional(),
  keys: z.array(z.string()).max(16),
  before: z.array(record.nullable()).max(25),
  results: z.array(z.enum(['ready', 'inserted', 'updated', 'deleted', 'skipped', 'invalid', 'conflict'])).max(25),
})

export async function readFile(file: File) {
  return new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
}

export async function change(
  { id, revision }: Command['connection'],
  selection: Selection,
  password: string,
  signal: AbortSignal,
  confirm?: string,
): Promise<Result> {
  const command: Command = {
    action: 'recordChange',
    connection: { id, revision },
    ...selection,
    password,
    ...(confirm === undefined ? {} : { confirm }),
  }
  if (new TextEncoder().encode(JSON.stringify(command)).length > requestLimit) throw new SizeError()
  const result = reply.parse(await call(command, AbortSignal.any([signal, AbortSignal.timeout(15_000)])))
  if (result.before.length !== selection.rows.length || result.results.length !== selection.rows.length) {
    throw new Error('Unexpected record change reply')
  }
  if (result.status === 'preview' && (!result.proof || confirm !== undefined)) {
    throw new Error('Unexpected record change proof')
  }
  if ((result.status === 'verified') !== (confirm !== undefined)) {
    throw new Error('Unexpected record change status')
  }
  const applied = { insert: 'inserted', update: 'updated', delete: 'deleted', import: 'inserted' }
  const valid = result.results.every((outcome) => {
    if (outcome === 'skipped') return selection.operation === 'import' && selection.duplicates === 'skipExact'
    if (result.status === 'verified') return outcome === applied[selection.operation]
    return outcome === 'ready' || (result.status === 'blocked' && (outcome === 'invalid' || outcome === 'conflict'))
  })
  if (!valid) throw new Error('Unexpected record change outcome')
  return result
}
