import { useLocale } from '../../../../../../shared/capabilities/locale/useLocale'
import { evidenceLabel, evidenceSource } from '../../permissions.logic'
import { ActionUI } from './Action.ui'
import type { useAction } from '../../hooks/usePermissions'
type State = ReturnType<typeof useAction>
function Decision({ report, title }: { report: NonNullable<State['report']>; title: string }) {
  const { t, date } = useLocale()
  const { decision, observedAt, identity, path, evidence, missing, application } = report
  const when = new Date(observedAt)
  return (
    <section className="action-result" aria-label={t('Action result')}>
      <p className="eyebrow">{t('Engine decision')}</p>
      <h3 role="status">
        <span data-result={decision}>{t(decision)}</span> {title}
      </h3>
      <p>
        <bdi>
          {identity.user}
          {identity.host ? '@' + identity.host : ''}
        </bdi>{' '}
        ·{' '}
        {path.map((part, i) => (
          <bdi key={i}>
            {i ? ' / ' : ''}
            {part}
          </bdi>
        ))}
      </p>
      <p>
        {t('Observed')} <time dateTime={when.toISOString()}>{date(when)}</time>
      </p>
      <ul>
        {evidence.map(({ requirement, met, source }) => (
          <li key={requirement}>
            <span>
              {evidenceLabel(t, requirement)}
              <small>{evidenceSource(t, source)}</small>
            </span>
            <strong>{met === null ? t('Unknown') : met ? t('Met') : t('Missing')}</strong>
          </li>
        ))}
      </ul>
      {missing.length > 0 && (
        <p>
          {t('Missing ·')} {missing.map((item) => evidenceLabel(t, item)).join(', ')}
        </p>
      )}
      {decision === 'Unknown' && (
        <p>{t('Stop here until all required privileges can be verified.')}</p>
      )}
      <p>
        {t('DBMason · Inspection allowed · Management')}{' '}
        {application.manage ? t('available') : t('unavailable')}
      </p>
      <small>{t('This check grants no access and authorizes no changes.')}</small>
    </section>
  )
}
export function ActionConnector({ state, database }: { state: State; database: string }) {
  const { t } = useLocale()
  const { operation, choices, setOperation, report, busy, clear, inspect, mysql, error } = state
  const title = choices.find(([id]) => id === operation)?.[1] ?? operation
  return (
    <details open={Boolean(state.prefill)} key={state.version} className="action-check">
      <summary>{t('Check one action')}</summary>
      <ActionUI
        copy={{
          description: t(
            'Check live catalog permissions without running the action. The result does not verify a password, network access or which rows are visible.',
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
            <label>
              {t('Database action')}
              <select
                name="operation"
                autoFocus={Boolean(state.prefill)}
                value={operation}
                onChange={(e) => setOperation(e.currentTarget.value)}
              >
                {choices.map(([id, name]) => (
                  <option key={id} value={id}>
                    {t(name)}
                  </option>
                ))}
              </select>
            </label>
            <div className="read-pair">
              <label>
                {t('Target login')}
                <input
                  name="user"
                  defaultValue={state.prefill?.user}
                  required
                  maxLength={mysql ? 32 : 63}
                />
              </label>
              {mysql && (
                <label>
                  {t('Target host')}
                  <input
                    name="host"
                    defaultValue={state.prefill?.host ?? ''}
                    maxLength={255}
                    required
                  />
                </label>
              )}
              <label>
                {t('Target database')}
                <input
                  name="database"
                  defaultValue={state.prefill?.database ?? database}
                  maxLength={mysql ? 64 : 63}
                  required
                />
              </label>
            </div>
            {(state.schema || state.table || state.sequence) && (
              <div className="read-pair">
                {state.schema && (
                  <label>
                    {t('Target schema')}
                    <input
                      name="schema"
                      defaultValue={state.prefill?.schema || 'public'}
                      required
                      maxLength={63}
                    />
                  </label>
                )}
                {state.table && (
                  <label>
                    {t('Target table')}
                    <input
                      name="table"
                      defaultValue={state.prefill?.table}
                      maxLength={mysql ? 64 : 63}
                      required
                    />
                  </label>
                )}
                {state.sequence && (
                  <label>
                    {t('Target sequence')}
                    <input
                      name="sequence"
                      defaultValue={state.prefill?.sequence}
                      maxLength={63}
                      required
                    />
                  </label>
                )}
              </div>
            )}
            {mysql && (
              <small>
                {t('Use the exact account host. A different host match can change the result.')}
              </small>
            )}
            {state.sequence && (
              <small>
                {t('Enter the exact sequence used by the application. The check does not call it.')}
              </small>
            )}
            <button type="submit" disabled={busy}>
              {busy ? t('Checking…') : report ? t('Refresh decision') : t('Check action')}
            </button>
            {busy && (
              <button type="button" onClick={clear}>
                {t('Cancel check')}
              </button>
            )}
          </form>
        }
        resultSlot={report && <Decision report={report} title={t(title)} />}
      />
    </details>
  )
}
