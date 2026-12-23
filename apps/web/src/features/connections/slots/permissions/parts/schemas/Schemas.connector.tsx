import { useLocale } from '../../../../../../shared/capabilities/locale/useLocale'
import type { Namespace } from '../../permissions.logic'
import type { useSchemas } from '../../hooks/usePermissions'
import { SchemasUI } from './Schemas.ui'
type State = ReturnType<typeof useSchemas>
function Rights({ item }: { item: Namespace }) {
  const { t, number } = useLocale()
  const rights = [item.usage ? 'USAGE' : '', item.create ? 'CREATE' : ''].filter(Boolean).join(', ')
  return (
    <article className="schema-rights">
      <strong>
        <bdi>{item.name}</bdi>
      </strong>
      <span>
        {t('Owner ·')} <bdi>{item.owner}</bdi>
      </span>
      <small>
        {t('Management access ·')} {rights || t('None')}
      </small>
      {item.acl === null ? (
        <p>{t('Access list too large to display.')}</p>
      ) : item.acl.length === 0 ? (
        <p>{t('No direct grants.')}</p>
      ) : (
        <details>
          <summary>{t('Access list ({count})', { count: number(item.acl.length) })}</summary>
          <ul>
            {item.acl.map((a, i) => (
              <li key={i}>
                <span>
                  <bdi>{a.role ?? 'PUBLIC'}</bdi> · {a.privilege}
                  {a.grantable ? ' ' + t('with grant option') : ''}
                </span>
                <small>
                  {t('Granted by')} <bdi>{a.grantor}</bdi>
                </small>
              </li>
            ))}
          </ul>
        </details>
      )}
    </article>
  )
}
function Inventory({ state }: { state: State }) {
  const { t, number } = useLocale()
  const data = state.inventory
  if (!data) return null
  return (
    <section className="action-result" aria-label={t('Schema inventory')}>
      <h3>
        {t('Schemas in')} <bdi>{state.database}</bdi>
      </h3>
      <p>
        {t('Management account · Database CREATE')} {data.canCreate ? t('allowed') : t('denied')}
      </p>
      {(data.truncated || state.page > 1) && (
        <div>
          <p>{t('Page {page}', { page: number(state.page) })}</p>
          {state.page > 1 && (
            <button type="button" disabled={state.busy} onClick={state.previous}>
              {t('Previous schemas')}
            </button>
          )}
          {data.truncated && (
            <button type="button" disabled={state.busy} onClick={state.next}>
              {t('Next schemas')}
            </button>
          )}
        </div>
      )}
      {!data.schemas.length && <p>{t('No application schemas found.')}</p>}
      {data.schemas.map((item) => (
        <Rights key={item.name} item={item} />
      ))}
    </section>
  )
}
function Review({ state }: { state: State }) {
  const { t } = useLocale()
  const result = state.review
  if (!result) return null
  return (
    <section className="action-result" aria-label={t('Schema result')}>
      <h3 role="status">
        {result.status === 'verified'
          ? t('Schema created and verified')
          : t('Review schema creation')}
      </h3>
      <p>
        {t('Database ·')} <bdi>{result.database}</bdi>
      </p>
      {result.status === 'verified' ? (
        <Rights item={result.schema} />
      ) : (
        <>
          <p>
            {t('New schema ·')} <bdi>{result.create.name}</bdi>
          </p>
          <p>
            {t('Owner ·')} <bdi>{result.create.owner}</bdi> (
            {result.ownerLogin ? t('login') : t('no login')})
          </p>
          <p>
            {t(
              'The owner will have USAGE and CREATE on this schema. No other role will receive a direct grant.',
            )}
          </p>
        </>
      )}
      <p>
        {t('Owner’s database CREATE ·')}{' '}
        {result.ownerCanCreate ? t('Already allowed') : t('Denied')} {t('(unchanged)')}
      </p>
      {result.status === 'preview' && (
        <>
          <p>{t('Confirm once within two minutes. An existing schema will stop creation.')}</p>
          <button type="button" onClick={state.confirm} disabled={state.busy}>
            {t('Confirm schema creation')}
          </button>
          <button type="button" onClick={state.clear}>
            {t('Discard schema preview')}
          </button>
        </>
      )}
    </section>
  )
}
export function SchemasConnector({ state }: { state: State }) {
  const { t } = useLocale()
  const { busy, database, target, edit, inventory } = state
  return (
    <details className="action-check scoped-grants schema-panel">
      <summary>{t('PostgreSQL schemas')}</summary>
      <SchemasUI
        copy={{
          description: t(
            'Inspect existing schemas or create one with an explicit owner. Creating a schema does not grant permission to create other schemas.',
          ),
        }}
        error={t(state.error)}
        inventorySlot={<Inventory state={state} />}
        resultSlot={<Review state={state} />}
        formSlot={
          <>
            <form
              method="post"
              autoComplete="off"
              onSubmit={(e) => {
                e.preventDefault()
                state.list()
              }}
            >
              <label>
                {t('Schema database')}
                <input
                  value={database}
                  onChange={(e) => state.select(e.target.value)}
                  maxLength={63}
                  required
                  disabled={busy}
                />
              </label>
              <button disabled={busy}>{t('Load schemas')}</button>
            </form>
            <form
              method="post"
              autoComplete="off"
              onSubmit={(e) => {
                e.preventDefault()
                state.preview()
              }}
            >
              <div className="read-pair">
                <label>
                  {t('New schema name')}
                  <input
                    required
                    disabled={busy}
                    maxLength={63}
                    value={target.name}
                    onChange={(e) => edit({ name: e.target.value })}
                  />
                </label>
                <label>
                  {t('Schema owner')}
                  <input
                    required
                    disabled={busy}
                    maxLength={63}
                    value={target.owner}
                    onChange={(e) => edit({ owner: e.target.value })}
                  />
                </label>
              </div>
              <small>
                {t(
                  'Use letters, numbers, underscores, dots or hyphens. The owner must already exist.',
                )}
              </small>
              <button disabled={!database || busy || inventory?.canCreate === false}>
                {t('Preview schema creation')}
              </button>
            </form>
            {busy && <p role="status">{t('Checking schema permissions…')}</p>}
          </>
        }
      />
    </details>
  )
}
