import { useLocale } from '../../../../../../shared/capabilities/locale/useLocale'
import { FiltersUI } from './Filters.ui'
import { labels, options, useFilters } from './useFilters'
import type { Props } from './useFilters'
type Editor = ReturnType<typeof useFilters>

function Conditions({ editor: e }: { editor: Editor }) {
  const { t } = useLocale()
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
              {t('Filter')} {i + 1}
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
              {t('Operator')} {i + 1}
              <select
                name="criteria"
                value={filter.op}
                onChange={(event) => e.operator(i, field, event.currentTarget.value)}
              >
                {options(field.kind).map((op) => (
                  <option value={op} key={op}>
                    {t(labels[op])}
                  </option>
                ))}
              </select>
            </label>
            {filter.values.map((value, j) => (
              <label key={j}>
                {j ? t('Through') : t('Value')} {i + 1}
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
                          ? t('Text')
                          : t('Empty string')
                  }
                  onChange={(event) => {
                    const values = filter.values.slice()
                    values[j] = event.currentTarget.value
                    e.update(i, { ...filter, values })
                  }}
                />
              </label>
            ))}
            <button
              type="button"
              aria-label={t('Remove filter {n}', { n: i + 1 })}
              onClick={() => e.drop(i)}
            >
              {t('Remove')}
            </button>
          </div>
        )
      })}
    </>
  )
}
function Sorting({ editor: e }: { editor: Editor }) {
  const { t } = useLocale()
  return (
    <>
      {e.sort.map((sort, i) => (
        <div className="filter-row" key={i}>
          <label>
            {t('Sort')} {i + 1}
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
            {t('Direction')} {i + 1}
            <select
              name="criteria"
              value={sort.direction}
              onChange={(event) =>
                e.changeSort(i, sort.field, event.currentTarget.value === 'desc' ? 'desc' : 'asc')
              }
            >
              <option value="asc">{t('Ascending')}</option>
              <option value="desc">{t('Descending')}</option>
            </select>
          </label>
          <button
            type="button"
            aria-label={t('Remove sort {n}', { n: i + 1 })}
            onClick={() => e.unsort(i)}
          >
            {t('Remove')}
          </button>
        </div>
      ))}
    </>
  )
}
export function FiltersConnector(props: Props) {
  const { t } = useLocale()
  const e = useFilters(props)
  return (
    <details className="read-filters">
      <summary>
        {t('Filter and sort')}{' '}
        <span>
          {e.filters.length} {t('of 6 filters ·')} {e.sort.length} {t('of 3 sorts')}
        </span>
      </summary>
      <FiltersUI
        filterHint={t(
          'Match every condition. Dates and timestamps use UTC. Ranges include both ends.',
        )}
        conditionsSlot={<Conditions editor={e} />}
        sortsSlot={<Sorting editor={e} />}
        actionsSlot={
          <div className="filter-actions">
            <button type="button" disabled={e.filters.length >= 6} onClick={e.add}>
              {t('Add filter')}
            </button>
            <button
              type="button"
              disabled={e.sort.length >= 3 || !e.available().length}
              onClick={e.sortBy}
            >
              {t('Add sort')}
            </button>
            <button type="button" disabled={!e.filters.length && !e.sort.length} onClick={e.clear}>
              {t('Clear all')}
            </button>
            <button name="step" value="page-apply">
              {t('Apply filters')}
            </button>
          </div>
        }
      />
    </details>
  )
}
