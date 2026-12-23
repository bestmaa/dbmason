import { ActivityUI } from './Activity.ui'
import { useActivity } from './useActivity'
import type { Saved } from '../../connections.logic'
export function ActivityConnector({ row }: { row: Saved }) {
  const { data, busy, message, refresh } = useActivity(row)
  return (
    <ActivityUI
      busy={busy}
      message={message}
      onRefresh={() => void refresh()}
      statsSlot={
        data ? (
          <dl className="server-stats">
            <div>
              <dt>Connected sessions</dt>
              <dd>{data.sessions}</dd>
            </div>
            <div>
              <dt>Connection limit</dt>
              <dd>{data.capacity}</dd>
            </div>
            <div>
              <dt>Uptime</dt>
              <dd>
                {Math.floor(data.uptime / 3600)}h {Math.floor((data.uptime % 3600) / 60)}m{' '}
                {data.uptime % 60}s
              </dd>
            </div>
          </dl>
        ) : null
      }
    />
  )
}
