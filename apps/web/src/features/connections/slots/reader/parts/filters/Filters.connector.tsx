import { FiltersUI } from './Filters.ui'
import { labels, options, useFilters } from './useFilters'
import type { Props } from './useFilters'
type Editor = ReturnType<typeof useFilters>

function Conditions({ editor: e }: { editor: Editor }) {
  return (
    <>
      {e.filters.map((filter, i) => {
        const field = e.fields.find((f) => f.id === filter.field)
        if (!field) return null
        const day = field.kind === 'date' || filter.op === 'day'
        const instant = field.kind === 'instant' && !day
        return (
          <div className="filter-row" key={i}>
            <label>
              Filter {i + 1}
              <select
                name="criteria"
                value={filter.field}
                onChange={(event) => e.column(i, event.currentTarget.value)}
              >
                {e.fields.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Operator {i + 1}
              <select
                name="criteria"
                value={filter.op}
                onChange={(event) => e.operator(i, field, event.currentTarget.value)}
              >
                {options(field.kind).map((op) => (
                  <option value={op} key={op}>
                    {labels[op]}
                  </option>
                ))}
              </select>
            </label>
            {filter.values.map((value, j) => (
              <label key={j}>
                {j ? 'Through' : 'Value'} {i + 1}
                <input
                  name="criteria"
                  type={day ? 'date' : 'text'}
                  value={value}
                  maxLength={256}
                  autoComplete="off"
                  spellCheck={false}
                  required={field.kind !== 'text' || filter.op === 'contains'}
                  placeholder={
                    instant
                      ? 'YYYY-MM-DD HH:mm:ss'
                      : field.kind === 'number'
                        ? '0.00'
                        : filter.op === 'contains'
                          ? 'Text'
                          : 'Empty string'
                  }
                  onChange={(event) => {
                    const values = filter.values.slice()
                    values[j] = event.currentTarget.value
                    e.update(i, { ...filter, values })
                  }}
                />
              </label>
            ))}
            <button type="button" aria-label={'Remove filter ' + (i + 1)} onClick={() => e.drop(i)}>
              Remove
            </button>
          </div>
        )
      })}
    </>
  )
}
function Sorting({ editor: e }: { editor: Editor }) {
  return (
    <>
      {e.sort.map((sort, i) => (
        <div className="filter-row" key={i}>
          <label>
            Sort {i + 1}
            <select
              name="criteria"
              value={sort.field}
              onChange={(event) => e.changeSort(i, event.currentTarget.value, sort.direction)}
            >
              {e.available(sort.field).map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Direction {i + 1}
            <select
              name="criteria"
              value={sort.direction}
              onChange={(event) =>
                e.changeSort(i, sort.field, event.currentTarget.value === 'desc' ? 'desc' : 'asc')
              }
            >
              <option value="asc">Ascending</option>
              <option value="desc">Descending</option>
            </select>
          </label>
          <button type="button" aria-label={'Remove sort ' + (i + 1)} onClick={() => e.unsort(i)}>
            Remove
          </button>
        </div>
      ))}
    </>
  )
}
export function FiltersConnector(props: Props) {
  const e = useFilters(props)
  return (
    <details className="read-filters">
      <summary>
        Filter and sort{' '}
        <span>
          {e.filters.length} of 6 filters · {e.sort.length} of 3 sorts
        </span>
      </summary>
      <FiltersUI
        conditionsSlot={<Conditions editor={e} />}
        sortsSlot={<Sorting editor={e} />}
        actionsSlot={
          <div className="filter-actions">
            <button type="button" disabled={e.filters.length >= 6} onClick={e.add}>
              Add filter
            </button>
            <button
              type="button"
              disabled={e.sort.length >= 3 || !e.available().length}
              onClick={e.sortBy}
            >
              Add sort
            </button>
            <button type="button" disabled={!e.filters.length && !e.sort.length} onClick={e.clear}>
              Clear all
            </button>
            <button name="step" value="page-apply">
              Apply filters
            </button>
          </div>
        }
      />
    </details>
  )
}
