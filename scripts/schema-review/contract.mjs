import { z } from 'zod'

const name = z.string().regex(/^[a-z][a-z0-9_]{0,62}$/)
const names = z
  .array(name)
  .min(1)
  .max(16)
  .refine((list) => new Set(list).size === list.length)
const target = { engine: z.enum(['postgresql', 'mysql']), database: name, schema: name }
const column = { name, type: z.enum(['integer', 'text']) }
const keyed = { table: name, name, columns: names }
const variant = (kind, fields) => z.strictObject({ kind: z.literal(kind), ...fields })
const operation = z.discriminatedUnion('kind', [
  variant('createTable', { table: name, columns: z.array(z.strictObject(column)).min(1).max(16) }),
  variant('renameTable', { table: name, to: name }),
  variant('renameSchema', { to: name }),
  variant('transferOwner', { table: name, to: name }),
  variant('addColumn', { table: name, ...column }),
  variant('createIndex', keyed),
  variant('addUnique', keyed),
  variant('dropColumn', { table: name, name }),
  variant('dropIndex', { table: name, name }),
  variant('dropTable', { table: name }),
])

export const steps = z.array(operation).min(1).max(12)
export const policy = z.strictObject({ ...target, allowDrop: z.boolean() })
export const confirmation = z.strictObject({
  revision: z.string().regex(/^[a-f0-9]{64}$/),
  drops: z.array(z.string().max(128)).max(12),
})

const scope = variant('scope', { ...target, actor: name, count: z.number().int().min(0).max(4096) })
const row = z.discriminatedUnion('kind', [
  scope,
  variant('table', { table: name, owner: name.nullable() }),
  variant('column', { table: name, name, type: z.string().min(1).max(128) }),
  variant('index', { ...keyed, unique: z.boolean() }),
  variant('view', {
    table: name,
    schema: name,
    name,
    revision: z.string().regex(/^[a-f0-9]{32}$/),
  }),
  variant('foreignKey', {
    ...keyed,
    schema: name,
    targetSchema: name,
    target: name,
    references: names,
  }),
])

export function snapshot(text) {
  const rows = text
    .trim()
    .split(/\r?\n/)
    .map((line) => row.parse(JSON.parse(line)))
  const scopes = rows.filter((item) => item.kind === 'scope')
  const header = scopes[0]
  if (scopes.length !== 1 || header.count !== rows.length - 1) throw new Error('Incomplete capture')
  const objects = rows.filter((item) => item.kind !== 'scope')
  if (new Set(objects.map((item) => JSON.stringify(item))).size !== objects.length)
    throw new Error('Ambiguous capture')
  return { header, objects }
}
