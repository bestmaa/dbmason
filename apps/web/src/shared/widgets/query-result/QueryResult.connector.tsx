import { QueryResultUI } from './QueryResult.ui'
type Result = { columns: string[]; rows: (string | null)[][]; truncated: boolean }
type Props = { result: Result | null; partial: boolean; elapsed: number | null }

export function QueryResultConnector({ result, partial, elapsed }: Props) {
  const status = result
    ? result.rows.length +
      ' rows' +
      (partial ? ' received · Query running; partial result' : '') +
      (elapsed !== null ? ' · ' + elapsed + ' ms' : '') +
      (result.truncated ? ' · Result truncated' : '')
    : partial
      ? 'Waiting for query rows…'
      : elapsed !== null
        ? elapsed + ' ms'
        : ''
  if (!status) return null
  return (
    <QueryResultUI
      status={status}
      gridSlot={
        result ? (
          <div className="read-grid" aria-busy={partial}>
            <table>
              <thead>
                <tr>
                  {result.columns.map((name, index) => (
                    <th key={index}>{name}</th>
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
