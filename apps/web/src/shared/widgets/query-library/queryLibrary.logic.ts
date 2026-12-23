import type {
  LibraryMetadata,
  LibraryTarget,
} from '../../capabilities/query-library/queryLibrary.api'

export function libraryFailure(error: unknown) {
  const code = error instanceof Error ? error.message : ''
  return (
    (
      {
        '400': 'Check the query name, target, draft and retention.',
        '401': 'Session expired. Sign in again.',
        '403': 'This query target is unavailable.',
        '409':
          'Query unavailable or changed. It may have expired or been deleted. Refresh and reopen the latest version, or save as new.',
        '429': 'The query library is full or busy. Delete unused entries or try again.',
        '503': 'The query library is temporarily unavailable.',
      } as Record<string, string>
    )[code] ?? 'Could not complete the query library request.'
  )
}

export function describeTarget(target: LibraryTarget) {
  return (
    target.engine +
    ' · ' +
    target.database +
    ' / ' +
    target.user +
    (target.host ? '@' + target.host : '')
  )
}

export function dateText(seconds: number) {
  return new Date(seconds * 1000).toLocaleString()
}

export function retentionDefault(item: LibraryMetadata | undefined) {
  return item?.expiresAt == null
    ? ''
    : String(Math.max(1, Math.min(365, Math.ceil((item.expiresAt - item.updatedAt) / 86400))))
}
