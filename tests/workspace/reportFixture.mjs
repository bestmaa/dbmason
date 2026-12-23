export function reportFixture(fixture, sql) {
  const pg = fixture.engine === 'postgresql'
  const first = pg ? 'report_sales' : fixture.database
  const second = pg ? 'report_lookup' : fixture.database + '_reports'
  const login = pg ? fixture.user : `'${fixture.user}'@'%'`
  const day = pg ? '"day"' : '`day`'
  const orders = first + '.report_orders'
  const matches = second + '.report_matches'
  sql.sql(`${pg ? `CREATE SCHEMA ${first}; CREATE SCHEMA ${second};` : `CREATE DATABASE ${second};`}
    CREATE TABLE ${orders}(id integer, ${day} date, amount decimal(12,2), customer_id integer,
      private_note varchar(40), ungranted integer);
    INSERT INTO ${orders} VALUES
      (1,'2025-01-01',10,1,'synthetic_note',11),
      (2,'2025-01-01',NULL,1,'synthetic_note',12),
      (3,'2025-01-02',20.50,2,'synthetic_note',13),
      (4,'2025-01-02',5,3,'synthetic_note',14),
      (5,NULL,3,NULL,'synthetic_note',15);
    CREATE TABLE ${matches}(id integer, customer_id integer);
    INSERT INTO ${matches} VALUES (1,1),(2,1),(3,2);
    ${pg ? `GRANT USAGE ON SCHEMA ${first},${second} TO ${login};` : ''}
    GRANT SELECT(id,${day},amount,customer_id,private_note) ON ${orders} TO ${login};
    GRANT SELECT(id,customer_id) ON ${matches} TO ${login};`)
  return {
    sources: [
      { schema: first, table: 'report_orders' },
      { schema: second, table: 'report_matches' },
    ],
    revoke: () => sql.sql(`REVOKE SELECT(id) ON ${matches} FROM ${login}`),
    restore: () => sql.sql(`GRANT SELECT(id) ON ${matches} TO ${login}`),
    revokeJoin: () => sql.sql(`REVOKE SELECT(customer_id) ON ${matches} FROM ${login}`),
    restoreJoin: () => sql.sql(`GRANT SELECT(customer_id) ON ${matches} TO ${login}`),
    revokeFilter: () => sql.sql(`REVOKE SELECT(amount) ON ${orders} FROM ${login}`),
    restoreFilter: () => sql.sql(`GRANT SELECT(amount) ON ${orders} TO ${login}`),
    unchanged: () => sql.sql(`SELECT count(*) FROM ${orders}`),
  }
}

export function column(source, name) {
  return { source, column: name }
}

export function field(kind, source, name) {
  return { kind, field: column(source, name) }
}

export function preview(sources) {
  return {
    kind: 'report',
    sources,
    joins: [{ kind: 'left', left: column(0, 'customer_id'), right: column(1, 'customer_id') }],
    fields: [
      field('day', 0, 'day'),
      field('count', 0, 'id'),
      field('sum', 0, 'amount'),
      field('count', 1, 'id'),
    ],
    filters: [],
    limit: 100,
  }
}
