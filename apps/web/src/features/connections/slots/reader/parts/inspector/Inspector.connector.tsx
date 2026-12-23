import { useLocale } from '../../../../../../shared/capabilities/locale/useLocale'
import { InspectorUI } from './Inspector.ui'
import type { Inspection } from '../../reader.logic'
import type { ReactNode } from 'react'

type Details = Inspection['inspection']
type TableProps = { title: string; labels: string[]; rows: ReactNode[][]; incomplete: boolean }
function Section({ title, labels, rows, incomplete }: TableProps) {
  const { t } = useLocale()
  return (
    <>
      <h3>
        {title}{' '}
        <small>
          {rows.length} {t('visible')}
        </small>
      </h3>
      {incomplete && (
        <p className="incomplete">
          {t('Some {objects} are unavailable or outside the display limit.', {
            objects: title.toLowerCase(),
          })}
        </p>
      )}
      {!incomplete && !rows.length && (
        <p>{t('No {objects} reported.', { objects: title.toLowerCase() })}</p>
      )}
      {rows.length > 0 && (
        <div className="read-grid" role="region" aria-label={title} tabIndex={0}>
          <table aria-label={title}>
            <thead>
              <tr>
                {labels.map((label) => (
                  <th key={label} scope="col">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
function Indexes({ details }: { details: Details }) {
  const { t } = useLocale()
  const fields = (names: string[]) =>
    names.map((name, i) => (
      <div key={i}>
        {i + 1}. <bdi>{name}</bdi>
      </div>
    ))
  return (
    <Section
      title={t('Keys and indexes')}
      labels={['Name', 'Kind', 'Method', 'Key columns', 'Included'].map((label) => t(label))}
      incomplete={details.indexesIncomplete}
      rows={details.indexes.map((item) => [
        <bdi key="index">{item.name}</bdi>,
        item.kind,
        item.method,
        fields(item.fields),
        item.included.length ? fields(item.included) : '—',
      ])}
    />
  )
}
function Relationships({ details }: { details: Details }) {
  const { t } = useLocale()
  return (
    <Section
      title={t('Outgoing foreign keys')}
      labels={['Constraint', 'Namespace', 'Table', 'Source → Target', 'Records'].map((label) =>
        t(label),
      )}
      incomplete={details.linksIncomplete}
      rows={details.links.map((link, i) => [
        <bdi key="constraint">{link.name}</bdi>,
        <bdi key="schema">{link.schema}</bdi>,
        <bdi key="table">{link.table}</bdi>,
        <div key="mapping">
          {link.source.map((name, j) => (
            <div key={j} className="mapping">
              <bdi>{name}</bdi>
              <span>→</span>
              <bdi>{link.target[j]}</bdi>
            </div>
          ))}
        </div>,
        <button
          key="follow"
          name="step"
          value={'link-' + i}
          aria-label={t('Show referenced rows for {name}', { name: link.name })}
        >
          {t('Show referenced rows')}
        </button>,
      ])}
    />
  )
}
export function InspectorConnector({ data, structure }: { data: Inspection; structure: boolean }) {
  const { t, locale } = useLocale()
  const details = data.inspection
  return (
    <InspectorUI
      objectLabel={t('Object details')}
      summarySlot={
        <>
          <strong>
            {details.kind === 'View' && locale === 'hi' ? t('view') : t(details.kind)}
          </strong>
          <span>{t(details.policy)}</span>
          {details.kind === 'View' && <span>{t('Definition hidden')}</span>}
        </>
      }
      columnsSlot={
        structure && (
          <Section
            title={t('Columns')}
            labels={data.columns.map((label) => t(label))}
            rows={data.rows}
            incomplete={details.columnsIncomplete}
          />
        )
      }
      indexesSlot={structure && <Indexes details={details} />}
      linksSlot={<Relationships details={details} />}
    />
  )
}
