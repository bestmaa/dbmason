import type { ReactNode } from 'react'

export interface CatalogUIProps {
  copy: {
    workspaceCaption: string
    readOnlyCaption: string
    explorerCaption: string
    openTitle: string
    controlsLabel: string
    refreshLabel: string
    logoutLabel: string
    loadingText: string
    failedText: string
  }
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
        <span>{props.copy.workspaceCaption}</span>
        <span className="badge">{props.copy.readOnlyCaption}</span>
      </header>
      {props.locked && (
        <section className="login">
          <p className="eyebrow">{props.copy.explorerCaption}</p>
          <h1>{props.copy.openTitle}</h1>
          {props.loginSlot}
        </section>
      )}
      {!props.locked && (
        <nav aria-label={props.copy.controlsLabel}>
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
            {props.copy.refreshLabel}
          </button>
          <button type="button" disabled={props.pending} onClick={props.onLogout}>
            {props.copy.logoutLabel}
          </button>
        </nav>
      )}
      <p className="notice" role="alert">
        {props.message}
      </p>
      {props.loading && <p role="status">{props.copy.loadingText}</p>}
      {props.failed && <p role="alert">{props.copy.failedText}</p>}
      {props.ready && (
        <section>
          <p className="eyebrow">{props.copy.explorerCaption}</p>
          <h1>{props.database}</h1>
          {props.resultsSlot}
        </section>
      )}
    </main>
  )
}
