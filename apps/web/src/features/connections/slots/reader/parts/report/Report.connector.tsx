import { useLocale } from '../../../../../../shared/capabilities/locale/useLocale'
import type { ReaderTarget, Source } from '../../reader.logic'
import { QueryTargetConnector } from '../../../../../../shared/widgets/query-target/QueryTarget.connector'
import { QueryResultConnector } from '../../../../../../shared/widgets/query-result/QueryResult.connector'
import { ReportSourcesConnector } from '../../../../../../shared/widgets/report-sources/ReportSources.connector'
import { ReportFieldsConnector } from '../../../../../../shared/widgets/report-fields/ReportFields.connector'
import { ReportFiltersConnector } from '../../../../../../shared/widgets/report-filters/ReportFilters.connector'
import { BoundedExportConnector } from '../../../../../../shared/widgets/bounded-export/BoundedExport.connector'
import { ReportUI } from './Report.ui'
import { useReport } from './hooks/useReport'
import './report.css'

type Props = {
  source: Source
  seed: ReaderTarget
  onTarget: (target: ReaderTarget, confirmed: boolean) => void
  canExport: boolean
  onActivity: () => void
}
export function ReportConnector({ source, seed, onTarget, canExport, onActivity }: Props) {
  const { t } = useLocale()
  const state = useReport(source, seed, onTarget, onActivity)
  const { work, draft } = state
  const busy = work.phase !== 'idle'
  return (
    <ReportUI
      reportLabel={t('Read-only report builder')}
      formSlot={
        <form
          onSubmit={(event) => {
            event.preventDefault()
            state.preview()
          }}
        >
          <QueryTargetConnector
            target={state.target}
            mysql={state.mysql}
            canConfirm={state.canConfirm}
            confirmed={state.confirmed}
            label={state.confirmed ? state.targetLabel : t(state.targetLabel)}
            edit={state.editTarget}
            confirm={state.confirm}
            attachPassword={state.attachPassword}
          />
          <p>
            {t(
              'Enter the restricted database login and a fresh password for every field load and preview.',
            )}
          </p>
          <ReportSourcesConnector
            sources={draft.sources}
            joins={draft.joins}
            confirmed={state.confirmed}
            busy={busy}
            loading={work.loading}
            edit={state.changeSource}
            load={state.load}
            add={state.addSource}
            remove={state.removeSource}
            join={state.setJoin}
          />
          <ReportFieldsConnector
            sources={draft.sources}
            fields={draft.fields}
            add={state.addField}
            change={state.setField}
            remove={state.removeField}
          />
          <ReportFiltersConnector
            sources={draft.sources}
            filters={draft.filters}
            add={state.addFilter}
            change={state.setFilter}
            remove={state.removeFilter}
          />
          <div className="report-actions">
            <label className="report-limit">
              {t('Report row limit')}
              <input
                type="number"
                min="1"
                max="100"
                value={draft.limit}
                onChange={(event) => state.setLimit(event.currentTarget.value)}
                required
              />
            </label>
            {work.phase === 'preview' || work.phase === 'cancelling' ? (
              <button
                type="button"
                disabled={work.phase === 'cancelling'}
                onClick={() => void work.cancel()}
              >
                {work.phase === 'cancelling' ? t('Cancelling report…') : t('Cancel report')}
              </button>
            ) : (
              <button type="submit" disabled={!state.canPreview}>
                {t('Preview report')}
              </button>
            )}
            {work.phase === 'loading' && (
              <button type="button" onClick={() => void work.cancel()}>
                {t('Cancel field load')}
              </button>
            )}
            <button type="button" disabled={!work.result || busy} onClick={() => work.stop()}>
              {t('Clear preview')}
            </button>
          </div>
          <small>
            {t(
              'Preview returns at most 100 rows and 1 MiB. Review authorized fields and relationships before running.',
            )}
          </small>
        </form>
      }
      resultSlot={
        <>
          {work.phase === 'preview' && <p role="status">{t('Preparing report preview…')}</p>}
          <p role="alert">{t(work.message)}</p>
          <QueryResultConnector
            result={work.result}
            partial={false}
            elapsed={work.elapsed}
            filtered={draft.filters.length > 0}
          />
          {canExport && state.exportReview && (
            <BoundedExportConnector review={state.exportReview} onActivity={onActivity} />
          )}
        </>
      }
    />
  )
}
