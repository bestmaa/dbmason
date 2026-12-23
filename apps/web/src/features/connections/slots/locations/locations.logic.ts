import { engineLabel, label } from '../../connections.logic'
import type { Saved } from '../../connections.logic'
import { requestLocations } from './locations.api'
import type { LocationItem } from './locations.api'
export type { Location, LocationListing } from './locations.api'
export { requestLocations }
export type Entry = {
  item: LocationItem
  row: Saved
  name: string
  engine: string
  environment: string
  critical: boolean
}

export function entries(items: LocationItem[], rows: Saved[]): Entry[] {
  return items.flatMap((item) => {
    const row = rows.find(
      (candidate) =>
        candidate.id === item.connection.id &&
        candidate.revision === item.connection.revision &&
        candidate.capabilities.read,
    )
    if (!row) return []
    return [
      {
        item,
        row,
        name: [row.name, item.database, engineLabel(row), label(row.environment)].join(' · '),
        engine: engineLabel(row),
        environment: label(row.environment),
        critical: row.environment === 'production' || row.environment === 'unknown',
      },
    ]
  })
}
export function failure(error: unknown) {
  const code = error instanceof Error ? error.message : ''
  const messages: Record<string, string> = {
    '401': 'Session expired. Sign in again.',
    '403': 'Locations are unavailable for this role.',
    '409': 'Location changed or is no longer verified. Refresh and read the database again.',
    '429': 'The favorites limit was reached. Remove an existing favorite.',
  }
  return messages[code] ?? 'Could not load or update workspace locations.'
}
