import assert from 'node:assert/strict'
export function setup({ execute, username, database }) {
  const sql = (text) =>
    execute(['psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-U', username, '-d', database], text)
  sql(`CREATE ROLE scope_target LOGIN;
CREATE ROLE scope_other;
CREATE ROLE scope_group;
GRANT scope_group TO scope_other;
CREATE ROLE maker_a;
CREATE ROLE maker_b;
CREATE SCHEMA scope_a;
CREATE SCHEMA scope_b;
GRANT USAGE, CREATE ON SCHEMA scope_a,scope_b TO maker_a,maker_b;
SET ROLE maker_a;
CREATE TABLE scope_a.orders(id int);
CREATE TABLE scope_a.blocked(id int);
CREATE TABLE scope_b.orders(id int);
GRANT DELETE ON scope_a.orders TO scope_other;
GRANT INSERT ON scope_b.orders TO scope_target;
RESET ROLE;
SET ROLE maker_b;
CREATE SEQUENCE scope_a.numbers;
CREATE SEQUENCE scope_b.numbers;
GRANT SELECT ON scope_a.numbers TO scope_other;`)
  const neighbors = () =>
    sql(`SELECT n.nspname,c.relname,c.relowner,g.* FROM pg_class c
JOIN pg_namespace n ON c.relnamespace=n.oid CROSS JOIN LATERAL aclexplode(c.relacl) g
WHERE (n.nspname='scope_a' AND g.grantee='scope_other'::regrole)
OR (n.nspname='scope_b' AND c.relname IN ('orders','numbers')) ORDER BY 1,2,4,5,6;
SELECT * FROM pg_auth_members WHERE member='scope_other'::regrole;
SELECT nspacl FROM pg_namespace WHERE nspname='scope_b';`)
  const canCreate = () =>
    sql(`SELECT has_database_privilege(oid,current_database(),'CREATE'),
rolcreatedb,has_schema_privilege(oid,'scope_b','USAGE') FROM pg_roles WHERE rolname='scope_target';`)
  return { sql, neighbors, canCreate }
}
export function checkRights(sql) {
  for (const schema of ['scope_a', 'scope_b']) {
    for (const maker of ['a', 'b']) {
      sql(
        `SET ROLE maker_${maker}; CREATE TABLE ${schema}.later_${maker}(id int); CREATE SEQUENCE ${schema}.serial_${maker};`,
      )
      const rights =
        sql(`SELECT has_table_privilege('scope_target','${schema}.later_${maker}','SELECT'),
 has_sequence_privilege('scope_target','${schema}.serial_${maker}','USAGE');`)
      assert.equal(rights, schema === 'scope_b' ? 'f|f' : maker === 'a' ? 't|f' : 'f|t')
    }
  }
  assert.equal(
    sql(`SET ROLE scope_target;
 SELECT count(*) FROM scope_a.orders;
 SELECT nextval('scope_a.numbers');
 SELECT count(*) FROM scope_a.later_a;
 SELECT nextval('scope_a.serial_b');`),
    '0\n1\n0\n1',
  )
  assert.equal(
    sql(`SELECT has_table_privilege('scope_target','scope_b.orders','SELECT'),
 has_sequence_privilege('scope_target','scope_b.numbers','USAGE');`),
    'f|f',
  )
}
