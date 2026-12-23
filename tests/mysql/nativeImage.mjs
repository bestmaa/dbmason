import assert from 'node:assert/strict'

export function seed(sql, user) {
  sql(`REVOKE SELECT ON invoices FROM '${user}'@'%'; GRANT SELECT(id) ON invoices TO '${user}'@'%'`)
  sql('INSERT INTO invoices VALUES (17)')
  return {
    table: 'invoices',
    query: 'SELECT id FROM invoices',
    write: 'UPDATE invoices SET id=23',
    grants() {
      return sql(`SELECT User,Host FROM mysql.user ORDER BY User,Host;
        SHOW GRANTS FOR '${user}'@'%';
        SHOW GRANTS FOR 'root'@'localhost';
        SHOW GRANTS FOR 'root'@'%';
        SELECT * FROM mysql.role_edges ORDER BY 1,2,3,4;`)
    },
    verify() {
      assert.equal(sql('SELECT id FROM invoices'), '17')
      assert.equal(
        sql("SELECT count(*) FROM information_schema.processlist WHERE USER='" + user + "'"),
        '0',
      )
    },
  }
}
