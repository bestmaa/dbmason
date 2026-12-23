import type { JoinDraft, SourceDraft } from '../../capabilities/report-editor/reportEditor.types'
import {
  columnAt,
  compatible,
  joinColumns,
} from '../../capabilities/report-editor/reportEditor.logic'
import { ReportSourcesUI } from './ReportSources.ui'

type Props = {
  sources: SourceDraft[]
  joins: JoinDraft[]
  confirmed: boolean
  busy: boolean
  loading: number | null
  edit: (index: number, field: 'schema' | 'table', value: string) => void
  load: (index: number) => void
  add: () => void
  remove: () => void
  join: (index: number, value: JoinDraft) => void
}
function Join({
  sources,
  join,
  index,
  change,
}: {
  sources: SourceDraft[]
  join: JoinDraft
  index: number
  change: (join: JoinDraft) => void
}) {
  const label = 'Join ' + (index + 1)
  const left = columnAt(sources, join.left)
  const right = columnAt(sources, join.right)
  return (
    <div className="report-card">
      <div className="read-pair">
        <label>
          {label} kind
          <select
            aria-label={label + ' kind'}
            value={join.kind}
            onChange={(event) =>
              change({ ...join, kind: event.currentTarget.value as JoinDraft['kind'] })
            }
          >
            <option value="inner">Inner join</option>
            <option value="left">Left join</option>
          </select>
        </label>
        <label>
          {label} left source
          <select
            aria-label={label + ' left source'}
            value={join.left.source}
            onChange={(event) =>
              change({
                ...join,
                left: { source: Number(event.currentTarget.value), column: '' },
                right: { ...join.right, column: '' },
              })
            }
          >
            {sources.slice(0, index).map((item, i) => (
              <option key={i} value={i}>
                Source {i + 1} · {item.schema}.{item.table}
              </option>
            ))}
          </select>
        </label>
        <label>
          {label} left column
          <select
            aria-label={label + ' left column'}
            value={join.left.column}
            onChange={(event) => {
              const field = { ...join.left, column: event.currentTarget.value }
              change({
                ...join,
                left: field,
                right: compatible(columnAt(sources, field), right)
                  ? join.right
                  : { ...join.right, column: '' },
              })
            }}
          >
            <option value="">Select column</option>
            {joinColumns(sources[join.left.source]).map((column) => (
              <option key={column.name} value={column.name}>
                {column.name} · {column.kind}
              </option>
            ))}
          </select>
        </label>
        <label>
          {label} right column
          <select
            aria-label={label + ' right column'}
            value={join.right.column}
            disabled={!left}
            onChange={(event) =>
              change({ ...join, right: { ...join.right, column: event.currentTarget.value } })
            }
          >
            <option value="">Select column</option>
            {joinColumns(sources[index], left?.kind).map((column) => (
              <option key={column.name} value={column.name}>
                {column.name} · {column.kind}
              </option>
            ))}
          </select>
        </label>
      </div>
      <small>Match equal values from the selected earlier source to source {index + 1}.</small>
    </div>
  )
}
function Relation({ source, index, props }: { source: SourceDraft; index: number; props: Props }) {
  const label = 'Source ' + (index + 1)
  return (
    <div className="report-card">
      <strong>{label}</strong>
      <div className="read-pair">
        <label>
          {label} schema
          <input
            aria-label={label + ' schema'}
            value={source.schema}
            maxLength={64}
            onChange={(event) => props.edit(index, 'schema', event.currentTarget.value)}
            autoComplete="off"
          />
        </label>
        <label>
          {label} table
          <input
            aria-label={label + ' table'}
            value={source.table}
            maxLength={64}
            onChange={(event) => props.edit(index, 'table', event.currentTarget.value)}
            autoComplete="off"
          />
        </label>
      </div>
      <button
        type="button"
        disabled={!props.confirmed || props.busy || !source.schema || !source.table}
        onClick={() => props.load(index)}
      >
        {props.loading === index
          ? 'Loading authorized fields…'
          : 'Load source ' + (index + 1) + ' fields'}
      </button>
      {source.columns && (
        <div role="region" aria-label={label + ' authorized fields'} className="report-column-list">
          {source.clipped && <p>Showing a bounded subset of authorized fields.</p>}
          {source.columns.length ? (
            source.columns.map((column) => (
              <span key={column.name}>
                {column.name} · {column.kind}
              </span>
            ))
          ) : (
            <p>No authorized fields.</p>
          )}
        </div>
      )}
    </div>
  )
}
export function ReportSourcesConnector(props: Props) {
  return (
    <ReportSourcesUI
      sourcesSlot={props.sources.map((source, index) => {
        const join = props.joins[index - 1]
        return (
          <div className="report-source" key={index}>
            <Relation source={source} index={index} props={props} />
            {join && (
              <Join
                sources={props.sources}
                join={join}
                index={index}
                change={(value) => props.join(index - 1, value)}
              />
            )}
          </div>
        )
      })}
      actionsSlot={
        <>
          <div className="report-actions">
            <button
              type="button"
              disabled={!props.confirmed || props.sources.length >= 3}
              onClick={props.add}
            >
              Add joined source
            </button>
            <button type="button" disabled={props.sources.length <= 1} onClick={props.remove}>
              Remove last source
            </button>
          </div>
          {props.joins.length > 0 && (
            <p className="report-warning">
              Join matches can multiply rows and totals. Review the relationship before previewing.
            </p>
          )}
        </>
      }
    />
  )
}
