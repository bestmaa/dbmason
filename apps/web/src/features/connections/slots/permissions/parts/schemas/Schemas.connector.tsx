import type { Namespace } from '../../permissions.logic'
import type { useSchemas } from '../../hooks/usePermissions'
import { SchemasUI } from './Schemas.ui'
type State = ReturnType<typeof useSchemas>
function Rights({ item }: { item: Namespace }) {
  const rights = [item.usage ? 'USAGE' : '', item.create ? 'CREATE' : ''].filter(Boolean).join(', ')
  return (
    <article className="schema-rights">
      <strong>
        <bdi>{item.name}</bdi>
      </strong>
      <span>
        Owner · <bdi>{item.owner}</bdi>
      </span>
      <small>Management access · {rights || 'None'}</small>
      {item.acl === null ? (
        <p>Access list too large to display.</p>
      ) : item.acl.length === 0 ? (
        <p>No direct grants.</p>
      ) : (
        <details>
          <summary>Access list ({item.acl.length})</summary>
          <ul>
            {item.acl.map((a, i) => (
              <li key={i}>
                <span>
                  <bdi>{a.role ?? 'PUBLIC'}</bdi> · {a.privilege}
                  {a.grantable ? ' with grant option' : ''}
                </span>
                <small>
                  Granted by <bdi>{a.grantor}</bdi>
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
  const data = state.inventory
  if (!data) return null
  return (
    <section className="action-result" aria-label="Schema inventory">
      <h3>
        Schemas in <bdi>{state.database}</bdi>
      </h3>
      <p>Management account · Database CREATE {data.canCreate ? 'allowed' : 'denied'}</p>
      {(data.truncated || state.page > 1) && (
        <div>
          <p>Page {state.page}</p>
          {state.page > 1 && (
            <button type="button" disabled={state.busy} onClick={state.previous}>
              Previous schemas
            </button>
          )}
          {data.truncated && (
            <button type="button" disabled={state.busy} onClick={state.next}>
              Next schemas
            </button>
          )}
        </div>
      )}
      {!data.schemas.length && <p>No application schemas found.</p>}
      {data.schemas.map((item) => (
        <Rights key={item.name} item={item} />
      ))}
    </section>
  )
}
function Review({ state }: { state: State }) {
  const result = state.review
  if (!result) return null
  return (
    <section className="action-result" aria-label="Schema result">
      <h3 role="status">
        {result.status === 'verified' ? 'Schema created and verified' : 'Review schema creation'}
      </h3>
      <p>
        Database · <bdi>{result.database}</bdi>
      </p>
      {result.status === 'verified' ? (
        <Rights item={result.schema} />
      ) : (
        <>
          <p>
            New schema · <bdi>{result.create.name}</bdi>
          </p>
          <p>
            Owner · <bdi>{result.create.owner}</bdi> ({result.ownerLogin ? 'login' : 'no login'})
          </p>
          <p>
            The owner will have USAGE and CREATE on this schema. No other role will receive a direct
            grant.
          </p>
        </>
      )}
      <p>
        Owner’s database CREATE · {result.ownerCanCreate ? 'Already allowed' : 'Denied'} (unchanged)
      </p>
      {result.status === 'preview' && (
        <>
          <p>Confirm once within two minutes. An existing schema will stop creation.</p>
          <button type="button" onClick={state.confirm} disabled={state.busy}>
            Confirm schema creation
          </button>
          <button type="button" onClick={state.clear}>
            Discard schema preview
          </button>
        </>
      )}
    </section>
  )
}
export function SchemasConnector({ state }: { state: State }) {
  const { busy, database, target, edit, inventory } = state
  return (
    <details className="action-check scoped-grants schema-panel">
      <summary>PostgreSQL schemas</summary>
      <SchemasUI
        error={state.error}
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
                Schema database
                <input
                  value={database}
                  onChange={(e) => state.select(e.target.value)}
                  maxLength={63}
                  required
                  disabled={busy}
                />
              </label>
              <button disabled={busy}>Load schemas</button>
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
                  New schema name
                  <input
                    required
                    disabled={busy}
                    maxLength={63}
                    value={target.name}
                    onChange={(e) => edit({ name: e.target.value })}
                  />
                </label>
                <label>
                  Schema owner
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
                Use letters, numbers, underscores, dots or hyphens. The owner must already exist.
              </small>
              <button disabled={!database || busy || inventory?.canCreate === false}>
                Preview schema creation
              </button>
            </form>
            {busy && <p role="status">Checking schema permissions…</p>}
          </>
        }
      />
    </details>
  )
}
