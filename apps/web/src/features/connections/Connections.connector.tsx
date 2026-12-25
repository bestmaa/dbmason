import { DoctorConnector } from './slots/doctor/Doctor.connector'
import { ChangesConnector } from './slots/changes/Changes.connector'
import { TemplatesConnector } from './slots/templates/Templates.connector'
import { ActivityConnector } from './slots/activity/Activity.connector'
import { ExplorerConnector } from './slots/explorer/Explorer.connector'
import { LocationsConnector } from './slots/locations/Locations.connector'
import { ContextConnector } from './slots/context/Context.connector'
import { PermissionsConnector } from './slots/permissions/Permissions.connector'
import { ReaderConnector } from './slots/reader/Reader.connector'
import { LifecycleConnector } from './slots/lifecycle/Lifecycle.connector'
import { EditorConnector } from './slots/editor/Editor.connector'
import { ReviewConnector } from './slots/review/Review.connector'
import { NavigationConnector } from './slots/navigation/Navigation.connector'
import { ConnectionsUI } from './Connections.ui'
import { useConnections } from './hooks/useConnections'
import { useLocale, type Translate } from '../../shared/capabilities/locale/useLocale'

type Props = {
  account: string
  actor: (signal: AbortSignal) => Promise<boolean>
  roles: string
  manage: boolean
  canCreate: boolean
  canExport: boolean
  onBack: () => void
}
type State = ReturnType<typeof useConnections>
export type EditorState = Pick<State, 'row' | 'modes' | 'busy' | 'preview' | 'show'>
export type TemplateState = Pick<State, 'row' | 'names' | 'copy' | 'show' | 'clearPassword'>
function Content({ state, app, t }: { state: State; app: Props; t: Translate }) {
  const { manage, read: canCreate } = state.access
  const { roles, actor, canExport } = app
  const { row, view, draft, busy, show } = state
  if (row && view === 'activity' && row.capabilities.activity)
    return <ActivityConnector row={row} />
  if (row && view === 'permissions')
    return <PermissionsConnector roles={roles} row={row} manage={manage} canCreate={canCreate} />
  if ((view === 'read' || view === 'structure' || view === 'relationships') && canCreate && row)
    return (
      <ReaderConnector
        initial={view === 'read' ? 'catalog' : view}
        actor={actor}
        identify={state.setReader}
        source={row}
        canExport={canExport}
        context={state.readerContext}
        onBack={() => show(row)}
      />
    )
  if (view === 'manage' && manage && row?.target)
    return (
      <LifecycleConnector row={row} busy={busy} setBusy={state.setBusy} onClose={() => show(row)} />
    )
  if (view === 'edit') return <EditorConnector state={state} manage={manage} />
  if (view === 'copy') return <TemplatesConnector state={state} />
  if (view === 'remove')
    return (
      <>
        <p>
          {t(
            'Remove {name} and its saved credentials from this workspace? The remote databases and logins will remain in place.',
            { name: row?.name ?? '' },
          )}
        </p>
        <div className="server-actions">
          <button disabled={busy} onClick={state.forget}>
            {t('Confirm removal')}
          </button>
          <button disabled={busy} onClick={() => show(row)}>
            {t('Cancel')}
          </button>
        </div>
      </>
    )
  if (view === 'review' && draft)
    return (
      <ReviewConnector
        row={row}
        draft={draft}
        busy={busy}
        replacing={state.replacing}
        commit={state.commit}
        cancel={() => show(row)}
      />
    )
  if (!row) return <p>{t('Choose a saved server to see its workspace and available actions.')}</p>
  return (
    <>
      {!canCreate && (
        <p>
          {t(
            'View workspace permissions or check server activity. Your role does not allow data reads.',
          )}
        </p>
      )}
      {row.target && (
        <p>
          {t('Management endpoint')} · {row.target.host}:{row.target.port} · {row.target.sslMode}
        </p>
      )}
      <div className="server-actions">
        {canCreate && (
          <button disabled={busy} onClick={() => show(row, 'read')}>
            {t('Read data')}
          </button>
        )}
        {canCreate && (
          <button disabled={busy} onClick={state.verify}>
            {t('Check login')}
          </button>
        )}
        {manage && row.target && (
          <>
            <button disabled={busy} onClick={() => show(row, 'manage')}>
              {t('Databases and logins')}
            </button>
            <button disabled={busy} onClick={() => show(row, 'edit')}>
              {t('Edit connection')}
            </button>
            <button disabled={busy} onClick={state.templates}>
              {t('Connection URLs')}
            </button>
            <button disabled={busy} onClick={() => show(row, 'remove')}>
              {t('Remove locally')}
            </button>
          </>
        )}
      </div>
      {manage && row.target && <DoctorConnector key={row.id + row.revision} row={row} />}
      {manage && row.engine === 'postgresql' && row.target?.sslMode === 'verify-full' && (
        <ChangesConnector key={'changes-' + row.id + row.revision} row={row} />
      )}
      {manage && (
        <details className="revision">
          <summary>{t('Environment configuration')}</summary>
          <p>{t('Use this revision in DBMASON_ENVIRONMENTS for the current saved settings.')}</p>
          <code>{row.revision}</code>
        </details>
      )}
    </>
  )
}

