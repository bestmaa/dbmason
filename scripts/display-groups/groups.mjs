import { createHmac, randomBytes, randomUUID } from 'node:crypto'

const fail = (status = 400) => Object.assign(new Error('Request unavailable'), { status })
const referenceKey = (entry) =>
  JSON.stringify([
    entry.server,
    entry.environment,
    entry.engine,
    entry.kind,
    entry.database,
    entry.schema,
    ...entry.identity,
  ])
const label = (value) => {
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value.trim().length > 64 ||
    /[\x00-\x1f\x7f]/.test(value)
  ) {
    throw fail()
  }
  return value.trim()
}

export function groups() {
  const key = randomBytes(32)
  const saved = new Map()
  let order = 0

  function token(actor, reference) {
    return createHmac('sha256', key)
      .update(JSON.stringify([actor, reference]))
      .digest('base64url')
  }

  function run(actor, input, live) {
    const writable = actor === 'owner'
    const entries = new Map()
    const byToken = new Map()
    for (const { identity, ...entry } of live) {
      const reference = referenceKey({ ...entry, identity })
      entry.id = token(actor, reference)
      entries.set(reference, entry)
      byToken.set(entry.id, reference)
    }

    function references(ids) {
      if (!Array.isArray(ids) || ids.length > 32 || new Set(ids).size !== ids.length) throw fail()
      return ids.map((id) => {
        const reference = byToken.get(id)
        if (!reference) throw fail(404)
        return reference
      })
    }

    function view() {
      const result = []
      for (const group of saved.values()) {
        const visible = group.references.map((reference) => entries.get(reference)).filter(Boolean)
        if (!writable && visible.length === 0) continue
        result.push({
          id: group.id,
          name: group.name,
          entries: visible,
          ...(writable ? { revision: group.revision } : {}),
        })
      }
      return {
        groups: result,
        catalog: [...entries.values()],
        writable,
        ...(writable ? { order } : {}),
      }
    }

    if (input.action === 'view') return view()
    if (input.action === 'open') {
      const entry = entries.get(byToken.get(input.target))
      if (!entry) throw fail(404)
      return { ...view(), entry }
    }
    if (!writable) throw fail(403)
    if (input.action === 'create') {
      if (saved.size >= 20) throw fail(409)
      const group = {
        id: randomUUID(),
        name: label(input.name),
        revision: 1,
        references: references(input.entries),
      }
      saved.set(group.id, group)
      order++
      return { ...view(), selected: group.id }
    }
    const group = saved.get(input.group)
    if (!group) throw fail(404)
    if (input.revision !== group.revision) throw fail(409)
    switch (input.action) {
      case 'rename':
        group.name = label(input.name)
        group.revision++
        break
      case 'members':
        group.references = references(input.entries)
        group.revision++
        break
      case 'delete':
        saved.delete(group.id)
        order++
        return view()
      case 'move': {
        if (input.order !== order) throw fail(409)
        const ordered = [...saved.values()]
        const index = ordered.indexOf(group)
        if (input.direction !== -1 && input.direction !== 1) throw fail()
        const neighbor = index + input.direction
        if (neighbor < 0 || neighbor >= ordered.length) throw fail()
        const previous = ordered[neighbor]
        ordered[neighbor] = group
        ordered[index] = previous
        saved.clear()
        for (const item of ordered) saved.set(item.id, item)
        order++
        break
      }
      default:
        throw fail()
    }
    return { ...view(), selected: group.id }
  }

  return { run }
}
