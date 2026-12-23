import { useLocale } from '../../../../../../shared/capabilities/locale/useLocale'
import { lazy, Suspense } from 'react'
import type { RefCallback } from 'react'
import type { ReaderTarget, Source } from '../../reader.logic'
import { SqlCompletionConnector } from '../../../../../../shared/widgets/sql-completion/SqlCompletion.connector'
import { QueryResultConnector } from '../../../../../../shared/widgets/query-result/QueryResult.connector'
import { QueryTargetConnector } from '../../../../../../shared/widgets/query-target/QueryTarget.connector'
import { QueryLibraryConnector } from '../../../../../../shared/widgets/query-library/QueryLibrary.connector'
import { QueryUI } from './Query.ui'
import { useQuery } from './hooks/useQuery'
import './query.css'

type Props = {
  source: Source
  seed: ReaderTarget
  onTarget: (target: ReaderTarget, confirmed: boolean) => void
  onActivity: () => void
}
type State = ReturnType<typeof useQuery>
type EditorProps = {
  value: string
  onEdit: (value: string) => void
  inputRef: RefCallback<HTMLTextAreaElement>
}

function PlainEditor({ value, onEdit, inputRef }: EditorProps) {
  return (
    <label>
      SQL
      <textarea
        ref={inputRef}
        name="sql"
        rows={6}
        value={value}
        onChange={(event) => onEdit(event.currentTarget.value)}
        maxLength={32768}
        spellCheck={false}
        required
      />
    </label>
  )
}
const Editor = lazy(() =>
  import('../../../../../../shared/widgets/sql-editor/SqlEditor.connector')
    .then((module) => ({ default: module.SqlEditorConnector }))
    .catch(() => ({ default: PlainEditor })),
)

function Tabs({ state }: { state: State }) {
  const { t } = useLocale()
  return state.tabs.map((tab, index) => (
    <button
      key={tab.id}
      type="button"
      role="tab"
      id={'sql-tab-' + tab.id}
      aria-controls="sql-panel"
      aria-selected={state.active === tab.id}
      tabIndex={state.active === tab.id ? 0 : -1}
      onClick={() => state.select(tab.id)}
      onKeyDown={(event) => {
        const key = event.key
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) return
        event.preventDefault()
        const count = state.tabs.length
        const next =
          key === 'Home'
            ? 0
            : key === 'End'
              ? count - 1
              : (index + (key === 'ArrowLeft' ? -1 : 1) + count) % count
        const item = state.tabs[next]
        if (!item) return
        state.select(item.id)
        document.getElementById('sql-tab-' + item.id)?.focus()
      }}
    >
      {t('Query')} {tab.id} · {state.targetLabel(tab.target, tab.confirmed, t)}
      {tab.phase !== 'idle' ? ' ' + t('· Working') : ''}
    </button>
  ))
}

export function QueryConnector({ source, seed, onTarget, onActivity }: Props) {
  const { t } = useLocale()
  const state = useQuery(source, seed, onTarget, onActivity)
  const editor = { value: state.tab.sql, onEdit: state.editSql, inputRef: state.attachEditor }
  const running = state.tab.phase === 'running' || state.tab.phase === 'cancelling'
  return (
    <QueryUI
      editorLabel={t('Read-only SQL editor')}
      tabsLabel={t('SQL queries')}
      activeTab={'sql-tab-' + state.active}
      tabsSlot={<Tabs state={state} />}
      actionsSlot={
        <div className="query-actions">
          <button type="button" disabled={!state.canAdd} onClick={state.add}>
            {t('New query tab')}
          </button>
          <button type="button" disabled={!state.canClose} onClick={state.close}>
            {t('Close query tab')}
          </button>
        </div>
      }
      panelSlot={
        <>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              state.start('query')
            }}
          >
            <QueryTargetConnector
              target={state.tab.target}
              mysql={state.mysql}
              canConfirm={state.canConfirm}
              confirmed={state.tab.confirmed}
              label={state.targetLabel(state.tab.target, state.tab.confirmed, t)}
              edit={state.editTarget}
              confirm={state.confirm}
              attachPassword={state.attachPassword}
            />
            <Suspense fallback={<PlainEditor {...editor} />}>
              <Editor {...editor} />
            </Suspense>
            <small>
              {t(
                'One SELECT. Optional integer equality filter, ORDER BY, LIMIT and OFFSET. At most 200 rows.',
              )}
            </small>
            <div className="query-actions">
              <button type="button" onClick={() => state.format()}>
                {t('Format SQL')}
              </button>
              <label className="query-limit">
                {t('Row limit')}
                <input
                  value={state.tab.limit}
                  onChange={(event) => state.setLimit(event.currentTarget.value)}
                  type="number"
                  min="1"
                  max="200"
                />
              </label>
              <button type="button" onClick={() => state.format(true)}>
                {t('Apply row limit')}
              </button>
            </div>
            <div className="query-actions">
              {running ? (
                <button
                  type="button"
                  disabled={state.tab.phase === 'cancelling'}
                  onClick={state.cancel}
                >
                  {state.tab.phase === 'cancelling' ? t('Cancelling query…') : t('Cancel query')}
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={
                    !state.tab.confirmed || state.tab.phase !== 'idle' || !state.tab.sql.trim()
                  }
                >
                  {t('Run query')}
                </button>
              )}
              <button
                type="button"
                disabled={!state.tab.result || state.tab.phase !== 'idle'}
                onClick={state.clearResults}
              >
                {t('Clear results')}
              </button>
            </div>
            <SqlCompletionConnector
              mysql={state.mysql}
              schema={state.tab.schema}
              search={state.tab.search}
              suggestions={state.tab.suggestions}
              canLoad={
                state.tab.confirmed &&
                state.tab.phase === 'idle' &&
                Boolean(state.mysql || state.tab.schema)
              }
              loading={state.tab.phase === 'loading'}
              edit={state.editCompletion}
              load={() => state.start('completion')}
              cancel={state.cancel}
              insert={state.insert}
            />
          </form>
          <p role="alert">{t(state.tab.message)}</p>
          <QueryResultConnector
            result={state.tab.result}
            partial={running}
            elapsed={state.tab.elapsed}
          />
          <QueryLibraryConnector
            draft={state.library}
            canOpen={state.canAdd}
            onOpen={state.openLibrary}
            onSaved={state.savedLibrary}
          />
        </>
      }
    />
  )
}
