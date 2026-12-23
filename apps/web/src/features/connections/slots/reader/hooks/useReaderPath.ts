import type { Branch, Cursor, Mode, Source } from '../reader.logic'

export function locationPath(
  source: Source,
  mode: Mode,
  fields: FormData,
  branch: Branch,
  cursor: Cursor,
) {
  const value = (name: string) => String(fields.get(name) ?? '')
  if (mode === 'explore') {
    if (branch.path.length) return [...branch.path, branch.table ?? ''].filter(Boolean)
    return [value('database')].filter(Boolean)
  }
  if (mode === 'rows' || mode === 'structure' || mode === 'relationships') {
    return [
      value('database'),
      source.engine === 'postgresql' ? (cursor.link?.schema ?? value('schema')) : '',
      cursor.link?.table ?? value('table'),
    ].filter(Boolean)
  }
  return [value('database')].filter(Boolean)
}
