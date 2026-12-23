import { useLocale } from '../../../../../../shared/capabilities/locale/useLocale'
import type { Cursor, PageData } from '../../reader.logic'
import { ChunkUI } from './Chunk.ui'
type Props = { data: PageData; cursor: Cursor }
export function ChunkConnector({ data, cursor }: Props) {
  const { t } = useLocale()
  const cell = cursor.cell
  if (!cell) return null
  const text = data.rows[0]?.[0]
  if (text === undefined) return <p role="alert">{t('Cell unavailable')}</p>
  const partial = data.page.clipped.length > 0
  return (
    <ChunkUI
      segmentLabel={t('Cell segment')}
      contentSlot={
        <>
          <strong>
            <bdi>{cell.column}</bdi> {t('· Segment')} {cell.start / 32768 + 1} {t('of up to 4')}
          </strong>
          <p role="status">
            {cell.start ? t('Continuation ·') + ' ' : ''}
            {partial ? t('Truncated · More text remains') : t('End of value')}{' '}
            {t('· Up to 32,768 characters per read')}
          </p>
          <pre>{text === null ? <em>NULL</em> : text}</pre>
          {partial && cell.start === 98304 && (
            <p>{t('Display limit reached. The value is incomplete.')}</p>
          )}
          <div className="sheet-actions">
            <button name="step" value="page-return">
              {t('Back to page')}
            </button>
            <button name="step" value="page-earlier" disabled={!cell.start}>
              {t('Previous segment')}
            </button>
            <button name="step" value="page-later" disabled={!partial || cell.start >= 98304}>
              {t('Next segment')}
            </button>
          </div>
        </>
      }
    />
  )
}
