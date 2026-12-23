import assert from 'node:assert/strict'

export function seed(sql, user) {
  sql('INSERT INTO projects VALUES (17)')
  return {
    table: 'projects',
    query: 'SELECT id FROM projects',
    write: 'UPDATE projects SET id=23',
    verify() {
      assert.equal(sql('SELECT id FROM projects'), '17')
      assert.equal(sql("SELECT count(*) FROM pg_stat_activity WHERE usename='" + user + "'"), '0')
    },
  }
}
