import { useLocale } from '../../shared/capabilities/locale/useLocale'
import { AuditUI } from './Audit.ui'
import { useAudit } from './useAudit'
export function AuditConnector({ onBack }: { onBack: () => void }) {
  const { locale, t, number, date } = useLocale()
  const { missing, page, error, load } = useAudit()
  const time = (value: string | null) => {
    if (!value) return t('Time unavailable')
    const formatted =
      locale === 'en'
        ? value
        : date(value, { dateStyle: 'medium', timeStyle: 'medium', hourCycle: 'h23' })
    return `${formatted} UTC`
  }
  const duration = (value: number) =>
    t('{duration} ms', {
      duration:
        locale === 'en'
          ? value.toFixed(1)
          : number(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    })
  return (
    <AuditUI
      readOnlyCaption={t('Read only')}
      accountLabel={t('My account')}
      title={t('Audit trail')}
      allLabel={t('All events')}
      missingLabel={t('Missing completion')}
      refreshLabel={t('Refresh latest')}
      explanation={t(
        'A missing completion can mean work is still running. Check the live server and match the request and plan before making another change.',
      )}
      onBack={onBack}
      onRefresh={() => load(missing)}
      onAll={() => load(false)}
      onMissing={() => load(true)}
      missingPressed={missing ? 'true' : 'false'}
      allPressed={missing ? 'false' : 'true'}
      eventsSlot={
        <>
          {error ? (
            <p role="alert">{t('Audit unavailable. Check your session and review permissions.')}</p>
          ) : !page ? (
            <p role="status">{t('Loading events…')}</p>
          ) : (
            <>
              {page.events.length === 0 && <p role="status">{t('No matching events.')}</p>}
              {page.events.map((event) => (
                <details key={event.id}>
                  <summary>
                    <strong>{event.action}</strong> · {event.engine} · {time(event.at)} ·{' '}
                    {event.actorId ? t('User {id}', { id: event.actorId }) : t('Unauthenticated')}
                    <span
                      className={event.missing || event.outcome === 'failed' ? 'attention' : ''}
                    >
                      {t(event.missing ? 'Missing completion' : (event.reason ?? event.outcome))}
                    </span>
                  </summary>
                  <div>
                    <p>
                      {t('Request')} <code>{event.requestId}</code>
                    </p>
                    {event.connectionId !== null && (
                      <p>{t('Connection {id}', { id: event.connectionId })}</p>
                    )}
                    <p>
                      {t('Target')} <code>{event.target}</code>
                    </p>
                    {event.plan && (
                      <p>
                        {t('Plan')} <code>{event.plan}</code>
                      </p>
                    )}
                    <p>
                      {t(event.outcome)}
                      {event.durationMs !== null ? ' · ' + duration(event.durationMs) : ''}
                    </p>
                    {event.export && (
                      <p>
                        {t('{rows} rows · {bytes} bytes', {
                          rows: number(event.export.rows, { useGrouping: locale === 'hi' }),
                          bytes: number(event.export.bytes, { useGrouping: locale === 'hi' }),
                        })}
                        {event.export.truncated ? ` · ${t('Limited export')}` : ''}
                      </p>
                    )}
                  </div>
                </details>
              ))}
              {page.more && (
                <button onClick={() => load(missing, page?.events.at(-1)?.id)}>
                  {t('Older events')}
                </button>
              )}
            </>
          )}
        </>
      }
    />
  )
}
