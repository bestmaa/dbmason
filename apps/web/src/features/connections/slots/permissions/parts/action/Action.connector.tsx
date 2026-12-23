import { ActionUI } from './Action.ui'
import type { useAction } from '../../hooks/usePermissions'
type State = ReturnType<typeof useAction>
function Decision({ report, title }: { report: NonNullable<State['report']>; title: string }) {
  const { decision, observedAt, identity, path, evidence, missing, application } = report
  const when = new Date(observedAt)
  return (
    <section className="action-result" aria-label="Action result">
      <p className="eyebrow">Engine decision</p>
      <h3 role="status">
        <span data-result={decision}>{decision}</span> {title}
      </h3>
      <p>
        <bdi>
          {identity.user}
          {identity.host ? '@' + identity.host : ''}
        </bdi>{' '}
        ·{' '}
        {path.map((part, i) => (
          <bdi key={i}>
            {i ? ' / ' : ''}
            {part}
          </bdi>
        ))}
      </p>
      <p>
        Observed <time dateTime={when.toISOString()}>{when.toLocaleString()}</time>
      </p>
      <ul>
        {evidence.map(({ requirement, met, source }) => (
          <li key={requirement}>
            <span>
              {requirement}
              <small>{source}</small>
            </span>
            <strong>{met === null ? 'Unknown' : met ? 'Met' : 'Missing'}</strong>
          </li>
        ))}
      </ul>
      {missing.length > 0 && <p>Missing · {missing.join(', ')}</p>}
      {decision === 'Unknown' && <p>Stop here until all required privileges can be verified.</p>}
      <p>
        DBMason · Inspection allowed · Management {application.manage ? 'available' : 'unavailable'}
      </p>
      <small>This check grants no access and authorizes no changes.</small>
    </section>
  )
}
export function ActionConnector({ state, database }: { state: State; database: string }) {
  const { operation, choices, setOperation, report, busy, clear, inspect, mysql, error } = state
  const title = choices.find(([id]) => id === operation)?.[1] ?? operation
  return (
    <details open={Boolean(state.prefill)} key={state.version} className="action-check">
      <summary>Check one action</summary>
      <ActionUI
        error={error ? 'Unknown. ' + error : ''}
        formSlot={
          <form
            method="post"
            autoComplete="off"
            onChange={clear}
            onSubmit={(event) => {
              event.preventDefault()
              void inspect(event.currentTarget)
            }}
          >
            <label>
              Database action
              <select
                name="operation"
                autoFocus={Boolean(state.prefill)}
                value={operation}
                onChange={(e) => setOperation(e.currentTarget.value)}
              >
                {choices.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <div className="read-pair">
              <label>
                Target login
                <input
                  name="user"
                  defaultValue={state.prefill?.user}
                  required
                  maxLength={mysql ? 32 : 63}
                />
              </label>
              {mysql && (
                <label>
                  Target host
                  <input
                    name="host"
                    defaultValue={state.prefill?.host ?? ''}
                    maxLength={255}
                    required
                  />
                </label>
              )}
              <label>
                Target database
                <input
                  name="database"
                  defaultValue={state.prefill?.database ?? database}
                  maxLength={mysql ? 64 : 63}
                  required
                />
              </label>
            </div>
            {(state.schema || state.table || state.sequence) && (
              <div className="read-pair">
                {state.schema && (
                  <label>
                    Target schema
                    <input
                      name="schema"
                      defaultValue={state.prefill?.schema || 'public'}
                      required
                      maxLength={63}
                    />
                  </label>
                )}
                {state.table && (
                  <label>
                    Target table
                    <input
                      name="table"
                      defaultValue={state.prefill?.table}
                      maxLength={mysql ? 64 : 63}
                      required
                    />
                  </label>
                )}
                {state.sequence && (
                  <label>
                    Target sequence
                    <input
                      name="sequence"
                      defaultValue={state.prefill?.sequence}
                      maxLength={63}
                      required
                    />
                  </label>
                )}
              </div>
            )}
            {mysql && (
              <small>
                Use the exact account host. A different host match can change the result.
              </small>
            )}
            {state.sequence && (
              <small>
                Enter the exact sequence used by the application. The check does not call it.
              </small>
            )}
            <button type="submit" disabled={busy}>
              {busy ? 'Checking…' : report ? 'Refresh decision' : 'Check action'}
            </button>
            {busy && (
              <button type="button" onClick={clear}>
                Cancel check
              </button>
            )}
          </form>
        }
        resultSlot={report && <Decision report={report} title={title} />}
      />
    </details>
  )
}
