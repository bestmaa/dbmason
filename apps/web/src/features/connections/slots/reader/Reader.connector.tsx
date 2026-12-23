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
type State = ReturnType<typeof useReader>
function ModeSelector({ state }: { state: State }) {
  return (
    <label>
      Read mode
      <select
        name="mode"
        value={state.mode}
        onChange={(event) => state.setMode(event.target.value as Mode)}
      >
        <option value="catalog">Visible tables</option>
        <option value="explore">Explore objects</option>
        <option value="rows">Browse rows</option>
        <option value="query">SQL query</option>
        <option value="report">Report builder</option>
      </select>
    </label>
  )
}
function Fields({ state, mysql }: { state: State; mysql: boolean }) {
  return (
    <>
      <div className="read-pair">
        <label>
          {state.mode === 'explore' ? 'Starting database' : 'Database'}
          <input name="database" required autoComplete="off" defaultValue={state.target.database} />
        </label>
        <label>
          Database login
          <input name="user" required autoComplete="off" defaultValue={state.target.user} />
        </label>
        {mysql && (
          <label>
            Account host
            <input required name="host" placeholder="localhost" defaultValue={state.target.host} />
          </label>
        )}
      </div>
      {state.mode !== 'structure' && state.mode !== 'relationships' && (
        <ModeSelector state={state} />
      )}
      {(state.mode === 'structure' || state.mode === 'relationships' || state.mode === 'rows') && (
        <div className="read-pair">
          {!mysql && (
            <label>
              Schema
              <input name="schema" required defaultValue="public" />
            </label>
          )}
          <label>
            Table
            <input name="table" required />
          </label>
          {state.mode === 'rows' && (
            <>
              <label>
                Row limit
                <input name="limit" type="number" min="1" max="200" defaultValue="50" required />
              </label>
              <label>
                Offset
                <input
                  value={state.offset}
                  onChange={(event) => state.setOffset(event.currentTarget.value)}
                  name="offset"
                  type="number"
                  min="0"
                  max="100000"
                  required
                />
              </label>
            </>
          )}
        </div>
      )}
      <label>
        Temporary password
        <input type="password" name="password" required autoComplete="off" />
      </label>
    </>
  )
}
export function ReaderConnector(props: Props) {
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
        engine={mysql ? 'MySQL' : 'PostgreSQL'}
        hint={
          state.mode === 'report'
            ? 'Build a read-only report from authorized fields and explicit relationships.'
            : 'Run independent read-only SQL queries using an explicitly selected database login.'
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
      engine={mysql ? 'MySQL' : 'PostgreSQL'}
      onBack={onBack}
      message={state.message}
      hint={
        initial === 'relationships'
          ? 'Follow complete foreign keys. Enter the temporary password again for each read.'
          : initial === 'structure'
            ? 'Inspect columns, defaults, keys and indexes. Default values and definitions stay hidden.'
            : state.mode === 'explore'
              ? 'Start with one accessible database. Enter the password before opening each level.'
              : 'Browse visible tables or run a limited SELECT.'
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
          <fieldset>
            <Fields state={state} mysql={mysql} />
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
                Row limit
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
          {paged && (state.mode === 'explore' || state.busy || state.result) && (
            <button name="step" value="page-refresh">
              Refresh page
            </button>
          )}
          {state.busy ? (
            <button type="button" onClick={state.cancel}>
              Cancel read
            </button>
          ) : (
            state.mode !== 'explore' &&
            !(paged && state.result) && (
              <button type="submit">{state.cursor.link ? 'Back to inspection' : 'Run read'}</button>
            )
          )}
          {state.result && 'inspection' in state.result && (
            <InspectorConnector data={state.result} structure={state.mode === 'structure'} />
          )}
          {state.cursor.link && state.result && (
            <p className="linked-title">
              <strong>{state.cursor.link.name}</strong> · Referenced rows in{' '}
              <bdi>{state.cursor.link.schema}</bdi> / <bdi>{state.cursor.link.table}</bdi> · First
              32 visible columns
            </p>
          )}
          {state.result &&
            'page' in state.result &&
            (state.cursor.cell ? (
              <ChunkConnector data={state.result} cursor={state.cursor} />
            ) : (
              <GridConnector data={state.result} cursor={state.cursor} inspect={state.inspect} />
            ))}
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
                <QueryResultConnector result={state.result} partial={false} elapsed={null} />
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
