import type { Saved } from '../../connections.logic'
import { DoctorUI } from './Doctor.ui'
import { useDoctor } from './useDoctor'
type State = ReturnType<typeof useDoctor>
function Results({ state }: { state: State }) {
  const { report } = state
  if (!report) return null
  return (
    <section className="doctor-report" aria-label="Connection report">
      <header>
        <strong>{report.heading}</strong>
        <button type="button" onClick={() => void state.copy()}>
          Copy redacted report
        </button>
      </header>
      <h3 role="status">{report.title}</h3>
      <p>{report.advice}</p>
      <ol>
        {report.rows.map(({ key, status, label, hint }) => (
          <li key={key}>
            <div>
              <span>{label}</span>
              <b data-status={status}>{status}</b>
            </div>
            {hint && hint !== report.advice && <small>{hint}</small>}
          </li>
        ))}
      </ol>
      <p>{report.scope}</p>
    </section>
  )
}
export function DoctorConnector({ row }: { row: Saved }) {
  const state = useDoctor(row)
  const pg = row.engine === 'postgresql'
  return (
    <details className="doctor">
      <summary>Connection doctor</summary>
      <DoctorUI
        busy={state.busy}
        message={state.message}
        error={state.error}
        resultSlot={<Results state={state} />}
        formSlot={
          <form
            method="post"
            autoComplete="off"
            onChange={state.clear}
            onSubmit={(e) => {
              e.preventDefault()
              void state.run(e.currentTarget)
            }}
          >
            <fieldset disabled={state.busy}>
              <label>
                Check as
                <select
                  name="mode"
                  value={state.application ? 'application' : 'saved'}
                  onChange={(e) => state.setApplication(e.target.value === 'application')}
                >
                  <option value="saved">Saved management login</option>
                  <option value="application">Application login</option>
                </select>
              </label>
              <label>
                Database to check
                <input
                  required
                  name="database"
                  maxLength={pg ? 63 : 64}
                  defaultValue={row.target?.database}
                />
              </label>
              {state.application && (
                <>
                  <label>
                    Application user
                    <input required name="user" maxLength={pg ? 63 : 32} autoComplete="off" />
                  </label>
                  <label>
                    Application password
                    <input
                      required
                      type="password"
                      autoComplete="new-password"
                      name="password"
                      maxLength={4096}
                    />
                  </label>
                </>
              )}
              {pg ? (
                <>
                  <label>
                    Schema to check
                    <input required name="schema" defaultValue="public" maxLength={63} />
                  </label>
                  <label>
                    Sequence to check (optional)
                    <input name="sequence" maxLength={63} />
                  </label>
                </>
              ) : (
                <label>
                  Expected account host
                  <input
                    name="host"
                    required
                    maxLength={255}
                    placeholder="Exact MySQL account host"
                  />
                </label>
              )}
            </fieldset>
            {state.application ? (
              <p>The password is used for this check only and cleared when submitted.</p>
            ) : (
              <p>Switch to the application login to check its own permissions.</p>
            )}
            {row.target?.sslMode !== 'verify-full' && (
              <p className="host-warning">
                This connection does not verify the certificate and hostname. Review the TLS
                settings before sending credentials.
              </p>
            )}
            <button type="submit" disabled={state.busy}>
              Run checks
            </button>
          </form>
        }
      />
    </details>
  )
}
