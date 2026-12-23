import { seedTree } from './explorer.mjs'
export function mysqlRead({ execute, user, database }, other, password) {
  const sql = (text) =>
    execute(
      ['sh', '-ec', 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql --user=root --batch -N'],
      text,
    )
  const login = `'${user}'@'%'`
  sql(`USE ${database};
 CREATE USER '${other}'@'%' IDENTIFIED BY '${password}';
 CREATE TABLE visible_parent(id integer PRIMARY KEY);
 CREATE TABLE hidden_parent(id integer PRIMARY KEY);
 CREATE TABLE read_links(id integer, other integer,
 FOREIGN KEY (id) REFERENCES visible_parent(id),FOREIGN KEY (other) REFERENCES hidden_parent(id));
 GRANT SELECT(id) ON ${database}.visible_parent TO ${login};
 GRANT SELECT(id,other) ON ${database}.read_links TO ${login};
 CREATE TABLE read_items(id integer, label text);
 INSERT INTO read_items WITH RECURSIVE seq AS (SELECT 1 AS i UNION ALL SELECT i+1 FROM seq WHERE i<225) SELECT i,concat('item_',i) FROM seq;
 CREATE TABLE read_big(id integer, body longtext);
 INSERT INTO read_big SELECT id,REPEAT('x',IF(id=1,8388608,32768)) FROM read_items WHERE id<=40;
 GRANT SELECT(id,label),UPDATE ON ${database}.read_items TO ${login};
 GRANT SELECT(id,body) ON ${database}.read_big TO ${login};
 CREATE TABLE read_tenant(id integer);
 INSERT INTO read_tenant VALUES(2);
 GRANT SELECT(id) ON ${database}.read_tenant TO '${other}'@'%';`)
  return {
    sql,
    tree: seedTree(sql, login),
    schema: database,
    otherTable: 'read_tenant',
    otherValue: '2',
    unchanged: () =>
      sql(`SELECT COUNT(*) FROM ${database}.read_items WHERE label=CONCAT('item_',id)`),
    sockets: () =>
      sql(
        `SELECT COUNT(*) FROM information_schema.processlist WHERE DB='${database}' AND ID<>CONNECTION_ID()`,
      ),
    elevate: () => sql(`GRANT EXECUTE ON *.* TO ${login}`),
    restore: () => sql(`REVOKE EXECUTE ON *.* FROM ${login}`),
  }
}
