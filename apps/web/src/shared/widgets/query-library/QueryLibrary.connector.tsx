import { useLocale } from '../../capabilities/locale/useLocale'
import { QueryLibraryUI } from './QueryLibrary.ui'
import { useQueryLibrary } from './useQueryLibrary'
import type { LibraryContext } from './queryLibrary.types'
import './queryLibrary.css'

type State = ReturnType<typeof useQueryLibrary>

function Save({ context, state }: { context: LibraryContext; state: State }) {
  const { t } = useLocale()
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
        {t('Query name')}
        <input
          name="name"
          defaultValue={linked?.name ?? ''}
          maxLength={80}
          required
          autoComplete="off"
        />
      </label>
      <label>
        {t('Saved query retention')}
        <input
          name="retentionDays"
          type="number"
          min="1"
          max="365"
          defaultValue={state.retentionDefault(linked)}
          placeholder={t('Until deleted')}
        />
      </label>
      <small>{t('Leave retention empty to keep until deleted, or choose 1–365 days.')}</small>
      <div className="query-actions">
        {linked && (
          <button type="submit" name="saveMode" value="update" disabled={disabled}>
            {t('Update saved query')}
          </button>
        )}
        <button type="submit" name="saveMode" value="new" disabled={disabled}>
          {linked ? t('Save as new') : t('Save query')}
        </button>
      </div>
      {!draft.confirmed && <p>{t('Choose Use target before saving this draft.')}</p>}
    </form>
  )
}

function History({ state }: { state: State }) {
  const { t } = useLocale()
  if (!state.settings) return null
  return (
    <section aria-label={t('Query history settings')} className="library-history-settings">
      <p>{state.settings.enabled ? t('History is enabled.') : t('History is off.')}</p>
      <label className="library-check">
        <input
          type="checkbox"
          checked={state.history.enabled}
          disabled={state.busy}
          onChange={(event) =>
            state.setHistory({ ...state.history, enabled: event.currentTarget.checked })
          }
        />
        {t('Record successful queries')}
      </label>
      <label>
        {t('History retention days')}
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
          {t('Apply history settings')}
        </button>
        <button type="button" disabled={state.busy} onClick={state.clearHistory}>
          {t('Clear history')}
        </button>
      </div>
    </section>
  )
}

function Listing({ context, state }: { context: LibraryContext; state: State }) {
  const { t, date } = useLocale()
  return (
    <section aria-label={state.kind === 'saved' ? t('Saved queries') : t('Query history')}>
      <div className="query-actions">
        <button
          type="button"
          aria-pressed={state.kind === 'saved'}
          disabled={state.busy}
          onClick={() => state.refresh('saved', 0)}
        >
          {t('Saved queries')}
        </button>
        <button
          type="button"
          aria-pressed={state.kind === 'history'}
          disabled={state.busy}
          onClick={() => state.refresh('history', 0)}
        >
          {t('Query history')}
        </button>
        <button type="button" disabled={state.busy} onClick={() => state.refresh()}>
          {t('Refresh library')}
        </button>
      </div>
      {!context.canOpen && <p>{t('Close a query tab to open another draft.')}</p>}
      {state.listing && !state.listing.items.length && (
        <p>
          {state.kind === 'saved' ? t('No saved queries.') : t('No query history.')}{' '}
          {t('Expired entries are removed.')}
        </p>
      )}
      <ul className="library-items">
        {state.listing?.items.map((entry) => (
          <li key={entry.id}>
            <strong>{entry.name}</strong>
            <span>{state.describeTarget(entry.target)}</span>
            <span>
              {t('Updated')}{' '}
              {date(entry.updatedAt * 1000, { dateStyle: 'short', timeStyle: 'medium' })} ·{' '}
              {entry.expiresAt === null
                ? t('Until deleted')
                : t('Expires {date}', {
                    date: date(entry.expiresAt * 1000, { dateStyle: 'short', timeStyle: 'medium' }),
                  })}
            </span>
            {entry.requiresRetarget && <p>{t('Saved target requires retargeting.')}</p>}
            <div className="query-actions">
              <button
                type="button"
                disabled={state.busy || !context.canOpen}
                onClick={() => state.open(entry)}
              >
                {t('Open')} {entry.name}
              </button>
              <button type="button" disabled={state.busy} onClick={() => state.remove(entry)}>
                {t('Delete')} {entry.name}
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
          {t('Previous library page')}
        </button>
        <button
          type="button"
          disabled={state.busy || !state.listing?.truncated || state.offset >= 100}
          onClick={() => state.refresh(state.kind, state.offset + 25)}
        >
          {t('Next library page')}
        </button>
      </div>
    </section>
  )
}

export function QueryLibraryConnector(context: LibraryContext) {
  const { t } = useLocale()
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
              {t('Opened draft ·')} {origin.name} · {state.describeTarget(origin.target)}
            </p>
            {draft.requiresRetarget && (
              <p>
                {t(
                  'Saved target requires retargeting. Select a target before running, and update or save as new to keep the new target.',
                )}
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
          {state.visible ? t('Close query library') : t('Query library')}
        </button>
      }
      panelSlot={
        state.visible ? (
          <section className="library-panel" aria-label={t('Private query library')}>
            <h3>{t('Private query library')}</h3>
            <p>
              {t(
                'Saved queries and optional history belong to your account. Opening a query loads a draft only.',
              )}
            </p>
            <Save key={formKey} context={context} state={state} />
            <History state={state} />
            <Listing context={context} state={state} />
            {state.busy && <p role="status">{t('Working…')}</p>}
            <p role="alert">{t(state.message)}</p>
          </section>
        ) : null
      }
    />
  )
}
