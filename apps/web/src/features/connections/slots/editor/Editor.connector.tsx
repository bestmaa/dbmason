import { EditorUI } from './Editor.ui'
import type { EditorState } from '../../Connections.connector'
import { useLocale } from '../../../../shared/capabilities/locale/useLocale'

export function EditorConnector({ state, manage }: { state: EditorState; manage: boolean }) {
  const { t } = useLocale()
  const { row, modes, busy, preview, show } = state
  const target = row?.target
  const address = (prefix: string, external: boolean) => {
    const endpoint = external ? row?.external : target
    return (
      <>
        <label>
          {t(external ? 'External host' : 'Host')}
          <input
            name={prefix + 'host'}
            defaultValue={endpoint?.host}
            required={!external}
            maxLength={253}
          />
        </label>
        <label>
          {t(external ? 'External port' : 'Port')}
          <input
            name={prefix + 'port'}
            type="number"
            defaultValue={endpoint?.port ?? target?.port ?? 5432}
            min={1}
            max={65535}
            required
          />
        </label>
        <label>
          {t(external ? 'External TLS' : 'TLS mode')}
          <select name={prefix + 'tls'} defaultValue={endpoint?.sslMode ?? 'verify-full'}>
            {modes.map((mode) => (
              <option key={mode}>{mode}</option>
            ))}
          </select>
        </label>
      </>
    )
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        preview(event.currentTarget)
      }}
      onChange={(event) => {
        const input = event.target
        if (!(input instanceof HTMLInputElement || input instanceof HTMLSelectElement)) return
        if (input.name === 'replacement') return
        const form = event.currentTarget
        const password = form.querySelector<HTMLInputElement>('[name=replacement]')
        if (password && !input.name.startsWith('external-') && input.name !== 'name')
          password.value = ''
        if (input.name === 'engine') {
          const port = form.querySelector<HTMLInputElement>('[name=port]')
          if (port) port.value = input.value === 'mysql' ? '3306' : '5432'
        }
      }}
    >
      <EditorUI
        reviewLabel={t('Review changes')}
        cancelLabel={t('Cancel')}
        onCancel={() => show(row)}
        busy={busy}
        fieldsSlot={
          <>
            {' '}
            <label>
              {t('Connection name')}
              <input name="name" maxLength={80} required defaultValue={row?.name} />
            </label>
            <label>
              {t('Engine')}
              <select name="engine" disabled={!!row} defaultValue={row?.engine}>
                <option value="postgresql">PostgreSQL</option>
                <option value="mysql">MySQL</option>
              </select>
            </label>
            {address('', false)}
            <label>
              {t('Maintenance database')}
              <input name="database" required defaultValue={target?.database} />
            </label>
            <label>
              {t('Management user')}
              <input name="username" autoComplete="off" required defaultValue={target?.username} />
            </label>
            {manage && (
              <details open={!!row?.external}>
                <summary>{t('External endpoint for URL templates')}</summary>
                <p>{t('Leave the external host empty to remove the template.')}</p>
                {address('external-', true)}
              </details>
            )}
            <label>
              {t('Management password')}
              <input
                type="password"
                name="replacement"
                autoComplete="new-password"
                required={!row}
              />
            </label>
            <p>
              {t(
                row
                  ? 'Leave blank to keep the saved password only if the destination and login are unchanged.'
                  : 'Use an existing database login.',
              )}{' '}
              {t('Saving does not change the password on the server.')}
            </p>
          </>
        }
      />
    </form>
  )
}
