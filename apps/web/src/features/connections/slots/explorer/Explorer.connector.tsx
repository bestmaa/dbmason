import { ExplorerUI } from './Explorer.ui'
import { useExplorer } from './useExplorer'
import { engineLabel, label, type Access, type Page } from '../../connections.logic'
import type { Saved } from '../../connections.logic'
import { useLocale } from '../../../../shared/capabilities/locale/useLocale'
type Props = Access & {
  rows: Saved[]
  row: Saved | undefined
  busy: boolean
  truncated: boolean
  select: (id: string, page?: Page) => void
}
export function ExplorerConnector(props: Props) {
  const { t } = useLocale()
  const state = useExplorer(props.rows, props, props.row, t)
  return (
    <ExplorerUI
      truncated={props.truncated}
      treeLabel={t('Server explorer')}
      truncatedMessage={t('Showing the first 200 connections.')}
      searchSlot={
        <label>
          {t('Find a server')}
          <input
            type="search"
            value={state.search}
            placeholder={t('Name, engine or environment')}
            onChange={(e) => state.setSearch(e.currentTarget.value)}
          />
        </label>
      }
      treeSlot={
        <>
          {!props.busy && !state.nodes.length && (
            <p role="status">
              {t(props.rows.length ? 'No matching servers.' : 'No connections loaded.')}
            </p>
          )}
          {state.nodes.map((node, index) => {
            const { row, page, key } = node
            const active = props.row?.id === row.id
            const expanded = state.expanded === row.id
            const critical = row.environment === 'production' || row.environment === 'unknown'
            return (
              <button
                key={key}
                type="button"
                role="treeitem"
                aria-level={page ? 2 : 1}
                aria-expanded={page ? undefined : expanded}
                aria-selected={page ? undefined : active}
                tabIndex={state.current === node ? 0 : -1}
                disabled={props.busy}
                className={page ? 'tree-link' : active ? 'active' : ''}
                onFocus={() => state.setFocus(key)}
                onKeyDown={(event) => {
                  if (
                    ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(
                      event.key,
                    )
                  ) {
                    event.preventDefault()
                    if (event.currentTarget.parentElement)
                      state.move(index, event.key, event.currentTarget.parentElement)
                  }
                }}
                onClick={() => {
                  if (!page) state.expand(expanded ? '' : row.id)
                  props.select(row.id, page)
                }}
              >
                {!page && <i aria-hidden="true">{expanded ? '▾' : '▸'}</i>}
                {node.name}
                {!page && <span>{engineLabel(row)}</span>}
                {!page && (
                  <span
                    className={
                      critical
                        ? 'navigation-environment navigation-critical'
                        : 'navigation-environment'
                    }
                  >
                    <span aria-hidden="true">{critical ? '⚠' : '◇'}</span>{' '}
                    {t(label(row.environment))}
                  </span>
                )}
              </button>
            )
          })}
        </>
      }
    />
  )
}
