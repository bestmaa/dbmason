import { ActivityUI } from './Activity.ui'
import { useActivity } from './useActivity'
import type { Saved } from '../../connections.logic'
import { useLocale } from '../../../../shared/capabilities/locale/useLocale'
export function ActivityConnector({ row }: { row: Saved }) {
  const { t, number } = useLocale()
  const { data, busy, message, refresh } = useActivity(row)
  return (
    <ActivityUI
      busy={busy}
      message={t(message)}
      title={t('Server activity')}
      description={t(
        'Read a server-wide snapshot with the saved login. Session counts include this check.',
      )}
      refreshLabel={t('Refresh activity')}
      loadingLabel={t('Reading statistics…')}
      onRefresh={() => void refresh()}
      statsSlot={
        data ? (
          <dl className="server-stats">
            <div>
              <dt>{t('Connected sessions')}</dt>
              <dd>{number(data.sessions)}</dd>
            </div>
            <div>
              <dt>{t('Connection limit')}</dt>
              <dd>{number(data.capacity)}</dd>
            </div>
            <div>
              <dt>{t('Uptime')}</dt>
              <dd>
                {t('{hours}h {minutes}m {seconds}s', {
                  hours: number(Math.floor(data.uptime / 3600)),
                  minutes: number(Math.floor((data.uptime % 3600) / 60)),
                  seconds: number(data.uptime % 60),
                })}
              </dd>
            </div>
          </dl>
        ) : null
      }
    />
  )
}
