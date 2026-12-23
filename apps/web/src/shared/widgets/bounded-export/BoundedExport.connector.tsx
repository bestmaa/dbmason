import { BoundedExportUI } from './BoundedExport.ui'
import { useBoundedExport } from './useBoundedExport'
import type { ExportReview } from './boundedExport.types'
import './boundedExport.css'

function Review({ review }: { review: ExportReview }) {
  return (
    <dl className="export-review">
      <dt>Target</dt>
      <dd>{review.target}</dd>
      <dt>Sources</dt>
      <dd>{review.sources.join(', ')}</dd>
      <dt>Selected fields</dt>
      <dd>{review.fields.join(', ')}</dd>
      <dt>Filters</dt>
      <dd>{review.filters.length ? review.filters.join('; ') : 'All permitted rows'}</dd>
      <dt>Scope</dt>
      <dd>{review.scope.join('; ')}</dd>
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
            ? 'Close export review'
            : review.kind === 'report'
              ? 'Export report'
              : 'Export filtered rows'}
        </button>
      }
      reviewSlot={
        state.visible ? (
          <section className="export-panel" aria-label="Export review">
            <h3>Review bounded export</h3>
            <Review review={review} />
            <form
              onSubmit={(event) => {
                event.preventDefault()
                void state.start(event.currentTarget)
              }}
            >
              <div className="read-pair">
                <label>
                  Export format
                  <select
                    aria-label="Export format"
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
                  Export maximum rows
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
                  Export maximum bytes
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
                Downloads use a fresh authorized read. Limited files are named with a truncated
                suffix.
              </p>
              <label>
                Export password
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
                    {state.phase === 'cancelling' ? 'Cancelling export…' : 'Cancel export'}
                  </button>
                ) : (
                  <button type="submit" disabled={!state.valid}>
                    Download export
                  </button>
                )}
              </div>
            </form>
            {busy && <p role="status">Preparing export…</p>}
            {state.message && <p role={state.failed ? 'alert' : 'status'}>{state.message}</p>}
          </section>
        ) : null
      }
    />
  )
}
