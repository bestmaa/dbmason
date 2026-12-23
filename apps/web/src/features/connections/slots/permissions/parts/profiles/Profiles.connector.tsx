import { useLocale } from '../../../../../../shared/capabilities/locale/useLocale'
import { ProfilesUI } from './Profiles.ui'
import type { useScoped } from '../../hooks/usePermissions'
type State = ReturnType<typeof useScoped>
function Details({ state }: { state: State }) {
  const { t } = useLocale()
  const { item, batch, fill, mysql, labels } = state
  const binding = batch.profile
  if (!item || !binding) return null
  const saved = item.key.startsWith('saved-')
  const scopes = [...new Set(item.rights.map(([scope]) => scope))]
  const ddl = item.kind === 'migration' || item.kind === 'maintainer'
  return (
    <div className="profile-detail">
      <strong>
        {t(item.kind.toUpperCase())} · v1 · {item.revision.slice(0, 12)}
      </strong>
      {!scopes.length ? (
        <p className="host-warning">
          {item.kind === 'connect'
            ? t('Authentication only. MySQL has no database CONNECT grant.')
            : t('Developer includes broad privileges. Use the existing preset workflow.')}
        </p>
      ) : (
        <>
          {saved && (
            <p>
              {t(
                'Saved template · Only the rights listed here will be added. The original preset stays unchanged.',
              )}
            </p>
          )}
          <dl>
            {scopes.map((scope) => (
              <div key={scope}>
                <dt>
                  {t(labels[scope])}
                  {(scope === 'sequence' || scope.startsWith('future')) && ' · ' + t('optional')}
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
              {t('Migration includes INSERT on all tables in this database.')}
            </p>
          )}
          {mysql ? (
            <p>
              {t('MySQL has no separate namespace, object owner or creator defaults.')}{' '}
              {ddl
                ? t('These rights cover the entire database. DROP is excluded.')
                : t('Only the named table is included.')}
            </p>
          ) : (
            <>
              {ddl && (
                <p>
                  {t(
                    'CREATE allows objects in this schema. It grants no database CREATE or ownership of existing objects.',
                  )}{' '}
                  {item.kind === 'maintainer' &&
                    t('The maintainer needs existing database access.')}
                </p>
              )}
              {scopes.includes('schema') && (
                <label>
                  {t('Profile schema')}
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
              {t('Profile table')}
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
              {t('Sequence (optional)')}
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
                {t('Future object creator (optional)')}
                <input
                  pattern="[A-Za-z0-9_]+"
                  maxLength={63}
                  value={binding.creator}
                  onChange={(e) => fill({ creator: e.target.value })}
                />
              </label>
              <p>
                {t(
                  'Enter a creator to include all future tables and sequences they create in this schema. Leave blank for existing objects only.',
                )}
              </p>
            </>
          )}
          {item.kind === 'runtime' && (
            <p>
              {t('Check existing rights first. This profile does not revoke DDL or other access.')}
            </p>
          )}
        </>
      )}
    </div>
  )
}
export function ProfilesConnector({ state }: { state: State }) {
  const { t } = useLocale()
  const { item, menu, load, pick } = state
  return (
    <ProfilesUI
      copy={{ truncated: t('Only the first 64 saved profiles are listed.') }}
      truncated={menu?.truncated ?? false}
      menuSlot={
        <div className="profile-select">
          <button type="button" onClick={load}>
            {menu ? t('Refresh profiles') : t('Load access profiles')}
          </button>
          {menu && (
            <label>
              {t('Access profile')}
              <select value={item?.key ?? ''} onChange={(e) => pick(e.target.value)}>
                <option value="">{t('Custom steps')}</option>
                {menu.profiles.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.key.startsWith('saved-')
                      ? t('Saved ·') + ' ' + p.name + ' · ' + t(p.kind)
                      : t(p.name)}{' '}
                    · v1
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
