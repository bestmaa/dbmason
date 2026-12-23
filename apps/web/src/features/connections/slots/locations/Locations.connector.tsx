import { LocationsUI } from './Locations.ui'
import { useLocations } from './useLocations'
import type { Entry, Location } from './useLocations'
import type { Saved } from '../../connections.logic'
import { useLocale, type Translate } from '../../../../shared/capabilities/locale/useLocale'
import './locations.css'

type Props = {
  rows: Saved[]
  activity: number
  unavailable: boolean
  onOpen: (location: Location) => boolean
}
type State = ReturnType<typeof useLocations>
function List({
  title,
  items,
  state,
  unavailable,
  t,
}: {
  title: string
  items: Entry[]
  state: State
  unavailable: boolean
  t: Translate
}) {
  return (
    <section aria-label={t(title)} className="location-list">
      <h3>{t(title)}</h3>
      {state.ready && !items.length && (
        <p>{t(title === 'Favorites' ? 'No favorites yet.' : 'No recent databases.')}</p>
      )}
      {items.map((entry) => {
        const location = [
          entry.row.name,
          entry.item.database,
          entry.engine,
          t(entry.environment),
        ].join(' · ')
        return (
          <div
            className="location-item"
            key={entry.item.connection.id + '\0' + entry.item.database}
          >
            <button
              type="button"
              aria-label={t('Open {location}', { location })}
              disabled={unavailable}
              onClick={() => state.open(entry)}
            >
              <bdi>{entry.row.name}</bdi>
              <span>{entry.item.database}</span>
              <small>
                {entry.engine} ·{' '}
                <span
                  className={
                    entry.critical
                      ? 'navigation-environment navigation-critical'
                      : 'navigation-environment'
                  }
                >
                  <span aria-hidden="true">{entry.critical ? '⚠' : '◇'}</span>{' '}
                  {t(entry.environment)}
                </span>
              </small>
            </button>
            <button
              type="button"
              disabled={state.busy || unavailable}
              aria-label={t(
                entry.item.favorite ? 'Remove favorite {location}' : 'Add favorite {location}',
                { location },
              )}
              onClick={() => state.favorite(entry)}
            >
              <span aria-hidden="true">{entry.item.favorite ? '★' : '☆'}</span>{' '}
              {t(entry.item.favorite ? 'Remove favorite' : 'Add favorite')}
            </button>
          </div>
        )
      })}
    </section>
  )
}
export function LocationsConnector(props: Props) {
  const { t } = useLocale()
  const state = useLocations(props.rows, props.activity, props.onOpen)
  return (
    <LocationsUI
      label={t('Database locations')}
      toggleSlot={
        <button type="button" aria-expanded={state.visible} onClick={state.toggle}>
          {t('Favorites and recent databases')}
        </button>
      }
      panelSlot={
        state.visible ? (
          <div className="location-panel">
            <div className="location-actions">
              <button
                type="button"
                disabled={state.busy || props.unavailable}
                onClick={state.refresh}
              >
                {t('Refresh locations')}
              </button>
              <button
                type="button"
                disabled={state.busy || props.unavailable || !state.recent.length}
                onClick={state.clearRecent}
              >
                {t('Clear recent databases')}
              </button>
            </div>
            <List
              title="Favorites"
              items={state.favorites}
              state={state}
              unavailable={props.unavailable}
              t={t}
            />
            <List
              title="Recent databases"
              items={state.recent}
              state={state}
              unavailable={props.unavailable}
              t={t}
            />
            {state.busy && <p role="status">{t('Loading locations…')}</p>}
            <p role="alert">{t(state.message)}</p>
          </div>
        ) : null
      }
    />
  )
}
