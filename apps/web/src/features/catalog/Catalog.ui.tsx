import type { ReactNode } from 'react'

export interface CatalogUIProps {
  locked: boolean
  loading: boolean
  pending: boolean
  ready: boolean
  failed: boolean
  postgres: string
  mysql: string
  message: string
  database: string
  onLogout: () => void
  onPostgres: () => void
  onMysql: () => void
  onRefresh: () => void
  loginSlot: ReactNode
  resultsSlot: ReactNode
}

export function CatalogUI(props: CatalogUIProps) {
  return (
    <main>
      <header>
        <span className="brand">DBMason</span>
        <span>Local workspace</span>
        <span className="badge">Read only</span>
      </header>
      {props.locked && (
        <section className="login">
          <p className="eyebrow">Database explorer</p>
          <h1>Open your workspace</h1>
          {props.loginSlot}
        </section>
      )}
      {!props.locked && (
        <nav aria-label="Catalog controls">
          <button
            type="button"
            className={props.postgres}
            disabled={props.pending}
            onClick={props.onPostgres}
          >
            PostgreSQL
          </button>
          <button
            type="button"
            className={props.mysql}
            disabled={props.pending}
            onClick={props.onMysql}
          >
            MySQL
          </button>
          <button type="button" disabled={props.pending} onClick={props.onRefresh}>
            Refresh
          </button>
          <button type="button" disabled={props.pending} onClick={props.onLogout}>
            Sign out
          </button>
        </nav>
      )}
      <p className="notice" role="alert">
        {props.message}
      </p>
      {props.loading && <p role="status">Reading the catalog…</p>}
      {props.failed && (
        <p role="alert">Catalog unavailable. Check the reader account and connection.</p>
      )}
      {props.ready && (
        <section>
          <p className="eyebrow">Database explorer</p>
          <h1>{props.database}</h1>
          {props.resultsSlot}
        </section>
      )}
    </main>
  )
}