export function ConnectionsConnector(props: Props) {
  const state = useConnections(props)
  const { t } = useLocale()
  const { rows, row, view, busy, show } = state
  const { action, current } = state
  const audit =
    /^Completion record missing for request ([a-f0-9]{32})\. Check the audit trail and live state before another change\.$/u.exec(
      state.message,
    )
  return (
    <ConnectionsUI
      title={row ? (action === row.name ? row.name : row.name + ' · ' + t(action)) : t(action)}
      message={
        audit
          ? t(
              'Completion record missing for request {id}. Check the audit trail and live state before another change.',
              { id: audit[1]! },
            )
          : t(state.message)
      }
      busy={busy}
      copy={{ account: t('My account'), working: t('Working…') }}
      onBack={props.onBack}
      account={props.account + ' · ' + props.roles}
      navigationToggleSlot={
        <button
          id="navigation-toggle"
          className="navigation-toggle"
          aria-controls="saved-servers"
          aria-expanded={state.drawer.open}
          onClick={state.drawer.show}
        >
          {t('Open navigation')}
        </button>
      }
      navigationSlot={
        <NavigationConnector
          rows={rows}
          row={row}
          busy={busy}
          canCreate={props.canCreate}
          open={state.drawer.open}
          onCreate={() => show(undefined, 'edit')}
          onRefresh={state.refresh}
          onSelect={state.select}
          onClose={() => state.drawer.close()}
          onKeyDown={state.drawer.onKeyDown}
          listSlot={
            <>
              <ExplorerConnector
                {...props}
                rows={rows}
                row={row}
                busy={busy}
                truncated={state.truncated}
                select={state.select}
              />
              {props.canCreate && (
                <LocationsConnector
                  rows={rows}
                  activity={state.position.activity}
                  unavailable={busy}
                  onOpen={(location) => {
                    const opened = state.openLocation(location)
                    if (opened) state.drawer.close(false)
                    return opened
                  }}
                />
              )}
            </>
          }
        />
      }
      contextSlot={
        row ? (
          <ContextConnector
            {...props}
            row={row}
            view={view}
            reader={state.reader}
            path={state.position.path}
            busy={busy}
            select={state.select}
          />
        ) : null
      }
      detailSlot={
        <div
          role={row ? 'tabpanel' : undefined}
          id="workspace-panel"
          aria-labelledby={current ? 'tab-' + current : undefined}
          tabIndex={row ? 0 : undefined}
        >
          <Content
            key={JSON.stringify([row?.id, row?.revision, view, state.position.epoch])}
            state={state}
            app={props}
            t={t}
          />
        </div>
      }
    />
  )
}
