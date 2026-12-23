import { ContextUI } from './Context.ui'
import type { Saved } from '../../connections.logic'
import type { View } from '../../hooks/useConnections'
import { engineLabel, label, pages, type Access, type Page } from '../../connections.logic'
import { useLocale } from '../../../../shared/capabilities/locale/useLocale'
type Props = Access & {
  row: Saved
  view: View
  reader: string
  path: string[]
  busy: boolean
  select: (id: string, page?: Page) => void
}
export function ContextConnector(props: Props) {
  const { t } = useLocale()
  const { row, view, select, reader } = props
  const items = pages(row, props)
  const current = items.find(([page]) => page === view)?.[0] ?? 'detail'
  const reading = ['read', 'structure', 'relationships'].includes(view)
  const editing =
    ['edit', 'review', 'manage', 'remove', 'copy'].includes(view) ||
    (view === 'detail' && props.manage && row.capabilities.manage)
  const critical = ['unknown', 'production'].includes(row.environment)
  const management = row.target?.username
  const account = reading
    ? t('Restricted login') + ' · ' + (reader || t('Not selected'))
    : management
      ? t('Saved login') + ' · ' + management + ' / ' + row.target?.database
      : t('Saved login · Details restricted')
  const path = reading ? props.path : row.target?.database ? [row.target.database] : []
  return (
    <ContextUI
      engine={engineLabel(row)}
      tabsLabel={t('Workspace sections')}
      account={account}
      pathSlot={
        <nav aria-label={t('Workspace location')} className="workspace-breadcrumb">
          <ol>
            {[row.name, t(label(row.environment)), ...path].map((name, index) => (
              <li key={index}>
                <bdi>{name}</bdi>
              </li>
            ))}
          </ol>
        </nav>
      }
      environmentSlot={
        <span className={critical ? 'environment critical' : 'environment'}>
          <span aria-hidden="true">{critical ? '⚠' : '◇'}</span> {t(label(row.environment))}
        </span>
      }
      accessSlot={
        reading || !editing ? (
          <span className="read-flag">
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              width="14"
              height="14"
              stroke="currentColor"
              fill="none"
              strokeWidth="1.6"
            >
              <rect x="3" y="7" width="10" height="8" rx="2" />
              <path d="M5 7V4a3 3 0 0 1 6 0v3" />
            </svg>
            {t('Read only')}
          </span>
        ) : (
          <span className="environment">
            {t(view === 'detail' ? 'Management available' : 'Management')}
          </span>
        )
      }
      tabsSlot={items.map(([page, title], index) => (
        <button
          type="button"
          role="tab"
          key={page}
          id={'tab-' + page}
          aria-selected={current === page}
          aria-controls="workspace-panel"
          tabIndex={current === page ? 0 : -1}
          disabled={props.busy}
          onClick={() => select(row.id, page)}
          onKeyDown={(event) => {
            const key = event.key
            if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(key)) return
            event.preventDefault()
            const count = items.length
            const next =
              key === 'Home'
                ? 0
                : key === 'End'
                  ? count - 1
                  : (index + (key === 'ArrowLeft' ? -1 : 1) + count) % count
            const item = items[next]
            if (!item) return
            event.currentTarget.parentElement
              ?.querySelectorAll<HTMLButtonElement>('[role=tab]')
              [next]?.focus()
            select(row.id, item[0])
          }}
        >
          {t(title)}
        </button>
      ))}
    />
  )
}
