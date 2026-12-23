import { useLocale } from '../../capabilities/locale/useLocale'
import { SqlCompletionUI } from './SqlCompletion.ui'

type Snapshot = { entries: { schema: string; table: string; column: string }[]; truncated: boolean }
type Props = {
  mysql: boolean
  schema: string
  search: string
  suggestions: Snapshot | null
  canLoad: boolean
  loading: boolean
  edit: (field: 'schema' | 'search', value: string) => void
  load: () => void
  cancel: () => void
  insert: (text: string) => void
}
function Suggestions({ snapshot, insert }: { snapshot: Snapshot; insert: Props['insert'] }) {
  const { t } = useLocale()
  const groups = new Map<string, string[]>()
  for (const { schema, table, column } of snapshot.entries) {
    const name = schema + '.' + table
    const existing = groups.get(name) ?? []
    existing.push(column)
    groups.set(name, existing)
  }
  return (
    <section className="query-suggestions" role="region" aria-label={t('Permitted suggestions')}>
      <p>{t('Permitted suggestions · Refresh after access changes.')}</p>
      {snapshot.truncated && <p>{t('Suggestions limited. Narrow the relation search.')}</p>}
      {!groups.size && <p>{t('No permitted fields found.')}</p>}
      {[...groups].map(([name, columns]) => (
        <div className="query-suggestion" key={name}>
          <button type="button" onClick={() => insert(name)}>
            {name}
          </button>
          <div>
            {columns.map((column) => (
              <button key={column} type="button" onClick={() => insert(column)}>
                {column}
              </button>
            ))}
          </div>
        </div>
      ))}
    </section>
  )
}
export function SqlCompletionConnector(props: Props) {
  const { t } = useLocale()
  return (
    <SqlCompletionUI
      fieldsSlot={
        <div className="read-pair">
          {!props.mysql && (
            <label>
              {t('Completion schema')}
              <input
                value={props.schema}
                onChange={(event) => props.edit('schema', event.currentTarget.value)}
                maxLength={64}
                autoComplete="off"
              />
            </label>
          )}
          <label>
            {t('Find relations')}
            <input
              value={props.search}
              onChange={(event) => props.edit('search', event.currentTarget.value)}
              maxLength={128}
              autoComplete="off"
            />
          </label>
        </div>
      }
      actionsSlot={
        <div className="query-actions">
          <button type="button" disabled={!props.canLoad} onClick={props.load}>
            {t('Load suggestions')}
          </button>
          {props.loading && (
            <button type="button" onClick={props.cancel}>
              {t('Cancel suggestions')}
            </button>
          )}
        </div>
      }
      suggestionsSlot={
        props.suggestions ? (
          <Suggestions snapshot={props.suggestions} insert={props.insert} />
        ) : null
      }
    />
  )
}
