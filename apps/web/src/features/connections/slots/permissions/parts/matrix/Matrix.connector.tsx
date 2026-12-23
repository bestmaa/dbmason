import { MatrixUI } from './Matrix.ui'
import type { useMatrix } from '../../hooks/usePermissions'
import type { Comparison, Selection } from '../../../../connections.logic'
type State = ReturnType<typeof useMatrix>
type Props = { state: State; open: ((selection: Selection) => void) | undefined }
type Report = Props & { report: Comparison }
function Evidence({ report, state, open }: Report) {
  if (!state.selected) return null
  const [index, col] = state.selected
  const row = report.rows[index]
  const cell = row?.cells[col]
  if (!row || !cell) return null
  const { user, host } = row.identity
  const { operation, decision, missing, evidence } = cell
  const { database, schema, table, sequence } = report
  return (
    <section className="action-result" aria-label="Permission evidence">
      <h3 role="status">
        <span data-result={decision}>{decision}</span>
        {report.columns[col]?.[1]}
      </h3>
      <p>
        <bdi>{user}</bdi>
        {host && (
          <>
            {' '}
            @ <bdi>{host}</bdi>
          </>
        )}{' '}
        · {[database, schema, table, sequence].filter(Boolean).join(' / ')}
      </p>
      <p>{row.reason}</p>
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
      {open && (
        <button
          type="button"
          onClick={() => open({ user, host, operation, database, schema, table, sequence })}
        >
          Open single-action check
        </button>
      )}
    </section>
  )
}
function Results({ state, report, open }: Report) {
  const { page, selected, changePage, select } = state
  const start = page * 3
  const end = Math.min(report.rows.length, start + 3)
  if (state.stale)
    return <p role="status">Snapshot expired. Refresh the comparison to see current rights.</p>
  return (
    <section aria-label="Permission matrix" className="matrix-results">
      <div className="matrix-tools">
        <h3>Access by login</h3>
        <small>
          Read only · {start + 1}–{end} of {report.rows.length}
        </small>
      </div>
      <div className="matrix-scroll" tabIndex={0} role="region" aria-label="Account actions">
        <table>
          <thead>
            <tr>
              <th scope="col">Account</th>
              <th scope="col">Direct pattern</th>
              {report.columns.map(([id, title]) => (
                <th scope="col" key={id}>
                  {title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {report.rows.slice(start, end).map((row, i) => {
              const { user, host } = row.identity
              const when = new Date(row.observedAt)
              return (
                <tr key={start + i}>
                  <th scope="row">
                    <bdi>{user}</bdi>
                    {host && (
                      <>
                        {' '}
                        @ <bdi>{host}</bdi>
                      </>
                    )}
                    <time dateTime={when.toISOString()}>{when.toLocaleTimeString()}</time>
                  </th>
                  <td>
                    <strong>{row.profile}</strong>
                    <small>{row.reason}</small>
                  </td>
                  {row.cells.map((cell, j) => (
                    <td key={cell.operation}>
                      <button
                        type="button"
                        aria-pressed={selected?.[0] === start + i && selected[1] === j}
                        data-result={cell.decision}
                        aria-label={[user, host, report.columns[j]?.[1], cell.decision]
                          .filter(Boolean)
                          .join(' · ')}
                        onClick={() => select([start + i, j])}
                      >
                        {cell.decision}
                      </button>
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {report.rows.length > 3 && (
        <div className="matrix-tools">
          <button type="button" disabled={page === 0} onClick={() => changePage(page - 1)}>
            Previous logins
          </button>
          <button
            type="button"
            disabled={end === report.rows.length}
            onClick={() => changePage(page + 1)}
          >
            Next logins
          </button>
        </div>
      )}
      <Evidence state={state} report={report} open={open} />
      <small>
        These checks do not verify passwords or row visibility. No grant can be changed here.
      </small>
    </section>
  )
}
export function MatrixConnector({ state, open }: Props) {
  const { database, mysql, report, clear, inspect, busy, count, resize } = state
  return (
    <details className="action-check matrix">
      <summary>Compare permissions</summary>
      <MatrixUI
        hint={
          mysql
            ? 'Enter the exact account host for each login. A separate table grant can change the database pattern to Custom.'
            : 'Direct patterns cover only the named database, schema, table and optional sequence. Inherited rights are active now. SET ROLE only means a role change is required.'
        }
        error={state.error ? 'Comparison unavailable. ' + state.error : ''}
        formSlot={
          <form
            method="post"
            autoComplete="off"
            onChange={clear}
            onSubmit={(event) => {
              event.preventDefault()
              inspect(event.currentTarget)
            }}
          >
            <div className="read-pair">
              <label>
                Comparison database
                <input
                  name="database"
                  defaultValue={database}
                  maxLength={mysql ? 64 : 63}
                  required
                />
              </label>
              {!mysql && (
                <label>
                  Comparison schema
                  <input name="schema" defaultValue="public" maxLength={63} required />
                </label>
              )}
              <label>
                Comparison table
                <input name="table" maxLength={mysql ? 64 : 63} required />
              </label>
              {!mysql && (
                <label>
                  Comparison sequence (optional)
                  <input name="sequence" maxLength={63} />
                </label>
              )}
            </div>
            {Array.from({ length: count }, (_, i) => (
              <div key={i} className="read-pair">
                <label>
                  Login {i + 1}
                  <input name="user" required maxLength={mysql ? 32 : 63} />
                </label>
                {mysql && (
                  <label>
                    Host {i + 1}
                    <input name="host" required maxLength={255} />
                  </label>
                )}
              </div>
            ))}
            <div className="matrix-tools">
              <button type="button" disabled={count >= 8} onClick={() => resize(1)}>
                Add login
              </button>
              <button type="button" disabled={count <= 1} onClick={() => resize(-1)}>
                Remove last login
              </button>
            </div>
            <button type="submit" disabled={busy}>
              {busy ? 'Comparing…' : report ? 'Refresh comparison' : 'Compare logins'}
            </button>
            {busy && (
              <button type="button" onClick={clear}>
                Cancel comparison
              </button>
            )}
          </form>
        }
        resultsSlot={report && <Results state={state} report={report} open={open} />}
      />
    </details>
  )
}
