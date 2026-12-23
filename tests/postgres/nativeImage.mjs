import assert from 'node:assert/strict'

export function seed(sql, user) {
  sql(`REVOKE SELECT ON projects FROM ${user}; GRANT SELECT(id) ON projects TO ${user}`)
  sql('INSERT INTO projects VALUES (17)')
  return {
    table: 'projects',
    query: 'SELECT id FROM projects',
    write: 'UPDATE projects SET id=23',
    grants() {
      return sql(`SELECT datname,datacl FROM pg_database ORDER BY datname;
        SELECT nspname,nspacl FROM pg_namespace ORDER BY nspname;
        SELECT attrelid,attnum,attacl FROM pg_attribute WHERE attacl IS NOT NULL ORDER BY 1,2;
        SELECT oid,relacl FROM pg_class WHERE relacl IS NOT NULL ORDER BY oid;
        SELECT rolname,rolsuper,rolcreaterole,rolcreatedb,rolcanlogin,rolbypassrls FROM pg_roles ORDER BY rolname;
        SELECT roleid,member,admin_option,inherit_option,set_option FROM pg_auth_members ORDER BY 1,2;
        SELECT defaclrole,defaclnamespace,defaclobjtype,defaclacl FROM pg_default_acl ORDER BY 1,2,3;`)
    },
    verify() {
      assert.equal(sql('SELECT id FROM projects'), '17')
      assert.equal(sql("SELECT count(*) FROM pg_stat_activity WHERE usename='" + user + "'"), '0')
    },
  }
}
