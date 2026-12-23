const keywords = new Set([
  'SELECT',
  'FROM',
  'WHERE',
  'ORDER',
  'BY',
  'ASC',
  'DESC',
  'LIMIT',
  'OFFSET',
])

export function highlightSql(sql: string) {
  const values = sql.match(/\s+|[A-Za-z0-9_]+|[^\sA-Za-z0-9_]+/gu) ?? []
  if (values.length > 2048) return [{ value: sql, tone: 'plain' }]
  return values.map((value) => ({
    value,
    tone: keywords.has(value.toUpperCase()) ? 'keyword' : /^\d+$/u.test(value) ? 'number' : 'plain',
  }))
}
