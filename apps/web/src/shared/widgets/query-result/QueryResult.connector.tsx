import { useLocale } from '../../capabilities/locale/useLocale'
import { QueryResultUI } from './QueryResult.ui'
type Result = { columns: string[]; rows: (string | null)[][]; truncated: boolean }
type Props = {
  result: Result | null
  partial: boolean
  elapsed: number | null
  catalog?: boolean
  filtered?: boolean
}

export function QueryResultConnector({ result, partial, elapsed, catalog, filtered }: Props) {
  const { t, number } = useLocale()
  const empty = catalog
    ? t('No objects are visible to this login.')
    : filtered
      ? t('No visible rows match these filters.')
      : t('This read returned no visible rows.')
  const status = result
    ? (result.rows.length || partial || result.truncated
        ? t('{count} rows', { count: number(result.rows.length) })
        : empty) +
      (partial ? ' ' + t('received · Query running; partial result') : '') +
      (elapsed !== null ? ' · ' + t('{ms} ms', { ms: number(elapsed) }) : '') +
      (result.truncated
        ? ' · ' +
          (catalog
            ? t('Result truncated. Use the object explorer to narrow the list.')
            : t(
                'Result truncated by a row, cell or byte limit. Select fewer rows or shorter values.',
              ))
        : '')
    : partial
      ? t('Waiting for query rows…')
      : elapsed !== null
        ? t('{ms} ms', { ms: number(elapsed) })
        : ''
  if (!status) return null
  return (
    <QueryResultUI
      resultLabel={t('Query result')}
      status={status}
      gridSlot={
        result ? (
          <div className="read-grid" aria-busy={partial}>
            <table>
              <thead>
                <tr>
                  {result.columns.map((name, index) => (
                    <th key={index} scope="col">
                      {catalog ? t(name) : name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.rows.map((row, index) => (
                  <tr key={index}>
                    {row.map((value, column) => (
                      <td key={column}>{value ?? <em>NULL</em>}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null
      }
    />
  )
}
