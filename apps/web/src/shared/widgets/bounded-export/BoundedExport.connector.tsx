import { useLocale } from '../../capabilities/locale/useLocale'
import { BoundedExportUI } from './BoundedExport.ui'
import { useBoundedExport } from './useBoundedExport'
import type { ExportReview } from './boundedExport.types'
import './boundedExport.css'

function Review({ review }: { review: ExportReview }) {
  const { t } = useLocale()
  return (
    <dl className="export-review">
      <dt>{t('Target')}</dt>
      <dd>{review.target}</dd>
      <dt>{t('Sources')}</dt>
      <dd>{review.sources.join(', ')}</dd>
      <dt>{t('Selected fields')}</dt>
      <dd>{review.fields.join(', ')}</dd>
      <dt>{t('Filters')}</dt>
      <dd>
        {review.filters.length
          ? review.filters
              .map(({ field, operator, values }) => [field, t(operator), ...values].join(' '))
              .join('; ')
          : t('All permitted rows')}
      </dd>
      <dt>{t('Scope')}</dt>
      <dd>{review.scope.map(({ message, values }) => t(message, values)).join('; ')}</dd>
    </dl>
  )
}
export function BoundedExportConnector({
  review,
  onActivity,
}: {
  review: ExportReview
  onActivity: () => void
}) {
  const { t, number } = useLocale()
  const state = useBoundedExport(review, onActivity)
  const busy = state.phase !== 'idle'
  return (
    <BoundedExportUI
      toggleSlot={
        <button
          type="button"
          aria-expanded={state.visible}
          onClick={state.visible ? state.close : state.show}
        >
          {state.visible
            ? t('Close export review')
            : review.kind === 'report'
              ? t('Export report')
              : t('Export filtered rows')}
        </button>
      }
      reviewSlot={
        state.visible ? (
          <section className="export-panel" aria-label={t('Export review')}>
            <h3>{t('Review bounded export')}</h3>
            <Review review={review} />
            <form
              onSubmit={(event) => {
                event.preventDefault()
                void state.start(event.currentTarget)
              }}
            >
              <div className="read-pair">
                <label>
                  {t('Export format')}
                  <select
                    aria-label={t('Export format')}
                    value={state.format}
                    disabled={busy}
                    onChange={(event) =>
                      state.setFormat(event.currentTarget.value === 'json' ? 'json' : 'csv')
                    }
                  >
                    <option value="csv">CSV</option>
                    <option value="json">JSON</option>
                  </select>
                </label>
                <label>
                  {t('Export maximum rows')}
                  <input
                    type="number"
                    min="1"
                    max={review.maxRows}
                    value={state.rows}
                    required
                    disabled={busy}
                    onChange={(event) => state.setRows(event.currentTarget.value)}
                  />
                </label>
                <label>
                  {t('Export maximum bytes')}
                  <input
                    type="number"
                    min="1024"
                    max="1048576"
                    value={state.bytes}
                    required
                    disabled={busy}
                    onChange={(event) => state.setBytes(event.currentTarget.value)}
                  />
                </label>
              </div>
              <p>
                {t(
                  'Downloads use a fresh authorized read. Limited files are named with a truncated suffix.',
                )}
              </p>
              <label>
                {t('Export password')}
                <input
                  name="exportPassword"
                  type="password"
                  required
                  autoComplete="off"
                  maxLength={4096}
                  disabled={busy}
                />
              </label>
              <div className="export-actions">
                {busy ? (
                  <button
                    type="button"
                    onClick={state.cancel}
                    disabled={state.phase === 'cancelling'}
                  >
                    {state.phase === 'cancelling' ? t('Cancelling export…') : t('Cancel export')}
                  </button>
                ) : (
                  <button type="submit" disabled={!state.valid}>
                    {t('Download export')}
                  </button>
                )}
              </div>
            </form>
            {busy && <p role="status">{t('Preparing export…')}</p>}
            {state.downloaded && (
              <p role="status">
                {t(state.downloaded.truncated ? 'Limited export downloaded' : 'Export downloaded')}{' '}
                ·{' '}
                {t('{rows} rows · {bytes} bytes', {
                  rows: number(state.downloaded.rows),
                  bytes: number(state.downloaded.bytes),
                })}
              </p>
            )}
            {state.message && <p role={state.failed ? 'alert' : 'status'}>{t(state.message)}</p>}
          </section>
        ) : null
      }
    />
  )
}
