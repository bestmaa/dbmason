import { MysqlUI } from './Mysql.ui'
import type { useMysqlPermissions } from '../../hooks/usePermissions'
type State = ReturnType<typeof useMysqlPermissions>
type Report = NonNullable<State['report']>
function rights(text: string) {
  return (
    text
      .split(',')
      .filter((p) => p && p !== 'GRANT')
      .join(', ') || 'None'
  )
}
function Evidence({ report }: { report: Report }) {
  const t = report.target
  if (report.status === 'unknown')
    return (
      <p role="status">
        Unknown. Check the exact account, database, catalog access and inspection limits.
      </p>
    )
  const { account: a, database: d, objects: o } = report
  const broad = /[%_/]/.test(t.host)
  const roles = a.roles || a.mandatory || a.defaultRole
  const indirect = roles || a.proxy || a.restricted || a.dynamic || d.wildcard
  const any = o.anyTable || o.anyColumn || o.anyRoutine
  const preset = d.wildcard
    ? 'Unknown'
    : d.privileges.split(',').length === 18 && !d.grantable
      ? 'Developer · ALL PRIVILEGES'
      : d.privileges === 'SELECT,SHOW VIEW' && !d.grantable
        ? 'Read'
        : d.privileges === 'SELECT,INSERT,UPDATE,DELETE,SHOW VIEW' && !d.grantable
          ? 'Write'
          : d.privileges || d.grantable
            ? 'Custom'
            : any || indirect || a.global || a.delegates
              ? 'No database grant'
              : 'Connect · authentication only'
  const object = (name: string, grants: string, present: boolean) =>
    name ? rights(grants) : present ? 'Present · enter a name' : 'None'
  const option = (value: boolean) => (value ? 'Yes' : 'No')
  const tableGrant = o.table.split(',').includes('GRANT')
  const rows = [
    ['Global', rights(a.global), option(a.delegates)],
    ['Dynamic global', a.dynamic ? 'Present' : 'None', option(a.dynamicGrant)],
    [
      'Database · ' + t.database + '.*',
      d.wildcard ? 'Unknown' : rights(d.privileges),
      d.wildcard ? 'Unknown' : option(d.grantable),
    ],
    [
      t.table ? 'Table · ' + t.table : 'Table',
      object(t.table, o.table, o.anyTable),
      t.table ? option(tableGrant) : '—',
    ],
    [
      t.column ? 'Column · ' + t.column : 'Column',
      object(t.column, o.column, o.anyColumn),
      t.column ? option(tableGrant) : '—',
    ],
    [
      t.routine ? 'Routine · ' + t.routineType + ' ' + t.routine : 'Routine',
      object(t.routine, o.routine, o.anyRoutine),
      t.routine ? option(o.routine.split(',').includes('GRANT')) : '—',
    ],
    ['Proxy', a.proxy ? 'Can proxy' : 'None', option(a.proxyGrant)],
  ]
  return (
    <section className="pg-evidence mysql-evidence">
      <h4>
        Grant target ·{' '}
        <bdi>
          {t.user}@{t.host}
        </bdi>
      </h4>
      <p>
        Inspection session · <bdi>{a.inspector}</bdi>
      </p>
      {broad && (
        <p className="host-warning">
          Broad host. Check the network boundary and more specific host entries.
        </p>
      )}
      {d.wildcard && (
        <p className="host-warning">
          Wildcard or overlapping database patterns. The database grant is unknown.
        </p>
      )}
      {(a.locked || a.expired) && <p>Account locked or password expired.</p>}
      {a.restricted && <p>Partial revokes may limit global privileges.</p>}
      <p role="status">
        {indirect
          ? 'Effective access unknown. Direct evidence only.'
          : 'Direct grant snapshot. Authentication was not tested.'}
      </p>
      <h4>Database preset · {preset}</h4>
      <div className="read-grid">
        <table>
          <thead>
            <tr>
              <th>Scope</th>
              <th>Direct rights</th>
              <th>Grant option</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([scope, value, grant]) => (
              <tr key={scope}>
                <th scope="row">{scope}</th>
                <td>{value}</td>
                <td>{grant}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        {a.proxied ? 'Another account can proxy this identity. ' : ''}Column delegation uses the
        table grant option. Check broader grants separately.
      </p>
      <h4>Roles</h4>
      <p>
        {a.roles ? 'Granted roles present.' : 'No direct role grants.'}{' '}
        {a.defaultRole && 'Default role configured. '} {a.adminOption && 'Admin option present. '}
        {a.mandatory && 'Mandatory roles configured. '}
        {a.activateAll && 'All granted roles activate on login.'}
      </p>
      <p>
        {!a.same
          ? 'Active roles unknown for the selected account. The inspection session uses a different identity.'
          : a.sessionRoles
            ? 'Active roles in this session.'
            : 'No active roles in this session.'}
      </p>
    </section>
  )
}
export function MysqlConnector({ state, database }: { state: State; database: string }) {
  const { report, busy, error, clear, inspect } = state
  return (
    <MysqlUI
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
          <div className="read-pair">
            <label>
              MySQL user
              <input name="user" maxLength={32} required />
            </label>
            <label>
              Exact account host
              <input name="host" maxLength={255} required />
            </label>
            <label>
              Database
              <input name="database" defaultValue={database} maxLength={64} required />
            </label>
          </div>
          <div className="read-pair">
            <label>
              Table (optional)
              <input name="table" maxLength={64} />
            </label>
            <label>
              Column (optional)
              <input name="column" maxLength={64} />
            </label>
          </div>
          <div className="read-pair">
            <label>
              Routine (optional)
              <input name="routine" maxLength={64} />
            </label>
            <label>
              Routine type
              <select name="routineType">
                <option value="PROCEDURE">Procedure</option>
                <option value="FUNCTION">Function</option>
              </select>
            </label>
          </div>
          <button type="submit" disabled={busy}>
            {busy ? 'Checking privileges…' : report ? 'Refresh privileges' : 'Check privileges'}
          </button>
          {busy && (
            <button type="button" onClick={clear}>
              Cancel inspection
            </button>
          )}
        </form>
      }
      resultSlot={report && <Evidence report={report} />}
    />
  )
}
