import { ReaderConnector } from './slots/reader/Reader.connector'
import { LifecycleConnector } from './slots/lifecycle/Lifecycle.connector'
import { EditorConnector } from './slots/editor/Editor.connector'
import { ConnectionsUI } from './Connections.ui'
import { useConnections } from './useConnections'

type Props = { manage: boolean; canCreate: boolean; onBack: () => void }
type State = ReturnType<typeof useConnections>
export type EditorState = Pick<State, 'row' | 'modes' | 'busy' | 'preview' | 'show'>
function Templates({ state }: { state: State }) {
  const { row, names, copy, show, clearPassword } = state
  if (!row?.target) return null
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void copy(event.currentTarget, false)
      }}
      onChange={(event) => {
        if (event.target instanceof HTMLInputElement && event.target.name === 'password') return
        clearPassword(event.currentTarget)
      }}
    >
      <label>
        Standard login
        <select name="principal">
          {names.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      <label>
        Database
        <input name="database" required defaultValue={row.target.database} />
      </label>
      <label>
        Destination
        <select name="destination">
          <option value="internal">
            Internal · {row.target.host}:{row.target.port}
          </option>
          {row.external && (
            <option value="external">
              External · {row.external.host}:{row.external.port}
            </option>
          )}
        </select>
      </label>
      <label>
        Login password
        <input type="password" name="password" autoComplete="off" required />
      </label>
      <p>The password stays in this browser. A complete URL puts it on your clipboard.</p>
      <div className="server-actions">
        <button
          type="button"
          onClick={(event) => {
            if (event.currentTarget.form) void copy(event.currentTarget.form, true)
          }}
        >
          Copy template
        </button>
        <button type="submit">Copy URL once</button>
        <button type="button" onClick={() => show(row)}>
          Close
        </button>
      </div>
    </form>
  )
}

function Content({
  state,
  manage,
  canCreate,
}: {
  state: State
  manage: boolean
  canCreate: boolean
}) {
  const { row, view, draft, busy, show } = state
  if (view === 'read' && canCreate && row)
    return <ReaderConnector source={row} onBack={() => show(row)} />
  if (view === 'manage' && manage && row?.target)
    return (
      <LifecycleConnector row={row} busy={busy} setBusy={state.setBusy} onClose={() => show(row)} />
    )
  if (view === 'edit') return <EditorConnector state={state} manage={manage} />
  if (view === 'copy') return <Templates state={state} />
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
  if (!row) return <p>Select a connection to inspect it.</p>
  return (
    <>
      <p>{row.engine}</p>
      {row.target && (
        <p>
          {row.target.host}:{row.target.port} · {row.target.database} · {row.target.sslMode}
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
    </>
  )
}

export function ConnectionsConnector(props: Props) {
  const state = useConnections()
  const { rows, row, view, busy, show } = state
  const title =
    view === 'edit'
      ? row
        ? 'Edit connection'
        : 'Add connection'
      : view === 'review'
        ? 'Review changes'
        : view === 'copy'
          ? 'Connection URLs'
          : view === 'remove'
            ? 'Remove locally'
            : (row?.name ?? 'Connections')
  return (
    <ConnectionsUI
      title={title}
      message={state.message}
      busy={busy}
      canCreate={props.canCreate}
      onRefresh={state.refresh}
      onCreate={() => show(undefined, 'edit')}
      onBack={props.onBack}
      listSlot={
        <div className="server-list">
          {!busy && !rows.length && <p>No connections loaded.</p>}
          {rows.map((item) => (
            <button
              key={item.id}
              className={item.id === row?.id ? 'active' : ''}
              disabled={busy}
              onClick={() => show(item)}
            >
              {item.name}
              <span>{item.engine}</span>
            </button>
          ))}
          {state.truncated && <p>Showing the first 200 connections.</p>}
        </div>
      }
      detailSlot={
        <Content
          key={(row?.id ?? 'new') + view}
          state={state}
          manage={props.manage}
          canCreate={props.canCreate}
        />
      }
    />
  )
}
