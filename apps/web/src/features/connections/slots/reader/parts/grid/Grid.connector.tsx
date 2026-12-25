import { useLocale } from '../../../../../../shared/capabilities/locale/useLocale'
import { GridUI } from './Grid.ui'
import { emptyPage, useGrid } from './useGrid'
import type { Cursor, PageData } from '../../reader.logic'

type Props = {
  data: PageData
  cursor: Cursor
  inspect: (row: number, origin: HTMLButtonElement) => void
}
type Grid = ReturnType<typeof useGrid>
function Controls({ data, grid }: Props & { grid: Grid }) {
  const { t } = useLocale()
  const count = grid.selected.length
  return (
    <div className="sheet-controls">
      <span>
        {data.columns.length} {t('of')} {data.page.choices.length} {t('columns')}
      </span>
      <details>
        <summary>{t('Columns')}</summary>
        <div className="sheet-picker">
          <div className="sheet-line">
            <strong>
              {count} {t('/ 32 selected')}
            </strong>
            <button type="button" onClick={grid.clear}>
              {t('Clear selection')}
            </button>
          </div>
          <div className="sheet-options">
            {data.page.choices.map((name) => {
              const checked = grid.selected.includes(name)
              return (
                <label key={name}>
                  <input
                    type="checkbox"
                    name="pick"
                    value={name}
                    checked={checked}
                    onChange={() => grid.toggle(name)}
                    disabled={!checked && count >= 32}
                  />
                  <bdi>{name}</bdi>
                </label>
              )
            })}
          </div>
          <button name="step" value="page-columns" disabled={!count}>
            {t('Apply columns')}
          </button>
        </div>
      </details>
    </div>
  )
}
function Table({ data, grid, inspect, cursor }: Props & { grid: Grid }) {
  const { t } = useLocale()
  const { columns, rows } = data
  return (
    <div
      className="read-grid windowed"
      role="region"
      aria-label={t('Scrollable rows')}
      tabIndex={0}
      onScroll={(event) => grid.setTop(event.currentTarget.scrollTop)}
    >
      <table
        aria-rowcount={rows.length + 1}
        style={{ width: grid.widths.reduce((a, b) => a + b, 84) }}
      >
        <colgroup>
          <col style={{ width: 84 }} />
          {grid.widths.map((width, i) => (
            <col key={columns[i]} style={{ width }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th scope="col" className="record-pin">
              {t('Record')}
            </th>
            {columns.map((name, i) => (
              <th scope="col" key={name}>
                <bdi title={name}>{name}</bdi>
                <span
                  role="separator"
                  aria-label={t('Resize {name}', { name })}
                  aria-orientation="vertical"
                  tabIndex={0}
                  aria-valuenow={grid.widths[i]}
                  aria-valuemin={88}
                  aria-valuemax={720}
                  {...grid.grip(i)}
                />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.first > 0 && (
            <tr aria-hidden="true" className="spacer" style={{ height: grid.first * 36 }}>
              <td colSpan={columns.length + 1} />
            </tr>
          )}
          {rows.slice(grid.first, grid.end).map((values, i) => {
            const row = grid.first + i
            return (
              <tr key={row} aria-rowindex={row + 2}>
                <td className="record-pin">
                  <button
                    type="button"
                    aria-label={t('Inspect row {n}', { n: cursor.offset + row + 1 })}
                    aria-haspopup="dialog"
                    onClick={(event) => {
                      grid.setInspect(undefined)
                      inspect(row, event.currentTarget)
                    }}
                  >
                    {t('View')} {cursor.offset + row + 1}
                  </button>
                </td>
                {values.map((value, col) => {
                  const partial = grid.clipped.has(row * columns.length + col)
                  const displayed =
                    value === null ? <em>NULL</em> : value === '' ? <em>{t('Empty')}</em> : value
                  return (
                    <td
                      key={columns[col]}
                      aria-selected={grid.inspect?.row === row && grid.inspect.col === col}
                    >
                      <button
                        type="button"
                        className="sheet-value"
                        onClick={() => grid.setInspect({ row, col })}
                      >
                        <bdi>{displayed}</bdi>
                        {partial && <small>{t('Preview')}</small>}
                      </button>
                    </td>
                  )
                })}
              </tr>
            )
          })}
          {grid.end < rows.length && (
            <tr
              aria-hidden="true"
              className="spacer"
              style={{ height: (rows.length - grid.end) * 36 }}
            >
              <td colSpan={columns.length + 1} />
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
function Inspect({ data, grid, cursor }: Props & { grid: Grid }) {
  const { t } = useLocale()
  if (!grid.inspect) return null
  const { row, col } = grid.inspect
  const partial = grid.clipped.has(row * data.columns.length + col)
  const text = data.rows[row]?.[col]
  if (text === undefined) return null
  return (
    <section className="sheet-detail" aria-label={t('Selected cell')}>
      <div className="sheet-line">
        <strong>
          <bdi>{data.columns[col]}</bdi> {t('· Row')} {cursor.offset + row + 1}
        </strong>
        <button type="button" onClick={() => grid.setInspect(undefined)}>
          {t('Close cell')}
        </button>
      </div>
      {partial && <p>{t('Preview only · First 1,024 characters')}</p>}
      <pre>{text === null ? <em>NULL</em> : text === '' ? <em>{t('Empty string')}</em> : text}</pre>
      {partial &&
        (data.page.key ? (
          <button name="step" value={'page-cell-' + row + '-' + col}>
            {t('Load cell')}
          </button>
        ) : (
          <small>{t('Full cell reads need a direct table page and a visible integer key.')}</small>
        ))}
    </section>
  )
}
function Pager({ data, cursor }: Props) {
  const { t, number } = useLocale()
  const count = data.rows.length
  const next = cursor.offset + count
  const full = data.page.more && count === cursor.limit
  return (
    <>
      <div className="sheet-line">
        <span role="status">
          {count
            ? t('Rows {start}–{end}', { start: number(cursor.offset + 1), end: number(next) })
            : t(emptyPage(data, cursor))}
          {full ? ' ' + t('· Row limit reached. More available.') : ''}
        </span>
        <div className="sheet-actions">
          <button name="step" value="page-back" disabled={!cursor.offset}>
            {t('Previous page')}
          </button>
          <button
            name="step"
            value="page-next"
            disabled={!data.page.more || !count || next > 100000}
          >
            {t('Next page')}
          </button>
        </div>
      </div>
      {data.page.more && next > 100000 && <p>{t('Offset limit reached. Narrow the request.')}</p>}
      {data.page.more && count < cursor.limit && (
        <p>{t('Page shortened to fit the 1 MiB response limit.')}</p>
      )}
      {data.page.clipped.length > 0 && (
        <p>{t('Preview cells stop at 1,024 characters. Select a cell to inspect it.')}</p>
      )}
      {'search' in data && data.search.order.length > 0 && (
        <small className="read-order">
          {t('Order ·')} <bdi>{data.search.order.join(', ')}</bdi> {t('· NULL last')}
          {data.page.more &&
            (data.search.after.length ? ' ' + t('· Next by cursor') : ' ' + t('· Next by offset'))}
        </small>
      )}
      {!cursor.link && ('search' in data ? !data.search.stable : !data.page.key) && (
        <small>{t('No complete supported primary key. Row order can change between pages.')}</small>
      )}
    </>
  )
}
export function GridConnector(props: Props) {
  const { t } = useLocale()
  const grid = useGrid(props.data)
  return (
    <GridUI
      resultsLabel={t('Browse results')}
      controlsSlot={props.cursor.link ? null : <Controls {...props} grid={grid} />}
      gridSlot={props.data.rows.length ? <Table {...props} grid={grid} /> : null}
      detailSlot={<Inspect {...props} grid={grid} />}
      pagingSlot={<Pager {...props} />}
    />
  )
}
