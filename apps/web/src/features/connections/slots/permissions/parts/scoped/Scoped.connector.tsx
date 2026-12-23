import { ScopedUI } from './Scoped.ui'
import type { Scope, Delta } from '../../permissions.logic'
import type { useScoped } from '../../hooks/usePermissions'
type State = ReturnType<typeof useScoped>
const labels: Record<Scope, string> = {
  database: 'Database',
  schema: 'Schema',
  table: 'Table',
  sequence: 'Sequence',
  futureTables: 'Future tables',
  futureSequences: 'Future sequences',
}
const scopes = Object.keys(labels) as Scope[]
const titles = {
  noop: 'No changes needed',
  preview: 'Review changes',
  verified: 'Permissions verified',
  partial: 'Some steps remain outstanding',
  uncertain: 'Check live permissions before retrying',
}
function Field({
  label,
  value,
  update,
}: {
  label: string
  value: string
  update: (s: string) => void
}) {
  return (
    <label>
      {label}
      <input
        required
        maxLength={63}
        pattern="[A-Za-z0-9_]+"
        value={value}
        onChange={(e) => update(e.target.value)}
      />
    </label>
  )
}
function Step({ i, s, state }: { i: number; s: Delta; state: State }) {
  const { steps } = state.batch
  const change = (patch: Partial<Delta>) => state.change(i, patch)
  const options = state.choices[s.scope]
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
        {s.scope !== 'database' && (
          <Field label="Target schema" value={s.schema} update={(schema) => change({ schema })} />
        )}
        {['table', 'sequence'].includes(s.scope) && (
          <Field label="Object name" value={s.object} update={(object) => change({ object })} />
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
  const { result, batch, allow } = state
  if (!result) return null
  return (
    <section className="action-result" aria-label="PostgreSQL grant results">
      <h3 role="status">{titles[result.status]}</h3>
      <p>
        Role <bdi>{batch.user}</bdi> · Database <bdi>{batch.database}</bdi>
      </p>
      <ul>
        {result.rows.map((r, i) => {
          const s = batch.steps[i]
          if (!s) return null
          return (
            <li key={i}>
              <span>
                {i + 1}. {s.operation.toUpperCase()} {s.right} · {labels[s.scope]}{' '}
                <bdi>{[s.schema, s.object].filter(Boolean).join('.')}</bdi>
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
                  {r.public && ' · Also available to PUBLIC'}
                </small>
              </span>
              <strong>{r.outcome}</strong>
            </li>
          )
        })}
      </ul>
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
          <button
            type="button"
            disabled={state.busy || (result.create && !allow)}
            onClick={state.apply}
          >
            Apply reviewed changes
          </button>
        </>
      )}
    </section>
  )
}
export function ScopedConnector({ state }: { state: State }) {
  const { batch, edit, busy, single } = state
  return (
    <details className="action-check scoped-grants">
      <summary>Change PostgreSQL permissions</summary>
      <ScopedUI
        error={state.error}
        resultSlot={<Report state={state} />}
        formSlot={
          <form
            method="post"
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault()
              state.preview()
            }}
          >
            <fieldset disabled={busy}>
              <div className="read-pair">
                <Field label="Target role" value={batch.user} update={(user) => edit({ user })} />
                <Field
                  label="Target database"
                  value={batch.database}
                  update={(database) => edit({ database })}
                />
              </div>
              {batch.steps.map((s, i) => (
                <Step key={i} i={i} s={s} state={state} />
              ))}
              {single ? (
                <p className="host-warning">
                  Database CREATE lets this role create more schemas. Review this change on its own.
                </p>
              ) : (
                <button type="button" disabled={batch.steps.length >= 12} onClick={state.add}>
                  Add step
                </button>
              )}
              <button type="submit" disabled={single && batch.steps.length > 1}>
                {busy ? 'Checking permissions…' : 'Preview changes'}
              </button>
            </fieldset>
          </form>
        }
      />
    </details>
  )
}
