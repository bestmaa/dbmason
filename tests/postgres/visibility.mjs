export function restricted({ user }, other, sql, marker) {
  sql(`CREATE TABLE scoped_data(id int, label text, notes text, password_hash text,
      api_token text, private_note text);
    INSERT INTO scoped_data VALUES(1,'visible_one','${marker}','${marker}','${marker}','${marker}');
    CREATE VIEW scoped_view WITH(security_invoker=true,security_barrier=true)
      AS SELECT id FROM scoped_data;
    CREATE VIEW alias_view WITH(security_invoker=true,security_barrier=true)
      AS SELECT notes AS label FROM scoped_data;
    GRANT SELECT(label) ON alias_view TO ${user};
    CREATE VIEW tenant_view WITH(security_invoker=true,security_barrier=true)
      AS SELECT id FROM read_tenant;
    GRANT SELECT(id) ON tenant_view TO ${user},${other};
    CREATE VIEW owner_view AS SELECT notes AS label FROM scoped_data;
    GRANT SELECT(id,label,password_hash,api_token,private_note) ON scoped_data TO ${user};
    GRANT SELECT(id) ON scoped_data TO ${other};
    GRANT SELECT(id) ON scoped_view TO ${user},${other};
    GRANT SELECT(label) ON owner_view TO ${user};
    CREATE TABLE broad_data AS SELECT * FROM scoped_data;
    GRANT SELECT ON broad_data TO ${user};`)
  return () => sql(`REVOKE SELECT(label) ON scoped_data FROM ${user}`)
}
