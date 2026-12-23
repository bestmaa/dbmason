import type { Criteria, Fields } from '../../reader.logic'
import { empty } from '../../reader.logic'
type Filter = Criteria['filters'][number]
type Op = Filter['op']
type Field = Fields[number]
export type Props = { fields: Fields; criteria: Criteria; onEdit: (criteria: Criteria) => void }
export const labels: Record<Op, string> = {
  eq: 'Equals',
  ne: 'Does not equal',
  lt: 'Less than',
  lte: 'At most',
  gt: 'Greater than',
  gte: 'At least',
  between: 'Between',
  contains: 'Contains',
  isNull: 'Is NULL',
  notNull: 'Is not NULL',
  day: 'On day (UTC)',
}
export function options(kind: Field['kind']): Op[] {
  const common: Op[] = ['isNull', 'notNull']
  if (kind === 'other') return common
  if (kind === 'text') return ['eq', 'ne', 'contains', ...common]
  const compare: Op[] = ['eq', 'ne', 'lt', 'lte', 'gt', 'gte', 'between', ...common]
  return kind === 'instant' ? ['day', ...compare] : compare
}
function condition(f: Field, op = options(f.kind)[0] ?? 'isNull'): Filter {
  return {
    field: f.id,
    op,
    values: op === 'isNull' || op === 'notNull' ? [] : op === 'between' ? ['', ''] : [''],
  }
}
export function useFilters({ fields, criteria, onEdit }: Props) {
  const { filters, sort } = criteria
  const update = (i: number, next: Filter) =>
    onEdit({ ...criteria, filters: filters.map((v, j) => (j === i ? next : v)) })
  const changeSort = (i: number, field: string, direction: 'asc' | 'desc') =>
    onEdit({ ...criteria, sort: sort.map((s, j) => (j === i ? { field, direction } : s)) })
  const available = (current = '') =>
    fields.filter(
      (f) => f.kind !== 'other' && (current === f.id || !sort.some((s) => s.field === f.id)),
    )
  const first = fields[0]
  const next = available()[0]
  return {
    filters,
    sort,
    fields,
    available,
    changeSort,
    update,
    add: () => first && onEdit({ ...criteria, filters: [...filters, condition(first)] }),
    sortBy: () =>
      next && onEdit({ ...criteria, sort: [...sort, { field: next.id, direction: 'asc' }] }),
    column: (i: number, id: string) => {
      const field = fields.find((f) => f.id === id)
      if (field) update(i, condition(field))
    },
    operator: (i: number, field: Field, value: string) => {
      const op = options(field.kind).find((key) => key === value)
      if (op) update(i, condition(field, op))
    },
    clear: () => onEdit(empty),
    drop: (i: number) => onEdit({ ...criteria, filters: filters.filter((_, j) => i !== j) }),
    unsort: (i: number) => onEdit({ ...criteria, sort: sort.filter((_, j) => i !== j) }),
  }
}
