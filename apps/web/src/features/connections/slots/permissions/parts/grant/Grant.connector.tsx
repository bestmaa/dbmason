import { GrantUI } from './Grant.ui'
import type { GrantPlan } from '../../permissions.logic'
import type { useGrantPlan } from '../../hooks/usePermissions'
type State = ReturnType<typeof useGrantPlan>
function Review({ plan, state }: { plan: GrantPlan; state: State }) {
  const { user, host, database, schema, table, right, operation } = plan.change
  const headings = {
    preview: 'Proposed change',
    validated: 'Plan rechecked · No changes applied',
    noop: 'No changes needed',
  }
  const rows = [
    ['Current direct rights', plan.current],
    ['Add', plan.added],
    ['Remove', plan.removed],
    ['Preserve', plan.preserved],
    [host ? 'Database rights' : 'PUBLIC table rights', plan.broader],
    ['Dependencies to check', plan.dependencies],
  ] as const
  return (
    <section className="action-result" aria-label="Grant review">
      <h3 role="status">{headings[plan.status]}</h3>
      <p>
        <strong>
          {operation.toUpperCase()} {right}
        </strong>{' '}
        · <bdi>{user}</bdi>
        {host && (
          <>
            {' '}
            @ <bdi>{host}</bdi>
          </>
        )}
      </p>
      <p>
        <bdi>{[database, schema, table].filter(Boolean).join(' / ')}</bdi>
      </p>
      <p>{plan.reason}</p>
      <ul>
        {rows.map(([label, values]) => (
          <li key={label}>
            <span>{label}</span>
            <strong>{values.join(', ') || 'None'}</strong>
          </li>
        ))}
      </ul>
      {plan.warnings.map((note) => (
        <p className="host-warning" key={note}>
          {note}
        </p>
      ))}
      {plan.proof && (
        <>
          <p>This preview expires in two minutes and can be checked once.</p>
          <button type="button" disabled={state.busy} onClick={state.validate}>
            Recheck plan
          </button>
        </>
      )}
    </section>
  )
}
export function GrantConnector({ state }: { state: State }) {
  const { mysql, database, clear, submit, plan, busy, error } = state
  return (
    <details className="action-check">
      <summary>Preview a table grant</summary>
      <GrantUI
        error={error}
        formSlot={
          <form
            method="post"
            autoComplete="off"
            onChange={clear}
            onSubmit={(event) => {
              event.preventDefault()
              submit(event.currentTarget)
            }}
          >
            <div className="read-pair">
              <label>
                Grant target login
                <input name="user" required maxLength={mysql ? 32 : 63} />
              </label>
              {mysql && (
                <label>
                  Grant target host
                  <input name="host" required maxLength={255} />
                </label>
              )}
              <label>
                Grant database
                <input
                  name="database"
                  required
                  maxLength={mysql ? 64 : 63}
                  defaultValue={database}
                />
              </label>
            </div>
            <div className="read-pair">
              {!mysql && (
                <label>
                  Grant schema
                  <input name="schema" required maxLength={63} defaultValue="public" />
                </label>
              )}
              <label>
                Grant table
                <input name="table" required maxLength={mysql ? 64 : 63} />
              </label>
            </div>
            <small>Use letters, numbers and underscores for account and object names.</small>
            <div className="read-pair">
              <label>
                Grant operation
                <select name="operation">
                  <option value="grant">Grant</option>
                  <option value="revoke">Revoke</option>
                </select>
              </label>
              <label>
                Table privilege
                <select name="right">
                  {['SELECT', 'INSERT', 'UPDATE', 'DELETE'].map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </label>
            </div>
            <button type="submit" disabled={busy}>
              {busy ? 'Reading permissions…' : 'Preview grant plan'}
            </button>
            {(busy || plan) && (
              <button type="button" onClick={clear}>
                Discard preview
              </button>
            )}
          </form>
        }
        resultSlot={plan && <Review plan={plan} state={state} />}
      />
    </details>
  )
}
