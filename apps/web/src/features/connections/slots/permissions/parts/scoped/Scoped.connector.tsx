import { useLocale } from '../../../../../../shared/capabilities/locale/useLocale'
import type { ReactNode } from 'react'
import { ScopedUI } from './Scoped.ui'
import type { useScoped } from '../../hooks/usePermissions'
type State = ReturnType<typeof useScoped>
function Report({ state }: { state: State }) {
  const { t, number } = useLocale()
  const { result, batch, allow, labels, mysql } = state
  if (!result) return null
  return (
    <section
      className="action-result"
      aria-label={mysql ? t('MySQL grant results') : t('PostgreSQL grant results')}
    >
      <h3 role="status">{t(state.title)}</h3>
      {state.item && (
        <p>
          {t('Profile ·')} {state.item.kind} · v1 · {state.item.revision.slice(0, 12)}
        </p>
      )}
      <p>
        {mysql ? t('Account') : t('Role')}{' '}
        <bdi>
          {batch.user}
          {mysql && '@' + batch.host}
        </bdi>{' '}
        · {t('Database')} <bdi>{batch.database}</bdi>
      </p>
      <ul>
        {result.rows.map((r, i) => {
          const s = batch.steps[i]
          if (!s) return null
          return (
            <li key={i}>
              <span>
                {number(i + 1)}. {s.operation.toUpperCase()} {s.right} · {t(labels[s.scope])}{' '}
                <bdi>{[s.schema, s.object, s.column].filter(Boolean).join('.')}</bdi>
                {s.creator && (
                  <>
                    {' '}
                    · {t('Creator')} <bdi>{s.creator}</bdi>
                  </>
                )}
                <small>
                  {r.direct === null
                    ? t('Direct right unknown')
                    : r.direct
                      ? t('Direct right present')
                      : t('Direct right absent')}
                  {'public' in r && r.public && ' · ' + t('Also available to PUBLIC')}
                  {'broader' in r && r.broader && ' · ' + t('Also granted at a wider scope')}
                </small>
              </span>
              <strong>{t(r.outcome)}</strong>
            </li>
          )
        })}
      </ul>
      {mysql && result.status === 'partial' && (
        <p>{t('Changes stopped. Preview again to review the remaining steps.')}</p>
      )}
      {result.proof && (
        <>
          <p>{t('Confirm once within two minutes. Other direct rights stay unchanged.')}</p>
          {result.create && (
            <label className="host-warning">
              <input
                type="checkbox"
                checked={allow}
                onChange={(e) => state.acknowledge(e.target.checked)}
              />
              {t('I confirm this role may create more schemas in this database.')}
            </label>
          )}
          <button type="button" disabled={state.blocked} onClick={state.apply}>
            {t('Apply reviewed changes')}
          </button>
        </>
      )}
    </section>
  )
}
export function ScopedConnector({
  state,
  profiles,
  account,
  steps,
}: {
  state: State
  profiles: ReactNode
  account: ReactNode
  steps: ReactNode
}) {
  const { t } = useLocale()
  const { batch, busy, single, mysql } = state
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    state.preview()
  }
  return (
    <details className="action-check scoped-grants">
      <summary>
        {t('Change {engine} permissions', { engine: mysql ? 'MySQL' : 'PostgreSQL' })}
      </summary>
      <ScopedUI
        copy={{
          mysql: t(
            'Review up to 12 direct changes for one account and database. Database rights cover all its tables. Enter the exact host stored with the account.',
          ),
          postgres: t(
            'Review up to 12 direct changes for one role in one database. For future objects, enter the role that will create them. Other creators keep their defaults.',
          ),
          warning: t(
            'Steps run in order. If a step fails, earlier changes may remain. Check each result before retrying.',
          ),
        }}
        mysql={mysql}
        error={t(state.error)}
        resultSlot={<Report state={state} />}
        formSlot={
          <form method="post" autoComplete="off" onSubmit={submit}>
            <fieldset disabled={busy}>
              {account}
              {profiles}
              {steps}
              {state.item ? null : single ? (
                <p className="host-warning">
                  {t(
                    'Database CREATE lets this role create more schemas. Review this change on its own.',
                  )}
                </p>
              ) : (
                <button type="button" disabled={batch.steps.length >= 12} onClick={state.add}>
                  {t('Add step')}
                </button>
              )}
              <button type="submit" disabled={state.invalid}>
                {busy ? t('Checking permissions…') : t('Preview changes')}
              </button>
            </fieldset>
          </form>
        }
      />
    </details>
  )
}
