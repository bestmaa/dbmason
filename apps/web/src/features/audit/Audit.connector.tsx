import { AuditUI } from './Audit.ui'
import { useAudit } from './useAudit'
export function AuditConnector({ onBack }: { onBack: () => void }) {
  const { missing, page, error, load } = useAudit()
  return (
    <AuditUI
      onBack={onBack}
      onRefresh={() => load(missing)}
      onAll={() => load(false)}
      onMissing={() => load(true)}
      missingPressed={missing ? 'true' : 'false'}
      allPressed={missing ? 'false' : 'true'}
      eventsSlot={
        <>
          {error ? (
            <p role="alert">Audit unavailable. Check your session and review permissions.</p>
          ) : !page ? (
            <p role="status">Loading events…</p>
          ) : (
            <>
              {page.events.length === 0 && <p role="status">No matching events.</p>}
              {page.events.map((event) => (
                <details key={event.id}>
                  <summary>
                    <strong>{event.action}</strong> · {event.engine} ·{' '}
                    {event.at ? event.at + ' UTC' : 'Time unavailable'} ·{' '}
                    {event.actorId ? 'User ' + event.actorId : 'Unauthenticated'}
                    <span
                      className={event.missing || event.outcome === 'failed' ? 'attention' : ''}
                    >
                      {event.missing ? 'Missing completion' : (event.reason ?? event.outcome)}
                    </span>
                  </summary>
                  <div>
                    <p>
                      Request <code>{event.requestId}</code>
                    </p>
                    {event.connectionId !== null && <p>Connection {event.connectionId}</p>}
                    <p>
                      Target <code>{event.target}</code>
                    </p>
                    {event.plan && (
                      <p>
                        Plan <code>{event.plan}</code>
                      </p>
                    )}
                    <p>
                      {event.outcome}
                      {event.durationMs !== null ? ' · ' + event.durationMs.toFixed(1) + ' ms' : ''}
                    </p>
                    {event.export && (
                      <p>
                        {event.export.rows} rows · {event.export.bytes} bytes
                        {event.export.truncated ? ' · Limited export' : ''}
                      </p>
                    )}
                  </div>
                </details>
              ))}
              {page.more && (
                <button onClick={() => load(missing, page?.events.at(-1)?.id)}>Older events</button>
              )}
            </>
          )}
        </>
      }
    />
  )
}
