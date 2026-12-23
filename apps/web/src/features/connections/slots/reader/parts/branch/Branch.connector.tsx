import { useLocale } from '../../../../../../shared/capabilities/locale/useLocale'
import { BranchUI } from './Branch.ui'
type Props = {
  server: string
  branch: { path: string[]; search: string; offset: number; table?: string }
  level: string
  onSearch: (text: string) => void
  data: undefined | { rows: (string | null)[][]; truncated: boolean }
}
export function BranchConnector({ server, branch, level, data, onSearch }: Props) {
  const { t } = useLocale()
  const { path, table, offset, search } = branch
  const list = table ? undefined : data
  const count = list?.rows.length ?? 0
  return (
    <BranchUI
      explorerLabel={t('Object explorer')}
      pathLabel={t('Selected path')}
      pathSlot={
        <>
          {[server, ...path].map((name, index) => (
            <button
              type="submit"
              key={index}
              name="step"
              value={'up-' + index}
              aria-label={t('Open {name}', { name })}
            >
              <bdi>{name}</bdi>
            </button>
          ))}
          {table && (
            <strong>
              {t('Relation ·')} <bdi>{table}</bdi>
            </strong>
          )}
        </>
      }
      searchSlot={
        <label>
          {t('Search')} {t(level)}
          <input
            type="search"
            name="search"
            maxLength={128}
            value={search}
            onChange={(event) => onSearch(event.currentTarget.value)}
            placeholder={t('Contains text')}
          />
        </label>
      }
      submitSlot={
        <button type="submit">
          {data
            ? t('Refresh')
            : search
              ? t('Search')
              : !path.length
                ? t('Load databases')
                : t('Refresh')}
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
                t(level) +
                (list.truncated ? ' ' + t('· More available') : '')
              : t('No visible matches.')}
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
                    aria-label={t(
                      kind === 'table' || kind === 'view'
                        ? 'Read {kind} {name}'
                        : 'Open {kind} {name}',
                      { kind: t(kind), name: name ?? '' },
                    )}
                  >
                    <bdi>{name}</bdi>
                    <small>{t(kind)} ›</small>
                  </button>
                ) : (
                  <span>
                    <bdi>{name}</bdi>
                    <small>
                      {kind ? t(kind) : ''} {t('· listed only')}
                    </small>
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
                {t('Previous page')}
              </button>
            )}
            {list.truncated &&
              (offset < 100000 ? (
                <button type="submit" name="step" value="next">
                  {t('Next page')}
                </button>
              ) : (
                <p>{t('Narrow the search to continue.')}</p>
              ))}
          </>
        )
      }
    />
  )
}
