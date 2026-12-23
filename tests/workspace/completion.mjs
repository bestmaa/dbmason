import assert from 'node:assert/strict'

const indexed = (prefix, count) =>
  Array.from({ length: count }, (_, i) => prefix + String(i).padStart(3, '0'))

function seed(fixture, context, other) {
  const pg = fixture.engine === 'postgresql'
  const account = (name) => (pg ? name : `'${name}'@'%'`)
  const reader = account(fixture.user)
  const secondary = account(other.user)
  const quote = (name) => (pg ? `"${name}"` : `\`${name}\``)
  const sql = (text) => context.sql((pg ? '' : `USE ${fixture.database};\n`) + text)
  const fields = indexed('field_', 201)
  const tables = indexed('completion_cap_', 27)
  sql(`CREATE TABLE completion_fields(id int,label text,api_token text,hidden_text text,
    raw_bytes ${pg ? 'bytea' : 'blob'},calculated int GENERATED ALWAYS AS (id+1) STORED,
    ${quote('bad-name')} text);
    GRANT SELECT(id,label,api_token,raw_bytes,calculated,${quote('bad-name')}) ON completion_fields TO ${reader};
    GRANT SELECT(id,hidden_text) ON completion_fields TO ${secondary};
    CREATE TABLE ${quote('completion-dash')}(id int);
    GRANT SELECT(id) ON ${quote('completion-dash')} TO ${reader};
    CREATE TABLE completion_wide(${fields.map((name) => name + ' int').join(',')},hidden_text text);
    GRANT SELECT(${fields.join(',')}) ON completion_wide TO ${reader};
    ${tables.map((name) => `CREATE TABLE ${name}(id int); GRANT SELECT(id) ON ${name} TO ${reader};`).join('\n')}`)
  if (pg) {
    sql(`CREATE SCHEMA completion_alternate;
      CREATE TABLE completion_alternate.completion_fields(alternate_id int);
      GRANT USAGE ON SCHEMA completion_alternate TO ${reader};
      GRANT SELECT(alternate_id) ON completion_alternate.completion_fields TO ${reader};`)
  }
  return { sql, reader, fields, tables }
}

function result(data, rows, truncated = false) {
  assert.deepEqual(data.columns, ['schema', 'table', 'column'])
  assert.deepEqual(data.rows, rows)
  assert.equal(data.truncated, truncated)
}

export async function completion(fixture, context, other, read, second, viewer) {
  const pg = fixture.engine === 'postgresql'
  const schema = context.schema
  const { sql, reader, fields, tables } = seed(fixture, context, other)
  const suggest = (search, selected = schema) => ({ kind: 'completion', schema: selected, search })
  const rows = (table, names) => names.map((name) => [schema, table, name])
  await viewer(suggest('completion_fields'), 403)
  await read(suggest('x'.repeat(129)), 400)
  await read(suggest('\0'), 400)
  await read(suggest('completion_fields', 'bad-name'), 400)
  await read(suggest('completion_fields', pg ? 'pg_catalog' : 'another_database'), 403)

  // The same reader's permitted columns work; sensitive names, binary values, generated
  // fields, ungranted fields and names the SQL parser cannot accept are all absent.
  result(await read(suggest('COMPLETION_FIELDS')), rows('completion_fields', ['id', 'label']))
  result(
    await second(suggest('completion_fields'), 200, other),
    rows('completion_fields', ['id', 'hidden_text']),
  )
  result(await read(suggest('completion%fields')), [])
  result(await read(suggest('completion-dash')), [])
  result(await read(suggest('broad_data')), [])
  result(await read(suggest('owner_view')), [])
  result(await read(suggest('alias_view')), [])
  result(await read(suggest('scoped_view')), rows('scoped_view', ['id']))
  result(await read(suggest('scoped_data')), rows('scoped_data', ['id']))

  sql(`REVOKE SELECT(label) ON completion_fields FROM ${reader}`)
  result(await read(suggest('completion_fields')), rows('completion_fields', ['id']))
  await read({ kind: 'query', sql: 'SELECT label FROM completion_fields' }, 403)
  result(
    await second(suggest('completion_fields'), 200, other),
    rows('completion_fields', ['id', 'hidden_text']),
  )
  if (pg) {
    result(await read(suggest('completion_fields', 'completion_alternate')), [
      ['completion_alternate', 'completion_fields', 'alternate_id'],
    ])
    sql(`REVOKE USAGE ON SCHEMA completion_alternate FROM ${reader}`)
    await read(suggest('completion_fields', 'completion_alternate'), 403)
  }

  // The extra candidate only detects overflow; no more than 25 are inspected. A relation
  // with over 200 eligible columns is independently clipped to the suggestion budget.
  result(
    await read(suggest('completion_cap_')),
    tables.slice(0, 25).map((table) => [schema, table, 'id']),
    true,
  )
  result(
    await read(suggest('completion_wide')),
    rows('completion_wide', fields.slice(0, 200)),
    true,
  )
  console.log(
    fixture.engine +
      ' scoped SQL completion, literal search, live grant drift and suggestion budgets passed.',
  )
}
