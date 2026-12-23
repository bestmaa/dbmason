import { BranchUI } from './Branch.ui'
type Props = {
  server: string
  branch: { path: string[]; search: string; offset: number; table?: string }
  level: string
  onSearch: (text: string) => void
  data: undefined | { rows: (string | null)[][]; truncated: boolean }
}
export function BranchConnector({ server, branch, level, data, onSearch }: Props) {
  const { path, table, offset, search } = branch
  const list = table ? undefined : data
  const count = list?.rows.length ?? 0
  return (
    <BranchUI
      pathSlot={
        <>
          {[server, ...path].map((name, index) => (
            <button
              type="submit"
              key={index}
              name="step"
              value={'up-' + index}
              aria-label={'Open ' + name}
            >
              <bdi>{name}</bdi>
            </button>
          ))}
          {table && (
            <strong>
              Relation · <bdi>{table}</bdi>
            </strong>
          )}
        </>
      }
      searchSlot={
        <label>
          Search {level}
          <input
            type="search"
            name="search"
            maxLength={128}
            value={search}
            onChange={(event) => onSearch(event.currentTarget.value)}
            placeholder="Contains text"
          />
        </label>
      }
      submitSlot={
        <button type="submit">
          {data ? 'Refresh' : search ? 'Search' : !path.length ? 'Load databases' : 'Refresh'}
        </button>
      }
      summarySlot={
        list && (
          <p role="status">
            {count
              ? offset +
                1 +
                '–' +
                (offset + count) +
                ' · ' +
                level +
                (list.truncated ? ' · More available' : '')
              : 'No visible matches.'}
          </p>
        )
      }
      nodesSlot={
        list &&
        count > 0 && (
          <ul>
            {list.rows.map(([name, kind], i) => (
              <li key={name}>
                {kind === 'table' || kind === 'view' || kind === 'database' || kind === 'schema' ? (
                  <button
                    type="submit"
                    name="step"
                    value={'open-' + i}
                    aria-label={
                      (kind === 'table' || kind === 'view'
                        ? 'Read ' + kind + ' '
                        : 'Open ' + kind + ' ') + name
                    }
                  >
                    <bdi>{name}</bdi>
                    <small>{kind} ›</small>
                  </button>
                ) : (
                  <span>
                    <bdi>{name}</bdi>
                    <small>{kind} · listed only</small>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )
      }
      pagingSlot={
        list && (
          <>
            {offset > 0 && (
              <button type="submit" name="step" value="previous">
                Previous page
              </button>
            )}
            {list.truncated &&
              (offset < 100000 ? (
                <button type="submit" name="step" value="next">
                  Next page
                </button>
              ) : (
                <p>Narrow the search to continue.</p>
              ))}
          </>
        )
      }
    />
  )
}
