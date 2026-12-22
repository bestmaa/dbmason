import { EditorUI } from './Editor.ui'
import type { EditorState } from '../../Connections.connector'

export function EditorConnector({ state, manage }: { state: EditorState; manage: boolean }) {
  const { row, modes, busy, preview, show } = state
  const target = row?.target
  const address = (prefix: string, external: boolean) => {
    const endpoint = external ? row?.external : target
    return (
      <>
        <label>
          {external ? 'External host' : 'Host'}
          <input
            name={prefix + 'host'}
            defaultValue={endpoint?.host}
            required={!external}
            maxLength={253}
          />
        </label>
        <label>
          {external ? 'External port' : 'Port'}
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
          {external ? 'External TLS' : 'TLS mode'}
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
        onCancel={() => show(row)}
        busy={busy}
        fieldsSlot={
          <>
            {' '}
            <label>
              Connection name
              <input name="name" maxLength={80} required defaultValue={row?.name} />
            </label>
            <label>
              Engine
              <select name="engine" disabled={!!row} defaultValue={row?.engine}>
                <option value="postgresql">PostgreSQL</option>
                <option value="mysql">MySQL</option>
              </select>
            </label>
            {address('', false)}
            <label>
              Maintenance database
              <input name="database" required defaultValue={target?.database} />
            </label>
            <label>
              Management user
              <input name="username" autoComplete="off" required defaultValue={target?.username} />
            </label>
            {manage && (
              <details open={!!row?.external}>
                <summary>External endpoint for URL templates</summary>
                <p>Leave the external host empty to remove the template.</p>
                {address('external-', true)}
              </details>
            )}
            <label>
              Management password
              <input
                type="password"
                name="replacement"
                autoComplete="new-password"
                required={!row}
              />
            </label>
            <p>
              {row
                ? 'Leave blank to keep the saved password only if the destination and login are unchanged.'
                : 'Use an existing database login.'}{' '}
              Saving does not change the password on the server.
            </p>
          </>
        }
      />
    </form>
  )
}
