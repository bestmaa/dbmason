import { MatrixResultsUI } from './MatrixResults.ui'
import { useLocale } from '../../../../../../shared/capabilities/locale/useLocale'
import { evidenceLabel, evidenceSource } from '../../permissions.logic'
import type { useMatrix } from '../../hooks/usePermissions'
import type { Comparison, Selection } from '../../../../connections.logic'
type State = ReturnType<typeof useMatrix>
type Props = { state: State; open: ((selection: Selection) => void) | undefined }
type Report = Props & { report: Comparison }
function Evidence({ report, state, open }: Report) {
  const { t } = useLocale()
  if (!state.selected) return null
  const [index, col] = state.selected
  const row = report.rows[index]
  const cell = row?.cells[col]
  if (!row || !cell) return null
  const { user, host } = row.identity
  const { operation, decision, missing, evidence } = cell
  const { database, schema, table, sequence } = report
  return (
    <section className="action-result" aria-label={t('Permission evidence')}>
      <h3 role="status">
        <span data-result={decision}>{t(decision)}</span>
        {t(report.columns[col]?.[1] ?? '')}
      </h3>
      <p>
        <bdi>{user}</bdi>
        {host && (
          <>
            {' '}
            @ <bdi>{host}</bdi>
          </>
        )}{' '}
        · {[database, schema, table, sequence].filter(Boolean).join(' / ')}
      </p>
      <p>{t(row.reason)}</p>
      <ul>
        {evidence.map(({ requirement, met, source }) => (
          <li key={requirement}>
            <span>
              {evidenceLabel(t, requirement)}
              <small>{evidenceSource(t, source)}</small>
            </span>
            <strong>{met === null ? t('Unknown') : met ? t('Met') : t('Missing')}</strong>
          </li>
        ))}
      </ul>
      {missing.length > 0 && (
        <p>
          {t('Missing ·')} {missing.map((item) => evidenceLabel(t, item)).join(', ')}
        </p>
      )}
      {open && (
        <button
          type="button"
          onClick={() => open({ user, host, operation, database, schema, table, sequence })}
        >
          {t('Open single-action check')}
        </button>
      )}
    </section>
  )
}
export function MatrixResultsConnector({ state, open }: Props) {
  const { t, date, number } = useLocale()
  const report = state.report
  if (!report) return null
  const { page, selected, changePage, select } = state
  const start = page * 3
  const end = Math.min(report.rows.length, start + 3)
  if (state.stale)
    return (
      <p role="status">{t('Snapshot expired. Refresh the comparison to see current rights.')}</p>
    )
  return (
    <MatrixResultsUI
      label={t('Permission matrix')}
      contentSlot={
        <>
          <div className="matrix-tools">
            <h3>{t('Access by login')}</h3>
            <small>
              {t('Read only · {start}–{end} of {total}', {
                start: number(start + 1),
                end: number(end),
                total: number(report.rows.length),
              })}
            </small>
          </div>
          <div
            className="matrix-scroll"
            tabIndex={0}
            role="region"
            aria-label={t('Account actions')}
          >
            <table>
              <thead>
                <tr>
                  <th scope="col">{t('Account')}</th>
                  <th scope="col">{t('Direct pattern')}</th>
                  {report.columns.map(([id, title]) => (
                    <th scope="col" key={id}>
                      {t(title)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.rows.slice(start, end).map((row, i) => {
                  const { user, host } = row.identity
                  const when = new Date(row.observedAt)
                  return (
                    <tr key={start + i}>
                      <th scope="row">
                        <bdi>{user}</bdi>
                        {host && (
                          <>
                            {' '}
                            @ <bdi>{host}</bdi>
                          </>
                        )}
                        <time dateTime={when.toISOString()}>
                          {date(when, { timeStyle: 'medium' })}
                        </time>
                      </th>
                      <td>
                        <strong>{t(row.profile)}</strong>
                        <small>{t(row.reason)}</small>
                      </td>
                      {row.cells.map((cell, j) => (
                        <td key={cell.operation}>
                          <button
                            type="button"
                            aria-pressed={selected?.[0] === start + i && selected[1] === j}
                            data-result={t(cell.decision)}
                            aria-label={[
                              user,
                              host,
                              t(report.columns[j]?.[1] ?? ''),
                              t(cell.decision),
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                            onClick={() => select([start + i, j])}
                          >
                            {t(cell.decision)}
                          </button>
                        </td>
                      ))}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {report.rows.length > 3 && (
            <div className="matrix-tools">
              <button type="button" disabled={page === 0} onClick={() => changePage(page - 1)}>
                {t('Previous logins')}
              </button>
              <button
                type="button"
                disabled={end === report.rows.length}
                onClick={() => changePage(page + 1)}
              >
                {t('Next logins')}
              </button>
            </div>
          )}
          <Evidence state={state} report={report} open={open} />
          <small>
            {t(
              'These checks do not verify passwords or row visibility. No grant can be changed here.',
            )}
          </small>
        </>
      }
    />
  )
}
