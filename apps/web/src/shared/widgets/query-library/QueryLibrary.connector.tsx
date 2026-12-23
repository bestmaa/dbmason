import { QueryLibraryUI } from './QueryLibrary.ui'
import { useQueryLibrary } from './useQueryLibrary'
import type { LibraryContext } from './queryLibrary.types'
import './queryLibrary.css'

type State = ReturnType<typeof useQueryLibrary>

function Save({ context, state }: { context: LibraryContext; state: State }) {
  const { draft } = context
  const linked = draft.origin?.kind === 'saved' ? draft.origin.metadata : undefined
  const disabled = state.busy || !draft.confirmed || !draft.sql.trim()
  return (
    <form
      className="library-save"
      onSubmit={(event) => {
        event.preventDefault()
        state.save(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter)
      }}
    >
      <label>
        Query name
        <input
          name="name"
          defaultValue={linked?.name ?? ''}
          maxLength={80}
          required
          autoComplete="off"
        />
      </label>
      <label>
        Saved query retention
        <input
          name="retentionDays"
          type="number"
          min="1"
          max="365"
          defaultValue={state.retentionDefault(linked)}
          placeholder="Until deleted"
        />
      </label>
      <small>Leave retention empty to keep until deleted, or choose 1–365 days.</small>
      <div className="query-actions">
        {linked && (
          <button type="submit" name="saveMode" value="update" disabled={disabled}>
            Update saved query
          </button>
        )}
        <button type="submit" name="saveMode" value="new" disabled={disabled}>
          {linked ? 'Save as new' : 'Save query'}
        </button>
      </div>
      {!draft.confirmed && <p>Choose Use target before saving this draft.</p>}
    </form>
  )
}

function History({ state }: { state: State }) {
  if (!state.settings) return null
  return (
    <section aria-label="Query history settings" className="library-history-settings">
      <p>{state.settings.enabled ? 'History is enabled.' : 'History is off.'}</p>
      <label className="library-check">
        <input
          type="checkbox"
          checked={state.history.enabled}
          disabled={state.busy}
          onChange={(event) =>
            state.setHistory({ ...state.history, enabled: event.currentTarget.checked })
          }
        />
        Record successful queries
      </label>
      <label>
        History retention days
        <input
          type="number"
          min="1"
          max="30"
          value={state.history.retentionDays}
          disabled={state.busy}
          onChange={(event) =>
            state.setHistory({ ...state.history, retentionDays: Number(event.currentTarget.value) })
          }
        />
      </label>
      <div className="query-actions">
        <button
          type="button"
          disabled={
            state.busy ||
            !Number.isInteger(state.history.retentionDays) ||
            state.history.retentionDays < 1 ||
            state.history.retentionDays > 30
          }
          onClick={state.applyHistory}
        >
          Apply history settings
        </button>
        <button type="button" disabled={state.busy} onClick={state.clearHistory}>
          Clear history
        </button>
      </div>
    </section>
  )
}

function Listing({ context, state }: { context: LibraryContext; state: State }) {
  return (
    <section aria-label={state.kind === 'saved' ? 'Saved queries' : 'Query history'}>
      <div className="query-actions">
        <button
          type="button"
          aria-pressed={state.kind === 'saved'}
          disabled={state.busy}
          onClick={() => state.refresh('saved', 0)}
        >
          Saved queries
        </button>
        <button
          type="button"
          aria-pressed={state.kind === 'history'}
          disabled={state.busy}
          onClick={() => state.refresh('history', 0)}
        >
          Query history
        </button>
        <button type="button" disabled={state.busy} onClick={() => state.refresh()}>
          Refresh library
        </button>
      </div>
      {!context.canOpen && <p>Close a query tab to open another draft.</p>}
      {state.listing && !state.listing.items.length && (
        <p>
          {state.kind === 'saved' ? 'No saved queries.' : 'No query history.'} Expired entries are
          removed.
        </p>
      )}
      <ul className="library-items">
        {state.listing?.items.map((entry) => (
          <li key={entry.id}>
            <strong>{entry.name}</strong>
            <span>{state.describeTarget(entry.target)}</span>
            <span>
              Updated {state.dateText(entry.updatedAt)} ·{' '}
              {entry.expiresAt === null
                ? 'Until deleted'
                : 'Expires ' + state.dateText(entry.expiresAt)}
            </span>
            {entry.requiresRetarget && <p>Saved target requires retargeting.</p>}
            <div className="query-actions">
              <button
                type="button"
                disabled={state.busy || !context.canOpen}
                onClick={() => state.open(entry)}
              >
                Open {entry.name}
              </button>
              <button type="button" disabled={state.busy} onClick={() => state.remove(entry)}>
                Delete {entry.name}
              </button>
            </div>
          </li>
        ))}
      </ul>
      <div className="query-actions">
        <button
          type="button"
          disabled={state.busy || state.offset === 0}
          onClick={() => state.refresh(state.kind, Math.max(0, state.offset - 25))}
        >
          Previous library page
        </button>
        <button
          type="button"
          disabled={state.busy || !state.listing?.truncated || state.offset >= 100}
          onClick={() => state.refresh(state.kind, state.offset + 25)}
        >
          Next library page
        </button>
      </div>
    </section>
  )
}

export function QueryLibraryConnector(context: LibraryContext) {
  const state = useQueryLibrary(context)
  const { draft } = context
  const origin = draft.origin?.metadata
  const formKey = [draft.id, origin?.id, origin?.version].join('/')
  return (
    <QueryLibraryUI
      originSlot={
        origin ? (
          <div className="library-origin">
            <p>
              Opened draft · {origin.name} · {state.describeTarget(origin.target)}
            </p>
            {draft.requiresRetarget && (
              <p>
                Saved target requires retargeting. Select a target before running, and update or
                save as new to keep the new target.
              </p>
            )}
          </div>
        ) : null
      }
      toggleSlot={
        <button
          type="button"
          aria-expanded={state.visible}
          onClick={state.visible ? state.close : state.show}
        >
          {state.visible ? 'Close query library' : 'Query library'}
        </button>
      }
      panelSlot={
        state.visible ? (
          <section className="library-panel" aria-label="Private query library">
            <h3>Private query library</h3>
            <p>
              Saved queries and optional history belong to your account. Opening a query loads a
              draft only.
            </p>
            <Save key={formKey} context={context} state={state} />
            <History state={state} />
            <Listing context={context} state={state} />
            {state.busy && <p role="status">Working…</p>}
            <p role="alert">{state.message}</p>
          </section>
        ) : null
      }
    />
  )
}
