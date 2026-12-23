import { DatabaseSync } from 'node:sqlite'
export const account = "'exact_target'@'%'"
export function setup({ execute, password }) {
  const sql = (text) =>
    execute(
      ['sh', '-ec', 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql --user=root --batch -N'],
      text,
    )
  sql(`CREATE DATABASE exact_data;
 CREATE DATABASE exactXdata;
 CREATE TABLE exact_data.orders(id int, note text);
 CREATE TABLE exact_data.backup(id int);
 CREATE TABLE exactXdata.orders(id int);
 CREATE PROCEDURE exact_data.receipt() SELECT 1;
 CREATE PROCEDURE exact_data.runjob() SELECT 1;
 CREATE FUNCTION exact_data.total() RETURNS INT DETERMINISTIC RETURN 1;
 CREATE USER ${account} IDENTIFIED BY '${password}', 'exact_target'@'localhost' IDENTIFIED BY '${password}';
 CREATE ROLE 'exact_role'@'%';
 GRANT SELECT(id), UPDATE(note) ON exact_data.orders TO ${account};
 GRANT DELETE ON exact_data.backup TO ${account};
 GRANT INSERT ON exactXdata.orders TO ${account};
 GRANT EXECUTE ON PROCEDURE exact_data.receipt TO ${account};
 GRANT DELETE ON exact_data.orders TO 'exact_target'@'localhost';`)
  const snapshot = () =>
    sql(`SHOW GRANTS FOR ${account}; SHOW GRANTS FOR 'exact_target'@'localhost';`)
  const unrelated = () =>
    sql(`SHOW GRANTS FOR 'exact_target'@'localhost';
 SELECT Db, Table_name, Column_name, Column_priv FROM mysql.columns_priv WHERE User='exact_target' AND Table_name='orders' ORDER BY 1,2,3;
 SELECT Db, Routine_name, Proc_priv FROM mysql.procs_priv WHERE User='exact_target' AND Routine_name='receipt';
 SELECT Db, Table_name, Table_priv FROM mysql.tables_priv WHERE User='exact_target' AND (Db='exactXdata' OR Table_name='backup') ORDER BY 1,2;`)
  const direct = () =>
    sql(
      "SELECT Table_priv FROM mysql.tables_priv WHERE User='exact_target' AND Host='%' AND Db='exact_data' AND Table_name='orders'",
    )
  return { sql, unrelated, snapshot, direct }
}
export async function interrupt(file, run) {
  const writer = new DatabaseSync(file)
  try {
    writer.exec(`CREATE TRIGGER stop_step BEFORE INSERT ON audit_events
 WHEN NEW.action='permissions.mysqlStep' AND NEW.outcome='requested' AND EXISTS(
 SELECT 1 FROM audit_events WHERE action=NEW.action AND outcome='succeeded'
 AND json_extract(message,'$.plan')=json_extract(NEW.message,'$.plan'))
 BEGIN SELECT RAISE(ABORT,'fixture'); END`)
    return await run()
  } finally {
    writer.exec('DROP TRIGGER IF EXISTS stop_step')
    writer.close()
  }
}
