import { DoctorConnector } from './slots/doctor/Doctor.connector'
import { TemplatesConnector } from './slots/templates/Templates.connector'
import { ActivityConnector } from './slots/activity/Activity.connector'
import { ExplorerConnector } from './slots/explorer/Explorer.connector'
import { LocationsConnector } from './slots/locations/Locations.connector'
import { ContextConnector } from './slots/context/Context.connector'
import { PermissionsConnector } from './slots/permissions/Permissions.connector'
import { ReaderConnector } from './slots/reader/Reader.connector'
import { LifecycleConnector } from './slots/lifecycle/Lifecycle.connector'
import { EditorConnector } from './slots/editor/Editor.connector'
import { ConnectionsUI } from './Connections.ui'
import { useConnections } from './useConnections'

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
function Content({ state, app }: { state: State; app: Props }) {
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
          Remove {row?.name} and its saved credentials from this workspace? The remote databases and
          logins will remain in place.
        </p>
        <div className="server-actions">
          <button disabled={busy} onClick={state.forget}>
            Confirm removal
          </button>
          <button disabled={busy} onClick={() => show(row)}>
            Cancel
          </button>
        </div>
      </>
    )
  if (view === 'review' && draft) {
    const labels = [
      ['Name', row?.name, draft.name],
      ['Engine', row?.engine, draft.engine],
      ['Host', row?.target?.host, draft.target.host],
      ['Port', row?.target?.port, draft.target.port],
      ['TLS', row?.target?.sslMode, draft.target.sslMode],
      ['Database', row?.target?.database, draft.target.database],
      ['Management user', row?.target?.username, draft.target.username],
      ['Password', row ? 'Saved' : null, state.replacing ? 'Replace' : 'Keep saved'],
      ['External host', row?.external?.host, draft.external?.host],
      ['External port', row?.external?.port, draft.external?.port],
      ['External TLS', row?.external?.sslMode, draft.external?.sslMode],
    ]
    return (
      <>
        <table>
          <thead>
            <tr>
              <th>Setting</th>
              <th>Before</th>
              <th>After</th>
            </tr>
          </thead>
          <tbody>
            {labels.map(([label, before, after]) => (
              <tr key={label}>
                <th>{label}</th>
                <td>{before ?? '—'}</td>
                <td>{after ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>Verify the proposed login before saving. The external address is for templates only.</p>
        <div className="server-actions">
          <button className="selected" disabled={busy} onClick={state.commit}>
            Verify and save
          </button>
          <button disabled={busy} onClick={() => show(row)}>
            Cancel
          </button>
        </div>
      </>
    )
  }
  if (!row) return <p>Choose a saved server to see its workspace and available actions.</p>
  return (
    <>
      {!canCreate && (
        <p>
          View workspace permissions or check server activity. Your role does not allow data reads.
        </p>
      )}
      {row.target && (
        <p>
          Management endpoint · {row.target.host}:{row.target.port} · {row.target.sslMode}
        </p>
      )}
      <div className="server-actions">
        {canCreate && (
          <button disabled={busy} onClick={() => show(row, 'read')}>
            Read data
          </button>
        )}
        {canCreate && (
          <button disabled={busy} onClick={state.verify}>
            Check login
          </button>
        )}
        {manage && row.target && (
          <>
            <button disabled={busy} onClick={() => show(row, 'manage')}>
              Databases and logins
            </button>
            <button disabled={busy} onClick={() => show(row, 'edit')}>
              Edit connection
            </button>
            <button disabled={busy} onClick={state.templates}>
              Connection URLs
            </button>
            <button disabled={busy} onClick={() => show(row, 'remove')}>
              Remove locally
            </button>
          </>
        )}
      </div>
      {manage && row.target && <DoctorConnector key={row.id + row.revision} row={row} />}
      {manage && (
        <details className="revision">
          <summary>Environment configuration</summary>
          <p>Use this revision in DBMASON_ENVIRONMENTS for the current saved settings.</p>
          <code>{row.revision}</code>
        </details>
      )}
    </>
  )
}

export function ConnectionsConnector(props: Props) {
  const state = useConnections(props)
  const { rows, row, view, busy, show } = state
  const { action, current, engineLabel } = state
  return (
    <ConnectionsUI
      title={row && action !== row.name ? row.name + ' · ' + action : action}
      message={state.message}
      busy={busy}
      canCreate={props.canCreate}
      onRefresh={state.refresh}
      onCreate={() => show(undefined, 'edit')}
      onBack={props.onBack}
      account={props.account + ' · ' + props.roles}
      selectorSlot={
        <label>
          Connection
          <select
            disabled={busy || !rows.length}
            value={row?.id ?? ''}
            onChange={(e) => state.select(e.currentTarget.value)}
          >
            <option value="" disabled>
              Select a server
            </option>
            {rows.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} · {engineLabel(item)} · {state.environmentLabel(item.environment)}
              </option>
            ))}
          </select>
        </label>
      }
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
              onOpen={state.openLocation}
            />
          )}
        </>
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
          />
        </div>
      }
    />
  )
}
