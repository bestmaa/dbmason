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
  return (
    <ReportFieldsUI
      fieldSlot={props.fields.map((field, index) => {
        const label = 'Field ' + (index + 1)
        const source = props.sources[field.field.source]
        return (
          <div className="report-card" key={index}>
            <div className="read-pair">
              <label>
                {label} source
                <select
                  aria-label={label + ' source'}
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
                        Source {i + 1} · {item.schema}.{item.table}
                      </option>
                    ) : null,
                  )}
                </select>
              </label>
              <label>
                {label} column
                <select
                  aria-label={label + ' column'}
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
                      {column.name} · {column.kind}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {label} function
                <select
                  aria-label={label + ' function'}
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
                      {functionLabel[kind]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button type="button" onClick={() => props.remove(index)}>
              Remove {label.toLowerCase()}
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
          Add report field
        </button>
      }
    />
  )
}
