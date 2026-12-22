import { LifecycleUI } from './Lifecycle.ui'
import { useLifecycle } from './useLifecycle'
import type { Saved, Change } from '../../connections.logic'

type Props = { row: Saved; busy: boolean; setBusy: (value: boolean) => void; onClose: () => void }
const choices: Record<Change['kind'], string> = {
  createDatabase: 'Create database',
  createLogin: 'Create login',
  enable: 'Enable login',
  disable: 'Disable login',
  rotate: 'Rotate password',
  dropLogin: 'Remove login',
}
type State = ReturnType<typeof useLifecycle>
function Fields({ state, pg, busy }: { state: State; pg: boolean; busy: boolean }) {
  const database = state.kind === 'createDatabase'
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        state.review(event.currentTarget)
      }}
    >
      <label>
        Operation
        <select
          value={state.kind}
          disabled={busy}
          onChange={(event) => state.setKind(event.target.value as Change['kind'])}
        >
          {Object.entries(choices).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        {database ? 'Database name' : pg ? 'Role name' : 'User name'}
        <input
          name="name"
          key={state.kind}
          required
          disabled={busy}
          maxLength={pg ? 63 : database ? 64 : 32}
          autoComplete="off"
        />
      </label>
      {pg && database && (
        <label>
          Owner role (optional)
          <input name="owner" disabled={busy} />
        </label>
      )}
      {pg && state.kind === 'createLogin' && (
        <label>
          Grant CONNECT on databases (comma-separated, optional)
          <input name="connect" disabled={busy} />
        </label>
      )}
      {!pg && !database && (
        <label>
          Exact account host
          <input required name="host" disabled={busy} placeholder="localhost" />
        </label>
      )}
      <button disabled={busy}>Preview operation</button>
    </form>
  )
}
function Stage({ state, props }: { state: State; props: Props }) {
  const { result } = state
  if (!result)
    return <Fields state={state} pg={props.row.engine === 'postgresql'} busy={props.busy} />
  if (result.status === 'verified')
    return (
      <>
        <p role="status">Change verified on the server.</p>
        {result.oneTimePassword && (
          <>
            <p>Save this password now. Leaving this screen clears it.</p>
            <code className="once">{result.oneTimePassword}</code>
          </>
        )}
        <button onClick={state.reset}>Done</button>
      </>
    )
  if (result.status === 'blocked')
    return (
      <>
        <h2>Removal blocked by dependencies</h2>
        <ul>
          {result.dependencies.slice(0, 100).map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        {result.dependencies.length > 100 && <p>Showing the first 100 dependencies.</p>}
        <button onClick={state.reset}>Review another target</button>
      </>
    )
  const { kind, name, host, owner, connect } = result.change
  return (
    <>
      <h2>{choices[kind]}</h2>
      <p>
        Target{' '}
        <strong>
          {name}
          {host ? '@' + host : ''}
        </strong>
      </p>
      {kind === 'createDatabase' && props.row.engine === 'postgresql' && (
        <p>Owner · {owner ?? props.row.target?.username}</p>
      )}
      {host === '%' && (
        <p role="alert">This account permits connections from any matching network address.</p>
      )}
      {kind === 'createLogin' && (
        <p>
          {connect.length
            ? 'Grant CONNECT on ' + connect.join(', ')
            : 'No additional grants. Existing server defaults may allow access.'}
        </p>
      )}
      {kind === 'dropLogin' && (
        <p>Removing this login cannot be undone. Check the target before confirming.</p>
      )}
      <div className="server-actions">
        <button disabled={props.busy} className="selected" onClick={state.apply}>
          Confirm operation
        </button>
        <button disabled={props.busy} onClick={state.reset}>
          Cancel
        </button>
      </div>
    </>
  )
}
export function LifecycleConnector(props: Props) {
  const state = useLifecycle(props.row, props.setBusy)
  const { engine, target } = props.row
  if (!target) return null
  return (
    <LifecycleUI
      target={
        (engine === 'mysql' ? 'MySQL' : 'PostgreSQL') +
        ' · ' +
        target.username +
        ' at ' +
        target.host +
        ':' +
        target.port +
        ' / ' +
        target.database
      }
      message={state.message}
      busy={props.busy}
      onClose={props.onClose}
      stageSlot={<Stage state={state} props={props} />}
    />
  )
}
