import { InspectorUI } from './Inspector.ui'
import type { Inspection } from '../../reader.logic'
import type { ReactNode } from 'react'

type Details = Inspection['inspection']
type TableProps = { title: string; labels: string[]; rows: ReactNode[][]; incomplete: boolean }
function Section({ title, labels, rows, incomplete }: TableProps) {
  return (
    <>
      <h3>
        {title} <small>{rows.length} visible</small>
      </h3>
      {incomplete && (
        <p className="incomplete">
          Some {title.toLowerCase()} are unavailable or outside the display limit.
        </p>
      )}
      {!incomplete && !rows.length && <p>No {title.toLowerCase()} reported.</p>}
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
  const fields = (names: string[]) =>
    names.map((name, i) => (
      <div key={i}>
        {i + 1}. <bdi>{name}</bdi>
      </div>
    ))
  return (
    <Section
      title="Keys and indexes"
      labels={['Name', 'Kind', 'Method', 'Key columns', 'Included']}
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
  return (
    <Section
      title="Outgoing foreign keys"
      labels={['Constraint', 'Namespace', 'Table', 'Source → Target', 'Records']}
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
          aria-label={'Show referenced rows for ' + link.name}
        >
          Show referenced rows
        </button>,
      ])}
    />
  )
}
export function InspectorConnector({ data, structure }: { data: Inspection; structure: boolean }) {
  const details = data.inspection
  return (
    <InspectorUI
      summarySlot={
        <>
          <strong>{details.kind}</strong>
          <span>{details.policy}</span>
          {details.kind === 'View' && <span>Definition hidden</span>}
        </>
      }
      columnsSlot={
        structure && (
          <Section
            title="Columns"
            labels={data.columns}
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
