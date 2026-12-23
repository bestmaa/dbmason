export function seedTree(sql, user) {
  sql(`CREATE DATABASE tree_probe;
  CREATE DATABASE tree_denied;
  REVOKE CONNECT ON DATABASE tree_denied FROM PUBLIC;
  CREATE SCHEMA "Peer ""Area""";
  CREATE SCHEMA empty_place;
  CREATE SCHEMA denied_place;
  GRANT USAGE ON SCHEMA "Peer ""Area""",empty_place TO ${user};
  SET search_path TO "Peer ""Area""";
  CREATE TABLE read_items(id int);
  INSERT INTO read_items VALUES(731);
  CREATE TABLE "quoted ""name""%._"(id int);
  INSERT INTO "quoted ""name""%._" VALUES(13);
  CREATE TABLE temporary_name(id int);
  CREATE VIEW named_view AS SELECT 1 AS id;
  ${Array.from({ length: 205 }, (_, i) => 'CREATE TABLE sample_' + i + '(id int);').join('\n')}
  GRANT SELECT(id) ON read_items,"quoted ""name""%._" TO ${user};
  GRANT SELECT ON ALL TABLES IN SCHEMA "Peer ""Area""" TO ${user};`)
  return {
    schema: 'Peer "Area"',
    quoted: 'quoted "name"%._',
    idle: () => sql("SELECT sessions FROM pg_stat_database WHERE datname='tree_probe'"),
    change: () => sql(`ALTER TABLE "Peer ""Area""".temporary_name RENAME TO new_name;`),
    revoke: () => sql(`REVOKE USAGE ON SCHEMA empty_place FROM ${user}`),
  }
}
export function hideSchema({ execute, username, database, user }) {
  execute(
    ['psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-U', username, '-d', database],
    `REVOKE USAGE ON SCHEMA "Peer ""Area""" FROM ${user}`,
  )
}
