import { useLocale } from '../../../../shared/capabilities/locale/useLocale'
import type { Draft, Saved } from '../../connections.logic'
import { ReviewUI } from './Review.ui'

type Props = {
  row: Saved | undefined
  draft: Draft
  busy: boolean
  replacing: boolean
  commit: () => void
  cancel: () => void
}

export function ReviewConnector({ row, draft, busy, replacing, commit, cancel }: Props) {
  const { t } = useLocale()
  const labels = [
    ['Name', row?.name, draft.name],
    ['Engine', row?.engine, draft.engine],
    ['Host', row?.target?.host, draft.target.host],
    ['Port', row?.target?.port, draft.target.port],
    ['TLS', row?.target?.sslMode, draft.target.sslMode],
    ['Database', row?.target?.database, draft.target.database],
    ['Management user', row?.target?.username, draft.target.username],
    ['Password', row ? t('Saved') : null, t(replacing ? 'Replace' : 'Keep saved')],
    ['External host', row?.external?.host, draft.external?.host],
    ['External port', row?.external?.port, draft.external?.port],
    ['External TLS', row?.external?.sslMode, draft.external?.sslMode],
  ]
  return (
    <ReviewUI
      description={t(
        'Verify the proposed login before saving. The external address is for templates only.',
      )}
      tableSlot={
        <table>
          <thead>
            <tr>
              <th>{t('Setting')}</th>
              <th>{t('Before')}</th>
              <th>{t('After')}</th>
            </tr>
          </thead>
          <tbody>
            {labels.map(([label, before, after]) => (
              <tr key={label}>
                <th>{t(String(label))}</th>
                <td>{before ?? '—'}</td>
                <td>{after ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
      actionSlot={
        <div className="server-actions">
          <button className="selected" disabled={busy} onClick={commit}>
            {t('Verify and save')}
          </button>
          <button disabled={busy} onClick={cancel}>
            {t('Cancel')}
          </button>
        </div>
      }
    />
  )
}
