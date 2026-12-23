import { useLocale } from '../../../../../../shared/capabilities/locale/useLocale'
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
  const { t } = useLocale()
  const target = report.target
  if (report.status === 'unknown')
    return (
      <p role="status">
        {t('Unknown. Check the exact account, database, catalog access and inspection limits.')}
      </p>
    )
  const { account: a, database: d, objects: o } = report
  const broad = /[%_/]/.test(target.host)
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
    [t('Global'), rights(a.global), option(a.delegates)],
    [t('Dynamic global'), a.dynamic ? 'Present' : 'None', option(a.dynamicGrant)],
    [
      t('{kind} · {name}.*', { kind: t('Database'), name: target.database }),
      d.wildcard ? 'Unknown' : rights(d.privileges),
      d.wildcard ? 'Unknown' : option(d.grantable),
    ],
    [
      target.table ? t('{kind} · {name}', { kind: t('Table'), name: target.table }) : t('Table'),
      object(target.table, o.table, o.anyTable),
      target.table ? option(tableGrant) : '—',
    ],
    [
      target.column
        ? t('{kind} · {name}', { kind: t('Column'), name: target.column })
        : t('Column'),
      object(target.column, o.column, o.anyColumn),
      target.column ? option(tableGrant) : '—',
    ],
    [
      target.routine
        ? t('{kind} · {type} {name}', {
            kind: t('Routine'),
            type: target.routineType,
            name: target.routine,
          })
        : t('Routine'),
      object(target.routine, o.routine, o.anyRoutine),
      target.routine ? option(o.routine.split(',').includes('GRANT')) : '—',
    ],
    [t('Proxy'), a.proxy ? 'Can proxy' : 'None', option(a.proxyGrant)],
  ] as const
  return (
    <section className="pg-evidence mysql-evidence">
      <h4>
        {t('Grant target ·')}{' '}
        <bdi>
          {target.user}@{target.host}
        </bdi>
      </h4>
      <p>
        {t('Inspection session ·')} <bdi>{a.inspector}</bdi>
      </p>
      {broad && (
        <p className="host-warning">
          {t('Broad host. Check the network boundary and more specific host entries.')}
        </p>
      )}
      {d.wildcard && (
        <p className="host-warning">
          {t('Wildcard or overlapping database patterns. The database grant is unknown.')}
        </p>
      )}
      {(a.locked || a.expired) && <p>{t('Account locked or password expired.')}</p>}
      {a.restricted && <p>{t('Partial revokes may limit global privileges.')}</p>}
      <p role="status">
        {indirect
          ? t('Effective access unknown. Direct evidence only.')
          : t('Direct grant snapshot. Authentication was not tested.')}
      </p>
      <h4>
        {t('Database preset ·')} {t(preset)}
      </h4>
      <div className="read-grid">
        <table>
          <thead>
            <tr>
              <th>{t('Scope')}</th>
              <th>{t('Direct rights')}</th>
              <th>{t('Grant option')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([scope, value, grant]) => (
              <tr key={scope}>
                <th scope="row">{scope}</th>
                <td>{t(value)}</td>
                <td>{t(grant)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        {a.proxied ? t('Another account can proxy this identity.') + ' ' : ''}
        {t('Column delegation uses the table grant option. Check broader grants separately.')}
      </p>
      <h4>{t('Roles')}</h4>
      <p>
        {a.roles ? t('Granted roles present.') : t('No direct role grants.')}{' '}
        {a.defaultRole && t('Default role configured.') + ' '}{' '}
        {a.adminOption && t('Admin option present.') + ' '}
        {a.mandatory && t('Mandatory roles configured.') + ' '}
        {a.activateAll && t('All granted roles activate on login.')}
      </p>
      <p>
        {!a.same
          ? t(
              'Active roles unknown for the selected account. The inspection session uses a different identity.',
            )
          : a.sessionRoles
            ? t('Active roles in this session.')
            : t('No active roles in this session.')}
      </p>
    </section>
  )
}
export function MysqlConnector({ state, database }: { state: State; database: string }) {
  const { t } = useLocale()
  const { report, busy, error, clear, inspect } = state
  return (
    <MysqlUI
      copy={{
        heading: t('MySQL privileges'),
        description: t(
          'Inspection only. Enter the exact user and account host stored on the server. The saved login reads the grant tables.',
        ),
        preset: t(
          'Connect means authentication only. Developer grants ALL PRIVILEGES on one database. A database and a schema are the same scope in MySQL.',
        ),
      }}
      error={error ? t('Unknown.') + ' ' + t(error) : ''}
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
              {t('MySQL user')}
              <input name="user" maxLength={32} required />
            </label>
            <label>
              {t('Exact account host')}
              <input name="host" maxLength={255} required />
            </label>
            <label>
              {t('Database')}
              <input name="database" defaultValue={database} maxLength={64} required />
            </label>
          </div>
          <div className="read-pair">
            <label>
              {t('Table (optional)')}
              <input name="table" maxLength={64} />
            </label>
            <label>
              {t('Column (optional)')}
              <input name="column" maxLength={64} />
            </label>
          </div>
          <div className="read-pair">
            <label>
              {t('Routine (optional)')}
              <input name="routine" maxLength={64} />
            </label>
            <label>
              {t('Routine type')}
              <select name="routineType">
                <option value="PROCEDURE">{t('Procedure')}</option>
                <option value="FUNCTION">{t('Function')}</option>
              </select>
            </label>
          </div>
          <button type="submit" disabled={busy}>
            {busy
              ? t('Checking privileges…')
              : report
                ? t('Refresh privileges')
                : t('Check privileges')}
          </button>
          {busy && (
            <button type="button" onClick={clear}>
              {t('Cancel inspection')}
            </button>
          )}
        </form>
      }
      resultSlot={report && <Evidence report={report} />}
    />
  )
}
