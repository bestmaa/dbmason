import { lazy, Suspense } from 'react'
import type { RefCallback } from 'react'
import type { ReaderTarget, Source } from '../../reader.logic'
import { SqlCompletionConnector } from '../../../../../../shared/widgets/sql-completion/SqlCompletion.connector'
import { QueryResultConnector } from '../../../../../../shared/widgets/query-result/QueryResult.connector'
import { QueryUI } from './Query.ui'
import { useQuery } from './hooks/useQuery'
import './query.css'

type Props = {
  source: Source
  seed: ReaderTarget
  onTarget: (target: ReaderTarget, confirmed: boolean) => void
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
      Query {tab.id} · {state.targetLabel(tab.target, tab.confirmed)}
      {tab.phase !== 'idle' ? ' · Working' : ''}
    </button>
  ))
}

function Target({ state }: { state: State }) {
  const { tab, mysql, editTarget, canConfirm, confirm, targetLabel, attachPassword } = state
  const { target, confirmed } = tab
  return (
    <fieldset className="query-target">
      <div className="read-pair">
        <label>
          Database
          <input
            name="database"
            value={target.database}
            onChange={(event) => editTarget('database', event.currentTarget.value)}
            required
            autoComplete="off"
          />
        </label>
        <label>
          Database login
          <input
            name="user"
            value={target.user}
            onChange={(event) => editTarget('user', event.currentTarget.value)}
            required
            autoComplete="off"
          />
        </label>
        {mysql && (
          <label>
            Account host
            <input
              name="host"
              value={target.host}
              onChange={(event) => editTarget('host', event.currentTarget.value)}
              required
              autoComplete="off"
            />
          </label>
        )}
      </div>
      <div className="query-actions">
        <button type="button" disabled={!canConfirm} onClick={confirm}>
          Use target
        </button>
        <span>
          {confirmed ? 'Selected target · ' : ''}
          {targetLabel(target, confirmed)}
        </span>
      </div>
      <label>
        Temporary password
        <input
          ref={attachPassword}
          name="password"
          type="password"
          autoComplete="off"
          maxLength={4096}
          required
        />
      </label>
    </fieldset>
  )
}

export function QueryConnector({ source, seed, onTarget }: Props) {
  const state = useQuery(source, seed, onTarget)
  const editor = { value: state.tab.sql, onEdit: state.editSql, inputRef: state.attachEditor }
  const running = state.tab.phase === 'running' || state.tab.phase === 'cancelling'
  return (
    <QueryUI
      activeTab={'sql-tab-' + state.active}
      tabsSlot={<Tabs state={state} />}
      actionsSlot={
        <div className="query-actions">
          <button type="button" disabled={!state.canAdd} onClick={state.add}>
            New query tab
          </button>
          <button type="button" disabled={!state.canClose} onClick={state.close}>
            Close query tab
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
            <Target state={state} />
            <Suspense fallback={<PlainEditor {...editor} />}>
              <Editor {...editor} />
            </Suspense>
            <small>
              One SELECT. Optional integer equality filter, ORDER BY, LIMIT and OFFSET. At most 200
              rows.
            </small>
            <div className="query-actions">
              <button type="button" onClick={() => state.format()}>
                Format SQL
              </button>
              <label className="query-limit">
                Row limit
                <input
                  value={state.tab.limit}
                  onChange={(event) => state.setLimit(event.currentTarget.value)}
                  type="number"
                  min="1"
                  max="200"
                />
              </label>
              <button type="button" onClick={() => state.format(true)}>
                Apply row limit
              </button>
            </div>
            <div className="query-actions">
              {running ? (
                <button
                  type="button"
                  disabled={state.tab.phase === 'cancelling'}
                  onClick={state.cancel}
                >
                  {state.tab.phase === 'cancelling' ? 'Cancelling query…' : 'Cancel query'}
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={
                    !state.tab.confirmed || state.tab.phase !== 'idle' || !state.tab.sql.trim()
                  }
                >
                  Run query
                </button>
              )}
              <button
                type="button"
                disabled={!state.tab.result || state.tab.phase !== 'idle'}
                onClick={state.clearResults}
              >
                Clear results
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
          <p role="alert">{state.tab.message}</p>
          <QueryResultConnector
            result={state.tab.result}
            partial={running}
            elapsed={state.tab.elapsed}
          />
        </>
      }
    />
  )
}
