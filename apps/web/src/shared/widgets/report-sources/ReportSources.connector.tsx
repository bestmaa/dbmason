import { useLocale } from '../../capabilities/locale/useLocale'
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
  const { t } = useLocale()
  const label = t('Join') + ' ' + (index + 1)
  const left = columnAt(sources, join.left)
  const right = columnAt(sources, join.right)
  return (
    <div className="report-card">
      <div className="read-pair">
        <label>
          {label} {t('kind')}
          <select
            aria-label={label + (' ' + t('kind'))}
            value={join.kind}
            onChange={(event) =>
              change({ ...join, kind: event.currentTarget.value as JoinDraft['kind'] })
            }
          >
            <option value="inner">{t('Inner join')}</option>
            <option value="left">{t('Left join')}</option>
          </select>
        </label>
        <label>
          {label} {t('left source')}
          <select
            aria-label={label + (' ' + t('left source'))}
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
                {t('Source')} {i + 1} · {item.schema}.{item.table}
              </option>
            ))}
          </select>
        </label>
        <label>
          {label} {t('left column')}
          <select
            aria-label={label + (' ' + t('left column'))}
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
            <option value="">{t('Select column')}</option>
            {joinColumns(sources[join.left.source]).map((column) => (
              <option key={column.name} value={column.name}>
                {column.name} · {t(column.kind)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {label} {t('right column')}
          <select
            aria-label={label + (' ' + t('right column'))}
            value={join.right.column}
            disabled={!left}
            onChange={(event) =>
              change({ ...join, right: { ...join.right, column: event.currentTarget.value } })
            }
          >
            <option value="">{t('Select column')}</option>
            {joinColumns(sources[index], left?.kind).map((column) => (
              <option key={column.name} value={column.name}>
                {column.name} · {t(column.kind)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <small>
        {t('Match equal values from the selected earlier source to source')} {index + 1}.
      </small>
    </div>
  )
}
function Relation({ source, index, props }: { source: SourceDraft; index: number; props: Props }) {
  const { t } = useLocale()
  const label = t('Source') + ' ' + (index + 1)
  return (
    <div className="report-card">
      <strong>{label}</strong>
      <div className="read-pair">
        <label>
          {label} {t('schema')}
          <input
            aria-label={label + (' ' + t('schema'))}
            value={source.schema}
            maxLength={64}
            onChange={(event) => props.edit(index, 'schema', event.currentTarget.value)}
            autoComplete="off"
          />
        </label>
        <label>
          {label} {t('table')}
          <input
            aria-label={label + (' ' + t('table'))}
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
          ? t('Loading authorized fields…')
          : t('Load source {n} fields', { n: index + 1 })}
      </button>
      {source.columns && (
        <div
          role="region"
          aria-label={label + (' ' + t('authorized fields'))}
          className="report-column-list"
        >
          {source.clipped && <p>{t('Showing a bounded subset of authorized fields.')}</p>}
          {source.columns.length ? (
            source.columns.map((column) => (
              <span key={column.name}>
                {column.name} · {t(column.kind)}
              </span>
            ))
          ) : (
            <p>{t('No authorized fields.')}</p>
          )}
        </div>
      )}
    </div>
  )
}
export function ReportSourcesConnector(props: Props) {
  const { t } = useLocale()
  return (
    <ReportSourcesUI
      sourcesLabel={t('Report sources')}
      heading={t('Sources and relationships')}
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
              {t('Add joined source')}
            </button>
            <button type="button" disabled={props.sources.length <= 1} onClick={props.remove}>
              {t('Remove last source')}
            </button>
          </div>
          {props.joins.length > 0 && (
            <p className="report-warning">
              {t(
                'Join matches can multiply rows and totals. Review the relationship before previewing.',
              )}
            </p>
          )}
        </>
      }
    />
  )
}
