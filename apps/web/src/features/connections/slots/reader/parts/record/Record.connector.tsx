import { RecordUI } from './Record.ui'
import { useRecord } from './useRecord'
import type { Props, Snapshot } from './useRecord'

type State = Omit<ReturnType<typeof useRecord>, 'attach'>
function Unlock({ state }: { state: State }) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        state.unlock(event.currentTarget)
      }}
    >
      <h3>Verify access</h3>
      <p>
        Use the same database login. The password stays in memory for up to one minute to recheck
        this record every five seconds and before copying. Closing the drawer ends these checks.
      </p>
      <label>
        Record password
        <input type="password" required autoComplete="off" maxLength={4096} disabled={state.busy} />
      </label>
      <button type="submit" disabled={state.busy}>
        {state.busy ? 'Checking…' : 'View record'}
      </button>
    </form>
  )
}
function Fields({ state, record }: { state: State; record: Snapshot }) {
  return (
    <dl>
      {record.fields.map(({ name, value, partial }, i) => (
        <div key={name}>
          <dt>
            <bdi>{name}</bdi>
            {!partial && value !== null && (
              <button
                type="button"
                aria-label={'Copy ' + name}
                disabled={state.busy}
                onClick={() => state.copy(i)}
              >
                Copy
              </button>
            )}
          </dt>
          <dd>
            {partial ? (
              <em>Truncated · Value omitted</em>
            ) : value === null ? (
              <em>NULL</em>
            ) : value === '' ? (
              <em>Empty string</em>
            ) : (
              <pre dir="auto">{value}</pre>
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}
function Details({ state, record }: { state: State; record: Snapshot }) {
  return (
    <>
      <div className="record-tabs" role="group" aria-label="Record format">
        <button type="button" aria-pressed={!state.json} onClick={() => state.setJson(false)}>
          Form
        </button>
        <button type="button" aria-pressed={state.json} onClick={() => state.setJson(true)}>
          JSON
        </button>
      </div>
      <div className="record-content" tabIndex={0}>
        {record.request.operation.clipped.length > 0 && (
          <p className="record-warning">
            Values longer than the preview limit are omitted. Use the grid’s cell reader where a
            visible integer key allows it.
          </p>
        )}
        {state.json ? (
          <>
            <p>
              Non-null values are strings to preserve exact digits, timestamps and JSON text.
              Truncated fields are listed separately.
            </p>
            <pre aria-label="Record JSON">{record.json}</pre>
          </>
        ) : (
          <Fields record={record} state={state} />
        )}
      </div>
    </>
  )
}
export function RecordConnector(props: Props) {
  const { attach, ...state } = useRecord(props)
  const { record } = props
  return (
    <dialog
      className="record-drawer"
      aria-labelledby="record-title"
      ref={attach}
      onCancel={(event) => {
        event.preventDefault()
        state.dismiss()
      }}
    >
      <RecordUI
        onClose={state.dismiss}
        headingSlot={
          <>
            <span>
              Read only · <bdi>{record.table}</bdi>
            </span>
            <p className="record-context">{record.context}</p>
            <h2 id="record-title">Record {record.number}</h2>
          </>
        }
        contentSlot={
          state.ready ? <Details state={state} record={record} /> : <Unlock state={state} />
        }
        statusSlot={
          state.ready ? (
            <>
              {record.fields.length} visible fields ·{' '}
              {state.message || 'Access expires after one minute'}
            </>
          ) : (
            'Only approved fields from this page are shown.'
          )
        }
      />
    </dialog>
  )
}
