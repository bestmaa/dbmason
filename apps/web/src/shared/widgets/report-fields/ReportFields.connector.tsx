import { useLocale } from '../../capabilities/locale/useLocale'
import type {
  FieldDraft,
  FieldFunction,
  SourceDraft,
} from '../../capabilities/report-editor/reportEditor.types'
import {
  columnAt,
  firstColumn,
  functionsFor,
} from '../../capabilities/report-editor/reportEditor.logic'
import { ReportFieldsUI } from './ReportFields.ui'
type Props = {
  sources: SourceDraft[]
  fields: FieldDraft[]
  add: () => void
  change: (index: number, field: FieldDraft) => void
  remove: (index: number) => void
}
const functionLabel: Record<FieldFunction, string> = {
  value: 'Value',
  day: 'Day',
  count: 'Count (non-null)',
  sum: 'Sum',
}
export function ReportFieldsConnector(props: Props) {
  const { t } = useLocale()
  return (
    <ReportFieldsUI
      fieldsLabel={t('Report fields')}
      fieldsHint={t('Value and day fields form groups when count or sum is selected.')}
      fieldSlot={props.fields.map((field, index) => {
        const label = t('Field') + ' ' + (index + 1)
        const source = props.sources[field.field.source]
        return (
          <div className="report-card" key={index}>
            <div className="read-pair">
              <label>
                {label} {t('source')}
                <select
                  aria-label={label + (' ' + t('source'))}
                  value={field.field.source}
                  onChange={(event) =>
                    props.change(index, {
                      kind: 'value',
                      field: firstColumn(props.sources, Number(event.currentTarget.value)),
                    })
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
                  value={field.field.column}
                  onChange={(event) => {
                    const ref = { ...field.field, column: event.currentTarget.value }
                    const allowed = functionsFor(columnAt(props.sources, ref)?.kind)
                    props.change(index, {
                      field: ref,
                      kind: allowed.includes(field.kind) ? field.kind : 'value',
                    })
                  }}
                >
                  {source?.columns?.map((column) => (
                    <option key={column.name} value={column.name}>
                      {column.name} · {t(column.kind)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {label} {t('function')}
                <select
                  aria-label={label + (' ' + t('function'))}
                  value={field.kind}
                  onChange={(event) =>
                    props.change(index, {
                      ...field,
                      kind: event.currentTarget.value as FieldFunction,
                    })
                  }
                >
                  {functionsFor(columnAt(props.sources, field.field)?.kind).map((kind) => (
                    <option value={kind} key={kind}>
                      {t(functionLabel[kind])}
                    </option>
                  ))}
                </select>
              </label>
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
            props.fields.length >= 16 || !props.sources.some((item) => item.columns?.length)
          }
          onClick={props.add}
        >
          {t('Add report field')}
        </button>
      }
    />
  )
}
