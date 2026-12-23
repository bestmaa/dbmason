import type { ReactNode } from 'react'
import { ScopedUI } from './Scoped.ui'
import type { Delta } from '../../permissions.logic'
import type { useScoped } from '../../hooks/usePermissions'
type State = ReturnType<typeof useScoped>
interface FieldProps {
  label: string
  limit?: number
  host?: boolean
  value: string
  update: (s: string) => void
}
function Field({ label, value, update, host, limit = 63 }: FieldProps) {
  return (
    <label>
      {label}
      <input
        required
        maxLength={limit}
        pattern={host ? '%|[a-z0-9.:\\-]+' : '[A-Za-z0-9_]+'}
        value={value}
        onChange={(e) => update(e.target.value)}
      />
    </label>
  )
}
function Step({ i, s, state }: { i: number; s: Delta; state: State }) {
  const { steps } = state.batch
  const change = (patch: Partial<Delta>) => state.change(i, patch)
  const { scopes, labels, mysql } = state
  const options = state.options(s.scope)
  return (
    <fieldset>
      <legend>Step {i + 1}</legend>
      <div className="read-pair">
        <label>
          Permission scope
          <select
            value={s.scope}
            onChange={(e) => state.scope(i, scopes[e.target.selectedIndex] ?? s.scope)}
          >
            {scopes.map((scope) => (
              <option key={scope} value={scope}>
                {labels[scope]}
              </option>
            ))}
          </select>
        </label>
        {!mysql && s.scope !== 'database' && (
          <Field label="Target schema" value={s.schema} update={(schema) => change({ schema })} />
        )}
        {['table', 'sequence', 'column', 'procedure', 'function'].includes(s.scope) && (
          <Field
            limit={mysql ? 64 : 63}
            label={s.scope === 'column' ? 'Table name' : 'Object name'}
            value={s.object}
            update={(object) => change({ object })}
          />
        )}
        {s.scope === 'column' && (
          <Field
            limit={64}
            label="Column name"
            value={s.column}
            update={(column) => change({ column })}
          />
        )}
        {s.scope.startsWith('future') && (
          <Field
            label="Object creator"
            value={s.creator}
            update={(creator) => change({ creator })}
          />
        )}
      </div>
      <div className="read-pair">
        <label>
          Change type
          <select
            value={s.operation}
            onChange={(e) => change({ operation: e.target.value === 'grant' ? 'grant' : 'revoke' })}
          >
            <option value="grant">Grant</option>
            <option value="revoke">Revoke</option>
          </select>
        </label>
        <label>
          Direct privilege
          <select
            value={s.right}
            onChange={(e) => change({ right: options[e.target.selectedIndex] ?? s.right })}
          >
            {options.map((right) => (
              <option key={right}>{right}</option>
            ))}
          </select>
        </label>
      </div>
      {steps.length > 1 && (
        <button type="button" onClick={() => state.remove(i)}>
          Remove step {i + 1}
        </button>
      )}
    </fieldset>
  )
}
function Report({ state }: { state: State }) {
  const { result, batch, allow, labels, mysql } = state
  if (!result) return null
  return (
    <section
      className="action-result"
      aria-label={mysql ? 'MySQL grant results' : 'PostgreSQL grant results'}
    >
      <h3 role="status">{state.title}</h3>
      {state.item && (
        <p>
          Profile · {state.item.kind} · v1 · {state.item.revision.slice(0, 12)}
        </p>
      )}
      <p>
        {mysql ? 'Account' : 'Role'}{' '}
        <bdi>
          {batch.user}
          {mysql && '@' + batch.host}
        </bdi>{' '}
        · Database <bdi>{batch.database}</bdi>
      </p>
      <ul>
        {result.rows.map((r, i) => {
          const s = batch.steps[i]
          if (!s) return null
          return (
            <li key={i}>
              <span>
                {i + 1}. {s.operation.toUpperCase()} {s.right} · {labels[s.scope]}{' '}
                <bdi>{[s.schema, s.object, s.column].filter(Boolean).join('.')}</bdi>
                {s.creator && (
                  <>
                    {' '}
                    · Creator <bdi>{s.creator}</bdi>
                  </>
                )}
                <small>
                  {r.direct === null
                    ? 'Direct right unknown'
                    : r.direct
                      ? 'Direct right present'
                      : 'Direct right absent'}
                  {'public' in r && r.public && ' · Also available to PUBLIC'}
                  {'broader' in r && r.broader && ' · Also granted at a wider scope'}
                </small>
              </span>
              <strong>{r.outcome}</strong>
            </li>
          )
        })}
      </ul>
      {mysql && result.status === 'partial' && (
        <p>Changes stopped. Preview again to review the remaining steps.</p>
      )}
      {result.proof && (
        <>
          <p>Confirm once within two minutes. Other direct rights stay unchanged.</p>
          {result.create && (
            <label className="host-warning">
              <input
                type="checkbox"
                checked={allow}
                onChange={(e) => state.acknowledge(e.target.checked)}
              />
              I confirm this role may create more schemas in this database.
            </label>
          )}
          <button type="button" disabled={state.blocked} onClick={state.apply}>
            Apply reviewed changes
          </button>
        </>
      )}
    </section>
  )
}
export function ScopedConnector({ state, profiles }: { state: State; profiles: ReactNode }) {
  const { batch, edit, busy, single, mysql } = state
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    state.preview()
  }
  return (
    <details className="action-check scoped-grants">
      <summary>Change {mysql ? 'MySQL' : 'PostgreSQL'} permissions</summary>
      <ScopedUI
        mysql={mysql}
        error={state.error}
        resultSlot={<Report state={state} />}
        formSlot={
          <form method="post" autoComplete="off" onSubmit={submit}>
            <fieldset disabled={busy}>
              <div className="read-pair">
                <Field
                  limit={mysql ? 32 : 63}
                  label={mysql ? 'Account user' : 'Target role'}
                  value={batch.user}
                  update={(user) => edit({ user })}
                />
                <Field
                  limit={mysql ? 64 : 63}
                  label="Target database"
                  value={batch.database}
                  update={(database) => edit({ database })}
                />
              </div>
              {mysql && (
                <Field
                  host
                  limit={255}
                  label="Account host"
                  value={batch.host}
                  update={(host) => edit({ host })}
                />
              )}
              {mysql && batch.host === '%' && (
                <p className="host-warning">
                  The % account may match remote clients. Verify the host before applying.
                </p>
              )}
              {profiles}
              {!state.item && batch.steps.map((s, i) => <Step key={i} i={i} s={s} state={state} />)}
              {state.item ? null : single ? (
                <p className="host-warning">
                  Database CREATE lets this role create more schemas. Review this change on its own.
                </p>
              ) : (
                <button type="button" disabled={batch.steps.length >= 12} onClick={state.add}>
                  Add step
                </button>
              )}
              <button type="submit" disabled={state.invalid}>
                {busy ? 'Checking permissions…' : 'Preview changes'}
              </button>
            </fieldset>
          </form>
        }
      />
    </details>
  )
}
