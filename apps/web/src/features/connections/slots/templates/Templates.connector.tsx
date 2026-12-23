import { TemplatesUI } from './Templates.ui'
import type { TemplateState as State } from '../../Connections.connector'
import { useLocale } from '../../../../shared/capabilities/locale/useLocale'
export function TemplatesConnector({ state }: { state: State }) {
  const { t } = useLocale()
  const { row, names, copy, show, clearPassword } = state
  if (!row?.target) return null
  return (
    <TemplatesUI
      title={t('Build a login URL')}
      formSlot={
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void copy(event.currentTarget, false)
          }}
          onChange={(event) => {
            if (event.target instanceof HTMLInputElement && event.target.name === 'password') return
            clearPassword(event.currentTarget)
          }}
        >
          <label>
            {t('Standard login')}
            <select name="principal">
              {names.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <label>
            {t('Database')}
            <input name="database" required defaultValue={row.target.database} />
          </label>
          <label>
            {t('Destination')}
            <select name="destination">
              <option value="internal">
                {t('Internal')} · {row.target.host}:{row.target.port}
              </option>
              {row.external && (
                <option value="external">
                  {t('External')} · {row.external.host}:{row.external.port}
                </option>
              )}
            </select>
          </label>
          <label>
            {t('Login password')}
            <input type="password" name="password" autoComplete="off" required />
          </label>
          <p>
            {t('The password stays in this browser. A complete URL puts it on your clipboard.')}
          </p>
          <div className="server-actions">
            <button
              type="button"
              onClick={(event) => {
                if (event.currentTarget.form) void copy(event.currentTarget.form, true)
              }}
            >
              {t('Copy template')}
            </button>
            <button type="submit">{t('Copy URL once')}</button>
            <button type="button" onClick={() => show(row)}>
              {t('Close')}
            </button>
          </div>
        </form>
      }
    />
  )
}
