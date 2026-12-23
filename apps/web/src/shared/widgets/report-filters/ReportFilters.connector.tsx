import { useLocale } from '../../capabilities/locale/useLocale'
import {
  columnAt,
  firstColumn,
  nullOperator,
  operatorsFor,
} from '../../capabilities/report-editor/reportEditor.logic'
import type {
  FilterDraft,
  FilterOperator,
  Reference,
  SourceDraft,
} from '../../capabilities/report-editor/reportEditor.types'
import { ReportFiltersUI } from './ReportFilters.ui'
type Props = {
  sources: SourceDraft[]
  filters: FilterDraft[]
  add: () => void
  change: (index: number, filter: FilterDraft) => void
  remove: (index: number) => void
}
const operatorLabel: Record<FilterOperator, string> = {
  eq: 'Equal',
  ne: 'Not equal',
  lt: 'Less than',
  lte: 'Less than or equal',
  gt: 'Greater than',
  gte: 'Greater than or equal',
  isNull: 'Is null',
  notNull: 'Is not null',
}
function chooseField(sources: SourceDraft[], field: Reference): FilterDraft {
  return { field, op: operatorsFor(columnAt(sources, field)?.kind)[0] ?? 'isNull', value: '' }
}
export function ReportFiltersConnector(props: Props) {
  const { t } = useLocale()
  return (
    <ReportFiltersUI
      filtersLabel={t('Report filters')}
      heading={t('Filters')}
      filtersHint={t(
        'Every condition must match before grouping. Date and time values use ISO formats.',
      )}
      filtersSlot={props.filters.map((filter, index) => {
        const label = t('Filter') + ' ' + (index + 1)
        const source = props.sources[filter.field.source]
        return (
          <div className="report-card" key={index}>
            <div className="read-pair">
              <label>
                {label} {t('source')}
                <select
                  aria-label={label + (' ' + t('source'))}
                  value={filter.field.source}
                  onChange={(event) =>
                    props.change(
                      index,
                      chooseField(
                        props.sources,
                        firstColumn(props.sources, Number(event.currentTarget.value)),
                      ),
                    )
                  }
                >
                  {props.sources.map((item, i) =>
                    item.columns?.length ? (
                      <option key={i} value={i}>
                        {t('Source')} {i + 1} · {item.schema}.{item.table}
                      </option>
                    ) : null,
                  )}
                </select>
              </label>
              <label>
                {label} {t('column')}
                <select
                  aria-label={label + (' ' + t('column'))}
                  value={filter.field.column}
                  onChange={(event) =>
                    props.change(
                      index,
                      chooseField(props.sources, {
                        ...filter.field,
                        column: event.currentTarget.value,
                      }),
                    )
                  }
                >
                  {source?.columns?.map((column) => (
                    <option key={column.name} value={column.name}>
                      {column.name} · {t(column.kind)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {label} {t('operator')}
                <select
                  aria-label={label + (' ' + t('operator'))}
                  value={filter.op}
                  onChange={(event) =>
                    props.change(index, {
                      ...filter,
                      op: event.currentTarget.value as FilterOperator,
                      value: '',
                    })
                  }
                >
                  {operatorsFor(columnAt(props.sources, filter.field)?.kind).map((op) => (
                    <option value={op} key={op}>
                      {t(operatorLabel[op])}
                    </option>
                  ))}
                </select>
              </label>
              {!nullOperator(filter.op) && (
                <label>
                  {label} {t('value')}
                  <input
                    aria-label={label + (' ' + t('value'))}
                    value={filter.value}
                    maxLength={256}
                    autoComplete="off"
                    onChange={(event) =>
                      props.change(index, { ...filter, value: event.currentTarget.value })
                    }
                  />
                </label>
              )}
            </div>
            <button type="button" onClick={() => props.remove(index)}>
              {t('Remove')} {label.toLowerCase()}
            </button>
          </div>
        )
      })}
      actionsSlot={
        <button
          type="button"
          disabled={
            props.filters.length >= 6 || !props.sources.some((item) => item.columns?.length)
          }
          onClick={props.add}
        >
          {t('Add report filter')}
        </button>
      }
    />
  )
}
