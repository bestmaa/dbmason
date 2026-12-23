import { useLocale } from '../../shared/capabilities/locale/useLocale'
import { CatalogUI } from './Catalog.ui'
import { useCatalog } from './useCatalog'

export function CatalogConnector({ onExit }: { onExit?: () => void }) {
  const { t, number } = useLocale()
  const state = useCatalog(t)
  if (onExit && state.status === 'locked')
    return (
      <main>
        <p>{t('Session expired.')}</p>
        <button onClick={onExit}>{t('Return to sign in')}</button>
      </main>
    )
  const rows =
    state.data?.relations.filter(({ schema, name }) =>
      (schema + '.' + name).toLowerCase().includes(state.filter.trim().toLowerCase()),
    ) ?? []
  return (
    <CatalogUI
      copy={{
        workspaceCaption: t('Local workspace'),
        readOnlyCaption: t('Read only'),
        explorerCaption: t('Database explorer'),
        openTitle: t('Open your workspace'),
        controlsLabel: t('Catalog controls'),
        refreshLabel: t('Refresh'),
        logoutLabel: t('Sign out'),
        loadingText: t('Reading the catalog…'),
        failedText: t('Catalog unavailable. Check the reader account and connection.'),
      }}
      locked={state.status === 'locked'}
      pending={state.pending}
      ready={state.status === 'ready'}
      loading={state.status === 'loading'}
      failed={state.status === 'error'}
      postgres={state.engine === 'postgresql' ? 'selected' : ''}
      mysql={state.engine === 'mysql' ? 'selected' : ''}
      message={state.message}
      database={state.data?.database ?? ''}
      onLogout={onExit ?? (() => void state.authenticate())}
      onPostgres={() => state.select('postgresql')}
      onMysql={() => state.select('mysql')}
      onRefresh={() => state.select(state.engine)}
      loginSlot={
        <form
          onSubmit={(event) => {
            event.preventDefault()
            const input = new FormData(event.currentTarget).get('key')
            event.currentTarget.reset()
            if (typeof input === 'string') void state.authenticate(input)
          }}
        >
          <label htmlFor="key">{t('One-time launch key')}</label>
          <input id="key" name="key" type="password" autoComplete="off" required />
          <button type="submit" disabled={state.pending}>
            {t('Continue')}
          </button>
        </form>
      }
      resultsSlot={
        <>
          <div className="toolbar">
            <input
              type="search"
              placeholder={t('Filter by name or schema')}
              aria-label={t('Filter objects')}
              value={state.filter}
              onChange={(event) => state.setFilter(event.currentTarget.value)}
            />
            <span>{t('{count} objects', { count: number(rows.length) })}</span>
          </div>
          {state.data?.truncated && <p role="status">{t('Showing the first 100 objects.')}</p>}
          <table>
            <thead>
              <tr>
                <th>{t('Object')}</th>
                <th>{t('Schema')}</th>
                <th>{t('Type')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ schema, name, kind }) => (
                <tr key={JSON.stringify([schema, name])}>
                  <td>{name}</td>
                  <td>{schema}</td>
                  <td>{t(kind)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p>{t('No visible objects match this view.')}</p>}
        </>
      }
    />
  )
}
