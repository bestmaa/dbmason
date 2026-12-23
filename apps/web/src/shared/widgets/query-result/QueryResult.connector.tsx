import { useLocale } from '../../capabilities/locale/useLocale'
import { QueryResultUI } from './QueryResult.ui'
type Result = { columns: string[]; rows: (string | null)[][]; truncated: boolean }
type Props = { result: Result | null; partial: boolean; elapsed: number | null; catalog?: boolean }

export function QueryResultConnector({ result, partial, elapsed, catalog }: Props) {
  const { t, number } = useLocale()
  const status = result
    ? t('{count} rows', { count: number(result.rows.length) }) +
      (partial ? ' ' + t('received · Query running; partial result') : '') +
      (elapsed !== null ? ' · ' + t('{ms} ms', { ms: number(elapsed) }) : '') +
      (result.truncated ? ' · ' + t('Result truncated') : '')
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
