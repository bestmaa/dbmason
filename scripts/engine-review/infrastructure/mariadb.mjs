import { candidate } from '../contract.mjs'

// Only the disposable fixture bootstrap receives administrator access.
export const setup = (password) => `
  CREATE DATABASE demo;
  CREATE TABLE demo.inventory (id INT PRIMARY KEY);
  CREATE TABLE demo.private_marker (id INT PRIMARY KEY);
  INSERT INTO demo.inventory VALUES (7);
  CREATE USER 'review_reader'@'localhost' IDENTIFIED BY '${password}';
  GRANT REFERENCES ON demo.inventory TO 'review_reader'@'localhost';
`
export const revoke = "REVOKE REFERENCES ON demo.inventory FROM 'review_reader'@'localhost'"
export const prohibited = [
  'SELECT id FROM demo.inventory',
  'SELECT id FROM demo.private_marker',
  'INSERT INTO demo.inventory VALUES (8)',
]

const catalog = `
  SET SESSION max_statement_time=2, lock_wait_timeout=1, tx_read_only=1;
  START TRANSACTION READ ONLY;
  SELECT VERSION(), CURRENT_USER(), DATABASE(), @@session.tx_read_only;
  SELECT TABLE_NAME FROM information_schema.TABLES
    WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME LIMIT 2;
  ROLLBACK;
`

export function adapter(read) {
  return {
    async inspect() {
      const output = await read(catalog)
      const [identity, ...tables] = output.trimEnd().split('\n')
      const [version, user, namespace, readOnly] = identity.split('\t')
      if (version !== candidate.version) throw new Error('Unqualified version')
      return {
        engine: 'mariadb',
        version,
        identity: user,
        namespace,
        readOnly: readOnly === '1',
        tables,
      }
    },
  }
}
