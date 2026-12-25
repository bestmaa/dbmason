import { useLocale } from '../../../../shared/capabilities/locale/useLocale'
import { ChunkConnector } from './parts/chunk/Chunk.connector'
import { RecordConnector } from './parts/record/Record.connector'
import { InspectorConnector } from './parts/inspector/Inspector.connector'
import { FiltersConnector } from './parts/filters/Filters.connector'
import { GridConnector } from './parts/grid/Grid.connector'
import { BranchConnector } from './parts/branch/Branch.connector'
import { QueryConnector } from './parts/query/Query.connector'
import { ReportConnector } from './parts/report/Report.connector'
import { QueryResultConnector } from '../../../../shared/widgets/query-result/QueryResult.connector'
import { BoundedExportConnector } from '../../../../shared/widgets/bounded-export/BoundedExport.connector'
import { FieldsConnector, ModeSelector } from './parts/fields/Fields.connector'
import { ReaderUI } from './Reader.ui'
import { useReader } from './hooks/useReader'
import type { Source, Mode, ReaderContext } from './hooks/useReader'
type Props = {
  actor: (signal: AbortSignal) => Promise<boolean>
  source: Source
  initial: Mode
  identify: (value: string) => void
  onBack: () => void
  canExport: boolean
  context: ReaderContext
}
export function ReaderConnector(props: Props) {
  const { t } = useLocale()
  const { actor, source, onBack, initial, identify, canExport, context } = props
  const state = useReader(source, initial, identify, context)
  const paged = state.mode === 'rows' || (state.mode === 'explore' && state.branch.table)
  const mysql = source.engine === 'mysql'
  const workspace = {
    source,
    seed: state.target,
    onTarget: state.onQueryTarget,
    onActivity: context.activity,
  }
  if (state.mode === 'query' || state.mode === 'report')
    return (
      <ReaderUI
        readOnlyLabel={t('· Read only')}
        safetyHint={t(
          'Use a restricted login. Page reads clear the password. Record checks ask separately.',
        )}
        backLabel={t('Back to connection')}
        engine={mysql ? 'MySQL' : 'PostgreSQL'}
        hint={
          state.mode === 'report'
            ? t('Build a read-only report from authorized fields and explicit relationships.')
            : t(
                'Run independent read-only SQL queries using an explicitly selected database login.',
              )
        }
        onBack={onBack}
        message=""
        formSlot={
          <>
            <ModeSelector state={state} />
            {state.mode === 'report' ? (
              <ReportConnector {...workspace} canExport={canExport} />
            ) : (
              <QueryConnector {...workspace} />
            )}
          </>
        }
        resultSlot={null}
      />
    )
  return (
    <ReaderUI
      readOnlyLabel={t('· Read only')}
      safetyHint={t(
        'Use a restricted login. Page reads clear the password. Record checks ask separately.',
      )}
      backLabel={t('Back to connection')}
      engine={mysql ? 'MySQL' : 'PostgreSQL'}
      onBack={onBack}
      message={t(state.outcome?.message ?? '')}
      hint={
        initial === 'relationships'
          ? t('Follow complete foreign keys. Enter the temporary password again for each read.')
          : initial === 'structure'
            ? t(
                'Inspect columns, defaults, keys and indexes. Default values and definitions stay hidden.',
              )
            : state.mode === 'explore'
              ? t(
                  'Start with one accessible database. Enter the password before opening each level.',
                )
              : t('Browse visible tables or run a limited SELECT.')
      }
      formSlot={
        <form
          method="post"
          onChange={(event) => {
            const input = event.target
            if (
              input instanceof HTMLInputElement ||
              input instanceof HTMLTextAreaElement ||
              input instanceof HTMLSelectElement
            )
              state.reset(event.currentTarget, input.name)
          }}
          onSubmit={(event) => {
            event.preventDefault()
            void state.submit(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter)
          }}
        >
          {state.outcome?.retry && (
            <div className="sheet-line">
              <span>{t('Enter the temporary password again to retry this read.')}</span>
              <button name="step" value="retry">
                {t('Retry read')}
              </button>
            </div>
          )}
          <fieldset>
            <FieldsConnector state={state} mysql={mysql} />
            {state.mode === 'explore' && (
              <BranchConnector
                onSearch={state.search}
                server={source.name}
                branch={state.branch}
                level={state.level}
                data={state.result}
              />
            )}
            {state.mode === 'explore' && state.branch.table && (
              <label>
                {t('Row limit')}
                <input name="limit" type="number" min="1" max="200" defaultValue="50" required />
              </label>
            )}
          </fieldset>
          {paged && !state.busy && !state.cursor.cell && state.cursor.fields.length > 0 && (
            <FiltersConnector
              fields={state.cursor.fields}
              criteria={state.cursor.criteria}
              onEdit={state.revise}
            />
          )}
          {state.outcome?.denied && (
            <button type="button" onClick={(event) => state.changeLogin(event.currentTarget.form)}>
              {t('Change login')}
            </button>
          )}
          {paged &&
            !state.outcome?.retry &&
            (state.mode === 'explore' || state.busy || state.result) && (
              <button name="step" value="page-refresh">
                {t('Refresh page')}
              </button>
            )}
          {state.busy ? (
            <button type="button" onClick={state.cancel}>
              {t('Cancel read')}
            </button>
          ) : (
            state.mode !== 'explore' &&
            !state.outcome?.retry &&
            !(paged && state.result) && (
              <button type="submit">
                {state.cursor.link ? t('Back to inspection') : t('Run read')}
              </button>
            )
          )}
          {state.result && 'inspection' in state.result && (
            <InspectorConnector data={state.result} structure={state.mode === 'structure'} />
          )}
          {state.cursor.link && state.result && (
            <p className="linked-title">
              <strong>{state.cursor.link.name}</strong> {t('· Referenced rows in')}{' '}
              <bdi>{state.cursor.link.schema}</bdi> / <bdi>{state.cursor.link.table}</bdi>{' '}
              {t('· First 32 visible columns')}
            </p>
          )}
          {state.result &&
            'page' in state.result &&
            (state.cursor.cell ? (
              <ChunkConnector data={state.result} cursor={state.cursor} />
            ) : (
              <GridConnector data={state.result} cursor={state.cursor} inspect={state.inspect} />
            ))}
          {state.result &&
            'search' in state.result &&
            !state.result.rows.length &&
            !state.result.page.more &&
            state.cursor.criteria.filters.length > 0 && (
              <button
                type="button"
                onClick={() => state.revise({ ...state.cursor.criteria, filters: [] })}
              >
                {t('Clear filters')}
              </button>
            )}
        </form>
      }
      resultSlot={
        state.drawer ? (
          <RecordConnector {...state.drawer} actor={actor} />
        ) : (
          <>
            {state.result &&
              !('page' in state.result) &&
              !('inspection' in state.result) &&
              (state.mode !== 'explore' || state.branch.table) && (
                <QueryResultConnector
                  result={state.result}
                  partial={false}
                  elapsed={null}
                  catalog={state.mode === 'catalog'}
                />
              )}
            {canExport && state.exportReview && !state.busy && (
              <BoundedExportConnector review={state.exportReview} onActivity={context.activity} />
            )}
          </>
        )
      }
    />
  )
}
