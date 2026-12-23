import { useLocale } from '../../../../../../shared/capabilities/locale/useLocale'
import type { ReactNode } from 'react'
import { MatrixUI } from './Matrix.ui'
import type { useMatrix } from '../../hooks/usePermissions'
type State = ReturnType<typeof useMatrix>
type Props = { state: State; results: ReactNode }
export function MatrixConnector({ state, results }: Props) {
  const { t, number } = useLocale()
  const { database, mysql, report, clear, inspect, busy, count, resize } = state
  return (
    <details className="action-check matrix">
      <summary>{t('Compare permissions')}</summary>
      <MatrixUI
        copy={{
          description: t(
            'Compare up to eight logins on one table. Each row is a separate live check. Scroll across the actions and select a result to see its sources.',
          ),
        }}
        hint={
          mysql
            ? t(
                'Enter the exact account host for each login. A separate table grant can change the database pattern to Custom.',
              )
            : t(
                'Direct patterns cover only the named database, schema, table and optional sequence. Inherited rights are active now. SET ROLE only means a role change is required.',
              )
        }
        error={state.error ? t('Comparison unavailable.') + ' ' + t(state.error) : ''}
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
                {t('Comparison database')}
                <input
                  name="database"
                  defaultValue={database}
                  maxLength={mysql ? 64 : 63}
                  required
                />
              </label>
              {!mysql && (
                <label>
                  {t('Comparison schema')}
                  <input name="schema" defaultValue="public" maxLength={63} required />
                </label>
              )}
              <label>
                {t('Comparison table')}
                <input name="table" maxLength={mysql ? 64 : 63} required />
              </label>
              {!mysql && (
                <label>
                  {t('Comparison sequence (optional)')}
                  <input name="sequence" maxLength={63} />
                </label>
              )}
            </div>
            {Array.from({ length: count }, (_, i) => (
              <div key={i} className="read-pair">
                <label>
                  {t('Login {index}', { index: number(i + 1) })}
                  <input name="user" required maxLength={mysql ? 32 : 63} />
                </label>
                {mysql && (
                  <label>
                    {t('Host {index}', { index: number(i + 1) })}
                    <input name="host" required maxLength={255} />
                  </label>
                )}
              </div>
            ))}
            <div className="matrix-tools">
              <button type="button" disabled={count >= 8} onClick={() => resize(1)}>
                {t('Add login')}
              </button>
              <button type="button" disabled={count <= 1} onClick={() => resize(-1)}>
                {t('Remove last login')}
              </button>
            </div>
            <button type="submit" disabled={busy}>
              {busy ? t('Comparing…') : report ? t('Refresh comparison') : t('Compare logins')}
            </button>
            {busy && (
              <button type="button" onClick={clear}>
                {t('Cancel comparison')}
              </button>
            )}
          </form>
        }
        resultsSlot={results}
      />
    </details>
  )
}
