export const get = (id) => document.getElementById(id)

const make = (tag, value, className) => {
  const element = document.createElement(tag)
  if (value) element.textContent = value
  if (className) element.className = className
  return element
}

const button = (text, name, callback, className = 'quiet') => {
  const element = make('button', text, className)
  element.type = 'button'
  if (name) element.setAttribute('aria-label', name)
  element.addEventListener('click', callback)
  return element
}

export const resourceName = (entry) => entry.schema ?? entry.database
const trail = (entry) =>
  [entry.environment, entry.database, entry.schema].filter(Boolean).join(' / ')
const matches = (entries, query) =>
  entries.filter((entry) => trail(entry).toLowerCase().includes(query))

export function render({ data, selected, query, detail }, actions) {
  const group = data?.groups.find((item) => item.id === selected)
  const catalog = data?.catalog ?? []
  const display = get('groups')
  const list = get('resources')
  const groupActions = get('group-actions')
  const details = get('details')
  get('create').hidden = !data?.writable
  get('catalog').setAttribute('aria-current', group ? 'false' : 'page')
  display.replaceChildren()
  groupActions.replaceChildren()
  list.replaceChildren()
  details.replaceChildren()
  details.hidden = !detail
  if (detail) {
    details.append(
      make('h2', resourceName(detail)),
      make('p', trail(detail)),
      make('p', detail.engine + ' ' + detail.kind),
    )
  }

  for (const item of data?.groups ?? []) {
    if (!item.name.toLowerCase().includes(query) && matches(item.entries, query).length === 0)
      continue
    const tab = button(item.name, null, () => actions.navigate(item.id), 'nav-item')
    tab.setAttribute('aria-current', item === group ? 'page' : 'false')
    display.append(tab)
  }
  if (!display.childElementCount) display.append(make('p', 'No groups to show.', 'empty-group'))
  get('panel-title').textContent = group?.name ?? 'All resources'
  get('panel-subtitle').textContent = group
    ? 'Project resources'
    : 'Databases and schemas visible to this account'
  if (!data) {
    list.append(make('p', 'Catalog unavailable.', 'empty'))
    return
  }
  if (group && data.writable) {
    const index = data.groups.indexOf(group)
    const up = button('↑', 'Move group up', () => actions.moveGroup(group, -1))
    const down = button('↓', 'Move group down', () => actions.moveGroup(group, 1))
    up.disabled = index === 0
    down.disabled = index + 1 === data.groups.length
    groupActions.append(
      up,
      down,
      button('Rename', null, () => actions.edit('rename', group)),
      button('Delete', 'Delete group', () => actions.edit('delete', group), 'danger'),
    )
  }
  const groupMatches = group && group.name.toLowerCase().includes(query)
  const visible = matches(group?.entries ?? catalog, groupMatches ? '' : query)
  const rows = make('ul', null, 'resources')
  for (const entry of visible) {
    const row = make('li', null, 'resource')
    const copy = make('span', null, 'resource-copy')
    copy.append(make('strong', resourceName(entry)), make('small', trail(entry)))
    const open = button('', null, () => actions.open(entry), 'resource-link')
    open.append(make('span', entry.kind === 'schema' ? '▦' : '◫', 'resource-icon'), copy)
    open.firstElementChild.setAttribute('aria-hidden', 'true')
    if (detail?.id === entry.id) open.setAttribute('aria-current', 'true')
    row.append(open, make('span', entry.engine + ' ' + entry.kind, 'kind'))
    if (group && data.writable) {
      const entryActions = make('div', null, 'actions entry-actions')
      const index = group.entries.indexOf(entry)
      const up = button('↑', 'Move resource up', () => actions.moveEntry(group, index, -1))
      const down = button('↓', 'Move resource down', () => actions.moveEntry(group, index, 1))
      up.disabled = index === 0
      down.disabled = index + 1 === group.entries.length
      entryActions.append(
        up,
        down,
        button('Remove', 'Remove resource', () => actions.removeEntry(group, entry)),
      )
      row.append(entryActions)
    }
    rows.append(row)
  }
  if (rows.childElementCount) list.append(rows)
  else list.append(make('p', query ? 'No matching resources.' : 'No resources to show.', 'empty'))
  if (group && data.writable) {
    const available = catalog.filter((entry) => !group.entries.some((item) => item.id === entry.id))
    const select = make('select')
    select.setAttribute('aria-label', 'Resource to add')
    for (const entry of matches(available, query)) {
      const option = make('option', trail(entry) + ' · ' + entry.engine + ' ' + entry.kind)
      option.value = entry.id
      select.append(option)
    }
    if (select.options.length) {
      const picker = make('div', null, 'picker')
      picker.append(
        select,
        button('Add resource', null, () => actions.addEntry(group, select.value)),
      )
      list.append(picker)
    }
  }
}
