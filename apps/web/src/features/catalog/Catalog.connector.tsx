import { CatalogUI } from './Catalog.ui'
import { useCatalog } from './useCatalog'

export function CatalogConnector({ onExit }: { onExit?: () => void }) {
  const state = useCatalog()
  if (onExit && state.status === 'locked')
    return (
      <main>
        <p>Session expired.</p>
        <button onClick={onExit}>Return to sign in</button>
      </main>
    )
  const rows =
    state.data?.relations.filter(({ schema, name }) =>
      (schema + '.' + name).toLowerCase().includes(state.filter.trim().toLowerCase()),
    ) ?? []
  return (
    <CatalogUI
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
          <label htmlFor="key">One-time launch key</label>
          <input id="key" name="key" type="password" autoComplete="off" required />
          <button type="submit" disabled={state.pending}>
            Continue
          </button>
        </form>
      }
      resultsSlot={
        <>
          <div className="toolbar">
            <input
              type="search"
              placeholder="Filter by name or schema"
              aria-label="Filter objects"
              value={state.filter}
              onChange={(event) => state.setFilter(event.currentTarget.value)}
            />
            <span>{rows.length} objects</span>
          </div>
          {state.data?.truncated && <p role="status">Showing the first 100 objects.</p>}
          <table>
            <thead>
              <tr>
                <th>Object</th>
                <th>Schema</th>
                <th>Type</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ schema, name, kind }) => (
                <tr key={JSON.stringify([schema, name])}>
                  <td>{name}</td>
                  <td>{schema}</td>
                  <td>{kind}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p>No visible objects match this view.</p>}
        </>
      }
    />
  )
}
