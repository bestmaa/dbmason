import { seedTree } from './explorer.mjs'
export function postgresRead({ execute, username, user, database }, other, password) {
  const sql = (text) =>
    execute(['psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-U', username, '-d', database], text)
  sql(`CREATE ROLE ${other} LOGIN PASSWORD '${password}';
 CREATE TABLE visible_parent(id integer PRIMARY KEY);
 CREATE TABLE hidden_parent(id integer PRIMARY KEY);
 CREATE TABLE read_links(id integer, other integer,
 FOREIGN KEY (id) REFERENCES visible_parent(id),FOREIGN KEY (other) REFERENCES hidden_parent(id));
 GRANT SELECT(id) ON visible_parent TO ${user}; GRANT SELECT(id,other) ON read_links TO ${user};
 CREATE TABLE read_items(id integer, label text);
 INSERT INTO read_items SELECT i,'item_'||i FROM generate_series(1,225) i;
 CREATE TABLE read_big(id integer, body text);
 INSERT INTO read_big SELECT i,repeat('x',CASE WHEN i=1 THEN 8388608 ELSE 32768 END) FROM generate_series(1,40) i;
 GRANT SELECT(id,label),UPDATE ON read_items TO ${user}; GRANT SELECT(id,body) ON read_big TO ${user};
 CREATE TABLE read_tenant(id integer, owner_name text);
 INSERT INTO read_tenant VALUES(1,'${user}'),(2,'${other}');
 ALTER TABLE read_tenant ENABLE ROW LEVEL SECURITY;
 CREATE POLICY tenant ON read_tenant USING(owner_name=current_user);
 GRANT SELECT(id) ON read_tenant TO ${user},${other};`)
  return {
    sql,
    tree: seedTree(sql, user),
    schema: 'public',
    otherTable: 'read_tenant',
    otherValue: '2',
    unchanged: () => sql("SELECT count(*) FROM read_items WHERE label='item_'||id"),
    sockets: () =>
      sql(
        `SELECT count(*) FROM pg_stat_activity WHERE datname='${database}' AND usename IN ('${other}','${user}','${username}') AND pid<>pg_backend_pid()`,
      ),
    elevate: () => sql(`GRANT pg_read_all_data TO ${user} WITH INHERIT FALSE, SET TRUE`),
    restore: () => sql(`REVOKE pg_read_all_data FROM ${user}`),
    own: () => sql(`ALTER TABLE read_tenant OWNER TO ${other}`),
  }
}
