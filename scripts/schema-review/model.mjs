export function checkNamespace(name) {
  if (/^(pg_|sys$|mysql$|information_schema$|performance_schema$|public$)/.test(name))
    throw new Error('Protected namespace')
}

export function dependencies(objects) {
  return objects.filter((item) => ['view', 'foreignKey', 'index'].includes(item.kind))
}

export function change(state, step) {
  const { header, objects } = state
  const pg = header.engine === 'postgresql'
  const { table, name, kind } = step
  const taken = (value) =>
    objects.some(
      (item) =>
        item.table === value ||
        (item.kind === 'index' && item.name === value) ||
        (item.kind === 'view' && item.schema === header.schema && item.name === value),
    )
  if (kind === 'renameSchema') {
    checkNamespace(step.to)
    if (step.to === header.schema || dependencies(objects).some((item) => item.kind !== 'index'))
      throw new Error('Dependent or unchanged schema')
    header.schema = step.to
    return
  }
  if (kind === 'createTable') {
    if (taken(table) || new Set(step.columns.map((item) => item.name)).size !== step.columns.length)
      throw new Error('Duplicate table or column')
    objects.push({ kind: 'table', table, owner: pg ? header.actor : null })
    for (const field of step.columns) objects.push({ kind: 'column', table, ...field })
    return
  }
  const related = objects.filter((item) => item.table === table)
  const target = related.find((item) => item.kind === 'table')
  if (!target) throw new Error('Unknown table')
  const fields = related.filter((item) => item.kind === 'column')
  const indexes = related.filter((item) => item.kind === 'index')
  const field = fields.find((item) => item.name === name)
  if (kind === 'addColumn') {
    if (field) throw new Error('Duplicate column')
    objects.push({ kind: 'column', table, name, type: step.type })
    return
  }
  if (kind === 'createIndex' || kind === 'addUnique') {
    if (
      indexes.some((item) => item.name === name || item.columns.join() === step.columns.join()) ||
      (pg && taken(name))
    )
      throw new Error('Duplicate index')
    if (
      !step.columns.every((key) =>
        fields.some((item) => item.name === key && (pg || item.type === 'integer')),
      )
    )
      throw new Error('Unknown or unsupported index column')
    objects.push({
      kind: 'index',
      table,
      name,
      columns: step.columns,
      unique: kind === 'addUnique',
    })
    return
  }
  if (
    objects.some(
      (item) =>
        (item.kind === 'view' && item.table === table) ||
        (item.kind === 'foreignKey' && (item.table === table || item.target === table)),
    )
  )
    throw new Error('Dependent view or foreign key')
  if (kind === 'renameTable') {
    if (taken(step.to)) throw new Error('Duplicate table')
    for (const item of related) item.table = step.to
  } else if (kind === 'transferOwner') {
    if (/^(pg_|postgres$|root$)/.test(step.to) || target.owner === step.to)
      throw new Error('Protected or unchanged owner')
    target.owner = step.to
  } else if (kind === 'dropTable') {
    if (indexes.length) throw new Error('Dependent index')
    state.objects = objects.filter((item) => item.table !== table)
  } else if (kind === 'dropColumn') {
    if (!field || fields.length < 2 || indexes.some((item) => item.columns.includes(name)))
      throw new Error('Missing, last or indexed column')
    state.objects = objects.filter((item) => item !== field)
  } else if (kind === 'dropIndex') {
    const index = indexes.find((item) => item.name === name)
    if (!index || index.unique) throw new Error('Missing or constraint index')
    state.objects = objects.filter((item) => item !== index)
  } else throw new Error('Unsupported step')
}
