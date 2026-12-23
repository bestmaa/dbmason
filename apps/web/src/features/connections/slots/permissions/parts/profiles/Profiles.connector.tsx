import { ProfilesUI } from './Profiles.ui'
import type { useScoped } from '../../hooks/usePermissions'
type State = ReturnType<typeof useScoped>
function Details({ state }: { state: State }) {
  const { item, batch, fill, mysql, labels } = state
  const binding = batch.profile
  if (!item || !binding) return null
  const saved = item.key.startsWith('saved-')
  const scopes = [...new Set(item.rights.map(([scope]) => scope))]
  const ddl = item.kind === 'migration' || item.kind === 'maintainer'
  return (
    <div className="profile-detail">
      <strong>
        {item.kind.toUpperCase()} · v1 · {item.revision.slice(0, 12)}
      </strong>
      {!scopes.length ? (
        <p className="host-warning">
          {item.kind === 'connect'
            ? 'Authentication only. MySQL has no database CONNECT grant.'
            : 'Developer includes broad privileges. Use the existing preset workflow.'}
        </p>
      ) : (
        <>
          {saved && (
            <p>
              Saved template · Only the rights listed here will be added. The original preset stays
              unchanged.
            </p>
          )}
          <dl>
            {scopes.map((scope) => (
              <div key={scope}>
                <dt>
                  {labels[scope]}
                  {(scope === 'sequence' || scope.startsWith('future')) && ' · optional'}
                </dt>
                <dd>
                  {item.rights
                    .filter(([key]) => key === scope)
                    .map(([, right]) => right)
                    .join(', ')}
                </dd>
              </div>
            ))}
          </dl>
          {mysql && item.kind === 'migration' && (
            <p className="host-warning">
              Migration includes INSERT on all tables in this database.
            </p>
          )}
          {mysql ? (
            <p>
              MySQL has no separate namespace, object owner or creator defaults.{' '}
              {ddl
                ? 'These rights cover the entire database. DROP is excluded.'
                : 'Only the named table is included.'}
            </p>
          ) : (
            <>
              {ddl && (
                <p>
                  CREATE allows objects in this schema. It grants no database CREATE or ownership of
                  existing objects.{' '}
                  {item.kind === 'maintainer' && 'The maintainer needs existing database access.'}
                </p>
              )}
              {scopes.includes('schema') && (
                <label>
                  Profile schema
                  <input
                    required
                    pattern="[A-Za-z0-9_]+"
                    maxLength={63}
                    readOnly={saved}
                    value={binding.schema}
                    onChange={(e) => fill({ schema: e.target.value })}
                  />
                </label>
              )}
            </>
          )}
          {scopes.includes('table') && (
            <label>
              Profile table
              <input
                required
                pattern="[A-Za-z0-9_]+"
                maxLength={mysql ? 64 : 63}
                value={binding.table}
                onChange={(e) => fill({ table: e.target.value })}
              />
            </label>
          )}
          {scopes.includes('sequence') && (
            <label>
              Sequence (optional)
              <input
                pattern="[A-Za-z0-9_]+"
                maxLength={63}
                value={binding.sequence}
                onChange={(e) => fill({ sequence: e.target.value })}
              />
            </label>
          )}
          {scopes.includes('futureTables') && (
            <>
              <label>
                Future object creator (optional)
                <input
                  pattern="[A-Za-z0-9_]+"
                  maxLength={63}
                  value={binding.creator}
                  onChange={(e) => fill({ creator: e.target.value })}
                />
              </label>
              <p>
                Enter a creator to include all future tables and sequences they create in this
                schema. Leave blank for existing objects only.
              </p>
            </>
          )}
          {item.kind === 'runtime' && (
            <p>Check existing rights first. This profile does not revoke DDL or other access.</p>
          )}
        </>
      )}
    </div>
  )
}
export function ProfilesConnector({ state }: { state: State }) {
  const { item, menu, load, pick } = state
  return (
    <ProfilesUI
      truncated={menu?.truncated ?? false}
      menuSlot={
        <div className="profile-select">
          <button type="button" onClick={load}>
            {menu ? 'Refresh profiles' : 'Load access profiles'}
          </button>
          {menu && (
            <label>
              Access profile
              <select value={item?.key ?? ''} onChange={(e) => pick(e.target.value)}>
                <option value="">Custom steps</option>
                {menu.profiles.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.key.startsWith('saved-') ? 'Saved · ' + p.name + ' · ' + p.kind : p.name} ·
                    v1
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      }
      detailSlot={<Details state={state} />}
    />
  )
}
