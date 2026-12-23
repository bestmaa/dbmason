import { useLocale } from '../../../../shared/capabilities/locale/useLocale'
import { SchemasConnector } from './parts/schemas/Schemas.connector'
import { ProfilesConnector } from './parts/profiles/Profiles.connector'
import { ScopedFieldsConnector } from './parts/scoped-fields/ScopedFields.connector'
import { MatrixResultsConnector } from './parts/matrix-results/MatrixResults.connector'
import { ScopedConnector } from './parts/scoped/Scoped.connector'
import { GrantConnector } from './parts/grant/Grant.connector'
import { MatrixConnector } from './parts/matrix/Matrix.connector'
import { ActionConnector } from './parts/action/Action.connector'
import { MysqlConnector } from './parts/mysql/Mysql.connector'
import { PermissionsUI } from './Permissions.ui'
import type { Saved } from '../../connections.logic'
import { permissions, type Access } from '../../connections.logic'
import {
  useSchemas,
  useScoped,
  useGrantPlan,
  useAction,
  useMatrix,
  usePermissions,
  useMysqlPermissions,
  type Report,
} from './hooks/usePermissions'

const details = {
  complete: 'All requested scopes checked.',
  partial: 'Partial inventory. A missing or unsupported object has unknown privileges.',
  limit: 'Unknown. The inventory exceeded the membership, access list or time limit.',
  unavailable: 'Unknown. Could not verify the login, database or catalog visibility.',
}
const scopes = ['cluster', 'database', 'schema', 'relation', 'sequence'] as const
const owners = {
  owner: 'Owner',
  inherited: 'Inherited ownership',
  switch: 'Ownership after SET ROLE',
  none: '',
}
function Inventory({ report }: { report: Report }) {
  const { t } = useLocale()
  const { target, status, rights } = report
  return (
    <section className="pg-evidence">
      <p role="status">{t(details[status])}</p>
      {rights.length > 0 && (
        <>
          <h4>
            {t('Role ·')} <bdi>{target.role}</bdi>
          </h4>
          <p>
            {t(
              'Current privileges are checked separately. An insert can also require schema USAGE and sequence USAGE or UPDATE. Row policies can still restrict data.',
            )}
          </p>
          {scopes.map((scope) => {
            const name = scope === 'cluster' ? t('Role attributes') : target[scope]
            if (!name) return null
            const rows = rights.filter((row) => row.scope === scope)
            const owner = owners[rows[0]?.ownership ?? 'none']
            return (
              <section key={scope} aria-label={t('{scope} privileges', { scope: t(scope) })}>
                <h4>
                  <span>{t(scope)}</span> <bdi>{name}</bdi>
                  {owner && <small>{t(owner)}</small>}
                </h4>
                {rows.length ? (
                  <div className="read-grid">
                    <table>
                      <thead>
                        <tr>
                          <th>{t('Privilege')}</th>
                          <th>{t('Now')}</th>
                          <th>{t('Can grant')}</th>
                          <th>{t('Source')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r) => (
                          <tr key={r.privilege}>
                            <th scope="row">{r.privilege}</th>
                            <td>{r.effective ? <strong>{t('Yes')}</strong> : t('No')}</td>
                            <td>{r.grantable === null ? '—' : r.grantable ? t('Yes') : t('No')}</td>
                            <td>
                              {r.sources.map((source) => t(source)).join(' · ') ||
                                (r.effective ? t('Engine check') : '—')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p>{t('Unknown · No matching visible object.')}</p>
                )}
              </section>
            )
          })}
        </>
      )}
    </section>
  )
}
function Privileges({ row }: { row: Saved }) {
  const { t } = useLocale()
  const { busy, error, report, clear, inspect } = usePermissions(row)
  return (
    <section className="pg-privileges">
      <h3>{t('PostgreSQL privileges')}</h3>
      <p>
        {t(
          'Read the live catalog with the saved management login. No grants or roles will change.',
        )}
      </p>
      <p>
        {t(
          'Cluster CREATEDB allows database creation. Database CREATE allows new schemas. Schema CREATE allows new objects inside that schema.',
        )}
      </p>
      <form
        method="post"
        autoComplete="off"
        onChange={clear}
        onSubmit={(e) => {
          e.preventDefault()
          void inspect(e.currentTarget)
        }}
      >
        <div className="read-pair">
          <label>
            {t('PostgreSQL role')}
            <input name="role" maxLength={63} required />
          </label>
          <label>
            {t('Database')}
            <input name="database" defaultValue={row.target?.database} maxLength={63} required />
          </label>
          <label>
            {t('Schema')}
            <input name="schema" defaultValue="public" maxLength={63} required />
          </label>
        </div>
        <div className="read-pair">
          <label>
            {t('Relation (optional)')}
            <input name="relation" maxLength={63} />
          </label>
          <label>
            {t('Sequence (optional)')}
            <input name="sequence" maxLength={63} />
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
      {error && (
        <p role="alert">
          {t('Unknown.')} {t(error)}
        </p>
      )}
      {report && <Inventory report={report} />}
    </section>
  )
}
function Mysql({ row }: { row: Saved }) {
  const state = useMysqlPermissions(row)
  return <MysqlConnector state={state} database={row.target?.database ?? ''} />
}
function Schemas({ row }: { row: Saved }) {
  const state = useSchemas(row)
  return <SchemasConnector state={state} />
}
function Scoped({ row }: { row: Saved }) {
  const state = useScoped(row)
  return (
    <ScopedConnector
      state={state}
      profiles={<ProfilesConnector state={state} />}
      account={<ScopedFieldsConnector state={state} part="account" />}
      steps={<ScopedFieldsConnector state={state} part="steps" />}
    />
  )
}
export function PermissionsConnector(props: Access & { row: Saved; roles: string }) {
  const { t } = useLocale()
  const grants = useGrantPlan(props.row)
  const matrix = useMatrix(props.row)
  const action = useAction(props.row)
  const allowed = permissions(props.row, props)
  const describe = (value: boolean) => t(value ? 'Allowed' : 'Unavailable')
  return (
    <PermissionsUI
      copy={{
        heading: t('Workspace permissions'),
        roles: t('Application roles ·'),
        read: t('Restricted data and metadata'),
        manage: t('Manage databases and logins'),
        activity: t('Server activity'),
        description: t(
          'Database grants are checked separately for each login. Workspace access alone does not grant access to a table.',
        ),
      }}
      roles={props.roles}
      manage={describe(allowed.manage)}
      read={describe(allowed.read)}
      activity={describe(allowed.activity)}
      grantSlot={
        allowed.manage ? (
          <>
            {props.row.engine === 'postgresql' && (
              <Schemas key={props.row.id + props.row.revision + 'schemas'} row={props.row} />
            )}
            <GrantConnector state={grants} />
            <Scoped key={props.row.id + props.row.revision} row={props.row} />
          </>
        ) : null
      }
      matrixSlot={
        <MatrixConnector
          state={matrix}
          results={
            <MatrixResultsConnector state={matrix} open={allowed.read ? action.open : undefined} />
          }
        />
      }
      actionSlot={
        allowed.read ? (
          <ActionConnector state={action} database={props.row.target?.database ?? ''} />
        ) : null
      }
      inventorySlot={
        allowed.manage ? (
          props.row.engine === 'postgresql' ? (
            <Privileges row={props.row} />
          ) : (
            <Mysql row={props.row} />
          )
        ) : null
      }
    />
  )
}
