import { useLocale } from '../../../../../../shared/capabilities/locale/useLocale'
import { RecordUI } from './Record.ui'
import { useRecord } from './useRecord'
import type { Props, Snapshot } from './useRecord'

type State = Omit<ReturnType<typeof useRecord>, 'attach'>
function Unlock({ state }: { state: State }) {
  const { t } = useLocale()
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        state.unlock(event.currentTarget)
      }}
    >
      <h3>{t('Verify access')}</h3>
      <p>
        {t(
          'Use the same database login. The password stays in memory for up to one minute to recheck this record every five seconds and before copying. Closing the drawer ends these checks.',
        )}
      </p>
      <label>
        {t('Record password')}
        <input type="password" required autoComplete="off" maxLength={4096} disabled={state.busy} />
      </label>
      <button type="submit" disabled={state.busy}>
        {state.busy ? t('Checking…') : t('View record')}
      </button>
    </form>
  )
}
function Fields({ state, record }: { state: State; record: Snapshot }) {
  const { t } = useLocale()
  return (
    <dl>
      {record.fields.map(({ name, value, partial }, i) => (
        <div key={name}>
          <dt>
            <bdi>{name}</bdi>
            {!partial && value !== null && (
              <button
                type="button"
                aria-label={t('Copy {name}', { name })}
                disabled={state.busy}
                onClick={() => state.copy(i)}
              >
                {t('Copy')}
              </button>
            )}
          </dt>
          <dd>
            {partial ? (
              <em>{t('Truncated · Value omitted')}</em>
            ) : value === null ? (
              <em>NULL</em>
            ) : value === '' ? (
              <em>{t('Empty string')}</em>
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
  const { t } = useLocale()
  return (
    <>
      <div className="record-tabs" role="group" aria-label={t('Record format')}>
        <button type="button" aria-pressed={!state.json} onClick={() => state.setJson(false)}>
          {t('Form')}
        </button>
        <button type="button" aria-pressed={state.json} onClick={() => state.setJson(true)}>
          JSON
        </button>
      </div>
      <div className="record-content" tabIndex={0}>
        {record.request.operation.clipped.length > 0 && (
          <p className="record-warning">
            {t(
              'Values longer than the preview limit are omitted. Use the grid’s cell reader where a visible integer key allows it.',
            )}
          </p>
        )}
        {state.json ? (
          <>
            <p>
              {t(
                'Non-null values are strings to preserve exact digits, timestamps and JSON text. Truncated fields are listed separately.',
              )}
            </p>
            <pre aria-label={t('Record JSON')}>{record.json}</pre>
          </>
        ) : (
          <Fields record={record} state={state} />
        )}
      </div>
    </>
  )
}
export function RecordConnector(props: Props) {
  const { t } = useLocale()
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
        closeLabel={t('Close record')}
        onClose={state.dismiss}
        headingSlot={
          <>
            <span>
              {t('Read only ·')} <bdi>{record.table}</bdi>
            </span>
            <p className="record-context">
              {record.context.map((value, i) => (i === 1 ? t(value) : value)).join(' / ')}
            </p>
            <h2 id="record-title">
              {t('Record')} {record.number}
            </h2>
          </>
        }
        contentSlot={
          state.ready ? <Details state={state} record={record} /> : <Unlock state={state} />
        }
        statusSlot={
          state.ready ? (
            <>
              {record.fields.length} {t('visible fields ·')}{' '}
              {typeof state.message === 'string'
                ? t(state.message || 'Access expires after one minute')
                : t(state.message.name, state.message.values)}
            </>
          ) : (
            t('Only approved fields from this page are shown.')
          )
        }
      />
    </dialog>
  )
}
