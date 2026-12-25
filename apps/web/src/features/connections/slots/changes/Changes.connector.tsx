import type { ReactNode } from 'react'
import { useLocale } from '../../../../shared/capabilities/locale/useLocale'
import type { Saved } from '../../connections.api'
import type { Progress, Row } from './changes.types'
import { ChangesUI } from './Changes.ui'
import { useChanges } from './useChanges'
import './changes.css'

type State = ReturnType<typeof useChanges>
type Copy = State['copy']
type Props = Pick<State, 'copy' | 'open' | 'epoch' | 'operation' | 'pending' | 'review' | 'progress' | 'reselect'> & {
  defaultDatabase: string
  error: string
  requestId?: string | undefined
  uncertain: boolean
  number: (value: number) => string
  onToggle: (details: HTMLDetailsElement) => void
  onOperation: (operation: string) => void
  onScope: (form: HTMLFormElement | null) => void
  onCancel: () => void
  onSubmit: (form: HTMLFormElement) => void
}

function Counts({ copy, outcomes, number, batch }: { copy: Copy; outcomes: Progress['outcomes']; number: Props['number']; batch?: boolean }) {
  const counts = Object.entries(copy.outcomes)
    .map(([outcome, label]) => ({ outcome, label, count: outcomes.filter((item) => item === outcome).length }))
    .filter(({ outcome, count }) => outcome !== 'notApplied' && (count > 0 || (batch && ['skipped', 'inserted'].includes(outcome))))
  const failures = outcomes.filter((item) => item === 'conflict' || item === 'invalid' || item === 'notApplied').length
  if (batch) counts.push({ outcome: 'failed', label: copy.failed, count: failures })
  return (
    <dl className="record-changes-counts">
      <div><dt>{copy.source}</dt><dd>{number(outcomes.length)}</dd></div>
      {counts.map(({ label, count }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{number(count)}</dd>
        </div>
      ))}
    </dl>
  )
}

function Values({ label, row, empty }: { label: string; row: Row | null; empty: string }) {
  return (
    <div>
      <strong>{label}</strong>
      {row ? <pre>{JSON.stringify(row, null, 2)}</pre> : <p>{empty}</p>}
    </div>
  )
}

