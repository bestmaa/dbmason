import { LocationsUI } from './Locations.ui'
import { useLocations } from './useLocations'
import type { Entry, Location } from './useLocations'
import type { Saved } from '../../connections.logic'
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
}: {
  title: string
  items: Entry[]
  state: State
  unavailable: boolean
}) {
  return (
    <section aria-label={title} className="location-list">
      <h3>{title}</h3>
      {state.ready && !items.length && (
        <p>{title === 'Favorites' ? 'No favorites yet.' : 'No recent databases.'}</p>
      )}
      {items.map((entry) => (
        <div className="location-item" key={entry.item.connection.id + '\0' + entry.item.database}>
          <button
            type="button"
            aria-label={'Open ' + entry.name}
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
                <span aria-hidden="true">{entry.critical ? '⚠' : '◇'}</span> {entry.environment}
              </span>
            </small>
          </button>
          <button
            type="button"
            disabled={state.busy || unavailable}
            aria-label={(entry.item.favorite ? 'Remove favorite ' : 'Add favorite ') + entry.name}
            onClick={() => state.favorite(entry)}
          >
            <span aria-hidden="true">{entry.item.favorite ? '★' : '☆'}</span>{' '}
            {entry.item.favorite ? 'Remove favorite' : 'Add favorite'}
          </button>
        </div>
      ))}
    </section>
  )
}
export function LocationsConnector(props: Props) {
  const state = useLocations(props.rows, props.activity, props.onOpen)
  return (
    <LocationsUI
      toggleSlot={
        <button type="button" aria-expanded={state.visible} onClick={state.toggle}>
          Favorites and recent databases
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
                Refresh locations
              </button>
              <button
                type="button"
                disabled={state.busy || props.unavailable || !state.recent.length}
                onClick={state.clearRecent}
              >
                Clear recent databases
              </button>
            </div>
            <List
              title="Favorites"
              items={state.favorites}
              state={state}
              unavailable={props.unavailable}
            />
            <List
              title="Recent databases"
              items={state.recent}
              state={state}
              unavailable={props.unavailable}
            />
            {state.busy && <p role="status">Loading locations…</p>}
            <p role="alert">{state.message}</p>
          </div>
        ) : null
      }
    />
  )
}
