import type { KeyboardEvent, ReactNode } from 'react'
import { useLocale } from '../../../../shared/capabilities/locale/useLocale'
import { engineLabel, label, type Saved } from '../../connections.logic'
import { NavigationUI } from './Navigation.ui'

type Props = {
  rows: Saved[]
  row: Saved | undefined
  busy: boolean
  canCreate: boolean
  open: boolean
  onCreate: () => void
  onRefresh: () => void
  onSelect: (id: string) => void
  onClose: () => void
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
  listSlot: ReactNode
}

export function NavigationConnector(props: Props) {
  const { t } = useLocale()
  return (
    <NavigationUI
      panelSlot={
        <>
          {props.open && (
            <div className="navigation-backdrop" aria-hidden="true" onClick={props.onClose} />
          )}
          <aside
            id="saved-servers"
            className={props.open ? 'navigation-open' : ''}
            role={props.open ? 'dialog' : undefined}
            aria-modal={props.open || undefined}
            aria-label={t('Saved servers')}
            onKeyDown={props.onKeyDown}
          >
            <button id="navigation-close" className="navigation-close" onClick={props.onClose}>
              {t('Close navigation')}
            </button>
            <label>
              {t('Connection')}
              <select
                disabled={props.busy || !props.rows.length}
                value={props.row?.id ?? ''}
                onChange={(e) => props.onSelect(e.currentTarget.value)}
              >
                <option value="" disabled>
                  {t('Select a server')}
                </option>
                {props.rows.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} · {engineLabel(item)} · {t(label(item.environment))}
                  </option>
                ))}
              </select>
            </label>
            <div className="server-actions">
              {props.canCreate && (
                <button className="selected" disabled={props.busy} onClick={props.onCreate}>
                  {t('Add connection')}
                </button>
              )}
              <button disabled={props.busy} onClick={props.onRefresh}>
                {t('Refresh')}
              </button>
            </div>
            {props.listSlot}
          </aside>
        </>
      }
    />
  )
}
