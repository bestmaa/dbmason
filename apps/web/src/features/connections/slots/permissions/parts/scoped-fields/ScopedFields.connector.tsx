import { ScopedFieldsUI } from './ScopedFields.ui'
import { useLocale } from '../../../../../../shared/capabilities/locale/useLocale'
import type { Delta } from '../../permissions.logic'
import type { useScoped } from '../../hooks/usePermissions'
type State = ReturnType<typeof useScoped>
interface FieldProps {
  label: string
  limit?: number
  host?: boolean
  value: string
  update: (s: string) => void
}
function Field({ label, value, update, host, limit = 63 }: FieldProps) {
  return (
    <label>
      {label}
      <input
        required
        maxLength={limit}
        pattern={host ? '%|[a-z0-9.:\\-]+' : '[A-Za-z0-9_]+'}
        value={value}
        onChange={(e) => update(e.target.value)}
      />
    </label>
  )
}
function Step({ i, s, state }: { i: number; s: Delta; state: State }) {
  const { t, number } = useLocale()
  const { steps } = state.batch
  const change = (patch: Partial<Delta>) => state.change(i, patch)
  const { scopes, labels, mysql } = state
  const options = state.options(s.scope)
  return (
    <fieldset>
      <legend>{t('Step {index}', { index: number(i + 1) })}</legend>
      <div className="read-pair">
        <label>
          {t('Permission scope')}
          <select
            value={s.scope}
            onChange={(e) => state.scope(i, scopes[e.target.selectedIndex] ?? s.scope)}
          >
            {scopes.map((scope) => (
              <option key={scope} value={scope}>
                {t(labels[scope])}
              </option>
            ))}
          </select>
        </label>
        {!mysql && s.scope !== 'database' && (
          <Field
            label={t('Target schema')}
            value={s.schema}
            update={(schema) => change({ schema })}
          />
        )}
        {['table', 'sequence', 'column', 'procedure', 'function'].includes(s.scope) && (
          <Field
            limit={mysql ? 64 : 63}
            label={s.scope === 'column' ? t('Table name') : t('Object name')}
            value={s.object}
            update={(object) => change({ object })}
          />
        )}
        {s.scope === 'column' && (
          <Field
            limit={64}
            label={t('Column name')}
            value={s.column}
            update={(column) => change({ column })}
          />
        )}
        {s.scope.startsWith('future') && (
          <Field
            label={t('Object creator')}
            value={s.creator}
            update={(creator) => change({ creator })}
          />
        )}
      </div>
      <div className="read-pair">
        <label>
          {t('Change type')}
          <select
            value={s.operation}
            onChange={(e) => change({ operation: e.target.value === 'grant' ? 'grant' : 'revoke' })}
          >
            <option value="grant">{t('Grant')}</option>
            <option value="revoke">{t('Revoke')}</option>
          </select>
        </label>
        <label>
          {t('Direct privilege')}
          <select
            value={s.right}
            onChange={(e) => change({ right: options[e.target.selectedIndex] ?? s.right })}
          >
            {options.map((right) => (
              <option key={right}>{right}</option>
            ))}
          </select>
        </label>
      </div>
      {steps.length > 1 && (
        <button type="button" onClick={() => state.remove(i)}>
          {t('Remove step {index}', { index: number(i + 1) })}
        </button>
      )}
    </fieldset>
  )
}

export function ScopedFieldsConnector({
  state,
  part,
}: {
  state: State
  part: 'account' | 'steps'
}) {
  const { t } = useLocale()
  const { batch, edit, mysql } = state
  return (
    <ScopedFieldsUI
      contentSlot={
        part === 'account' ? (
          <>
            <div className="read-pair">
              <Field
                limit={mysql ? 32 : 63}
                label={mysql ? t('Account user') : t('Target role')}
                value={batch.user}
                update={(user) => edit({ user })}
              />
              <Field
                limit={mysql ? 64 : 63}
                label={t('Target database')}
                value={batch.database}
                update={(database) => edit({ database })}
              />
            </div>
            {mysql && (
              <Field
                host
                limit={255}
                label={t('Account host')}
                value={batch.host}
                update={(host) => edit({ host })}
              />
            )}
            {mysql && batch.host === '%' && (
              <p className="host-warning">
                {t('The % account may match remote clients. Verify the host before applying.')}
              </p>
            )}
          </>
        ) : (
          <>
            {!state.item && batch.steps.map((s, i) => <Step key={i} i={i} s={s} state={state} />)}
          </>
        )
      }
    />
  )
}