function Review({ copy, review, number }: { copy: Copy; review: NonNullable<Props['review']>; number: Props['number'] }) {
  const { selection, result } = review
  const expected = result.status === 'blocked' ? 0 : result.results.filter((item) => item === 'ready').length
  const details = [
    [copy.operation, copy.operations[selection.operation]],
    [copy.database, selection.database],
    [copy.user, selection.user],
    [copy.schema, selection.schema],
    [copy.table, selection.table],
    [copy.key, result.keys.join(', ') || '—'],
    [copy.duplicates, copy.duplicateChoices[selection.duplicates]],
    [copy.expected, number(expected)],
  ]
  return (
    <section id="record-change-review" aria-label={copy.reviewHeading}>
      <h3>{copy.reviewHeading}</h3>
      <dl className="record-changes-counts">
        {details.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {result.status === 'blocked' && <p role="alert">{copy.blocked}</p>}
      <Counts copy={copy} outcomes={result.results} number={number} batch={selection.operation === 'import'} />
      <ol>
        {selection.rows.map((row, index) => (
          <li key={index}>
            <strong>{copy.outcomes[result.results[index]!]}</strong>
            <div className="record-changes-values">
              <Values label={copy.before} row={result.before[index] ?? null} empty={copy.noRecord} />
              <Values label={copy.after} row={row} empty={copy.noRecord} />
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label>
      {label}
      {children}
    </label>
  )
}

function Target({ copy, defaultDatabase, operation, onOperation, onScope, progress }: Props) {
  const target = progress?.target
  const fields = [
    ['database', copy.database, target?.database ?? defaultDatabase],
    ['user', copy.user, target?.user ?? ''],
    ['schema', copy.schema, target?.schema ?? 'public'],
    ['table', copy.table, target?.table ?? ''],
  ] as const
  return (
    <>
      <Field label={copy.operation}>
        <select name="operation" value={operation} onChange={(event) => {
          onScope(event.currentTarget.form)
          onOperation(event.currentTarget.value)
        }}>
          {Object.entries(copy.operations).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </Field>
      <div className="record-changes-values">
        {fields.map(([name, label, value]) => (
          <Field key={name} label={label}>
            <input name={name} required defaultValue={value} maxLength={63} onChange={(event) => onScope(event.currentTarget.form)} />
          </Field>
        ))}
      </div>
      {operation === 'import' ? (
        <>
          <Field label={copy.file}>
            <input name="file" required type="file" accept=".csv,.json,text/csv,application/json" aria-describedby="record-import-help" />
          </Field>
          <p id="record-import-help">{copy.fileHelp} {copy.full}</p>
          <Field label={copy.duplicates}>
            <select name="duplicates" defaultValue={target?.duplicates}>
              {Object.entries(copy.duplicateChoices).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </Field>
        </>
      ) : (
        <>
          <Field label={copy.record}>
            <textarea key={operation} name="records" required rows={4} maxLength={8192} spellCheck={false} aria-describedby="record-change-help" />
          </Field>
          <p id="record-change-help">{operation === 'delete' ? copy.keyOnly : copy.full}</p>
        </>
      )}
    </>
  )
}

function Panel(props: Props) {
  const { copy, open, review, pending, error, progress, number } = props
  const ready = review?.result.status === 'preview' && !!review.result.proof
  return (
    <details id="record-changes" className="record-changes" open={open} onToggle={(event) => props.onToggle(event.currentTarget)}>
      <summary>{copy.title}</summary>
      {open && (
        <ChangesUI intro={copy.intro} bodySlot={<>
          {error && <p id="record-change-error" role="alert">{error}{props.requestId && <> {copy.request} <code>{props.requestId}</code></>}</p>}
          {progress && (
            <div role="status" id="record-change-progress">
              {progress.status !== 'failed' && <strong>{copy[progress.status]}</strong>}
              <Counts copy={copy} outcomes={progress.outcomes} number={number} batch={!!progress.target} />
              {progress.target && <>
                <ol>{progress.outcomes.map((item, index) => <li key={index}>{copy.outcomes[item]}</li>)}</ol>
                {props.operation === 'import' && <p>{copy.resume}</p>}
              </>}
            </div>
          )}
          {!props.uncertain && (
            <form key={props.epoch} id="record-change-form" method="post" autoComplete="off" onSubmit={(event) => {
              event.preventDefault()
              if (!review) props.onSubmit(event.currentTarget)
            }}>
              {review && <Review copy={copy} review={review} number={number} />}
              <fieldset disabled={!!pending}>
                {!review && <Target {...props} />}
                {(!review || ready) && (
                  <Field label={copy.password}>
                    <input key={ready ? 'apply' : 'preview'} name="password" type="password" required maxLength={4096} autoComplete="new-password" />
                  </Field>
                )}
                {ready && <p>{copy.reenter}</p>}
              </fieldset>
              <div className="server-actions">
                {!review && <button id="record-change-preview" type="submit" disabled={!!pending}>{copy.review}</button>}
                {review?.result.status === 'blocked' && props.operation === 'import' && (
                  <button type="button" id="record-change-reselect" onClick={props.reselect}>{copy.reselect}</button>
                )}
                {ready && (
                  <button id="record-change-apply" type="button" disabled={!!pending} onClick={(event) => {
                    const form = event.currentTarget.form
                    if (form?.reportValidity()) props.onSubmit(form)
                  }}>
                    {copy.apply}
                  </button>
                )}
                <button id="record-change-cancel" type="button" disabled={pending === 'apply'} onClick={props.onCancel}>{copy.cancel}</button>
              </div>
              {pending && <p role="status">{pending === 'preview' ? copy.reviewing : copy.applying}</p>}
            </form>
          )}
        </>} />
      )}
    </details>
  )
}

export function ChangesConnector({ row }: { row: Saved }) {
  const { locale, number } = useLocale()
  const state = useChanges(row, locale)
  return (
    <Panel
      {...state}
      defaultDatabase={row.target?.database ?? ''}
      error={state.notice ? state.copy.errors[state.notice.issue] : ''}
      requestId={state.notice?.requestId}
      uncertain={state.notice?.issue === 'uncertain'}
      number={number}
      onToggle={(details) => {
        if (!details.open && state.pending === 'apply') {
          details.open = true
          return
        }
        state.toggle(details.open)
      }}
      onOperation={(value) => {
        if (value === 'insert' || value === 'update' || value === 'delete' || value === 'import') {
          state.setOperation(value)
        }
      }}
      onScope={(form) => {
        for (const field of ['password', 'records', 'file']) {
          const input = form?.elements.namedItem(field)
          if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) input.value = ''
        }
      }}
      onCancel={state.cancel}
      onSubmit={(form) => void state.submit(form)}
    />
  )
}
