export function restricted({ user, database }, other, sql, marker) {
  const primary = `'${user}'@'%'`
  const secondary = `'${other}'@'%'`
  sql(`USE ${database};
    CREATE TABLE scoped_data(id int, label text, notes text, password_hash text,
      api_token text, private_note text);
    INSERT INTO scoped_data VALUES(1,'visible_one','${marker}','${marker}','${marker}','${marker}');
    CREATE SQL SECURITY INVOKER VIEW scoped_view AS SELECT id FROM scoped_data;
    CREATE SQL SECURITY INVOKER VIEW alias_view AS SELECT notes AS label FROM scoped_data;
    GRANT SELECT(label),SHOW VIEW ON alias_view TO ${primary};
    CREATE SQL SECURITY DEFINER VIEW owner_view AS SELECT notes AS label FROM scoped_data;
    GRANT SELECT(id,label,password_hash,api_token,private_note) ON scoped_data TO ${primary};
    GRANT SELECT(id) ON scoped_data TO ${secondary};
    GRANT SELECT(id),SHOW VIEW ON scoped_view TO ${primary},${secondary};
    GRANT SELECT(label),SHOW VIEW ON owner_view TO ${primary};
    CREATE TABLE broad_data AS SELECT * FROM scoped_data;
    GRANT SELECT ON broad_data TO ${primary};`)
  return () => sql(`REVOKE SELECT(label) ON ${database}.scoped_data FROM ${primary}`)
}
