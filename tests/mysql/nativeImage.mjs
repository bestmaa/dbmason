import assert from 'node:assert/strict'

export function seed(sql, user) {
  sql('INSERT INTO invoices VALUES (17)')
  return {
    table: 'invoices',
    query: 'SELECT id FROM invoices',
    write: 'UPDATE invoices SET id=23',
    verify() {
      assert.equal(sql('SELECT id FROM invoices'), '17')
      assert.equal(
        sql("SELECT count(*) FROM information_schema.processlist WHERE USER='" + user + "'"),
        '0',
      )
    },
  }
}
