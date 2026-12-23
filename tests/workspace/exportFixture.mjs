export function exportFixture(fixture, sql) {
  const pg = fixture.engine === 'postgresql'
  const schema = pg ? 'public' : fixture.database
  const relation = schema + '.export_preview'
  const login = pg ? fixture.user : `'${fixture.user}'@'%'`
  const character = (code) => (pg ? `chr(${code})` : `CHAR(${code})`)
  const label = `concat('quote "line"',${character(10)},'नमस्ते')`
  sql.sql(`CREATE TABLE ${relation}(id integer PRIMARY KEY,label text,amount bigint,
      optional_text text,payload ${pg ? 'jsonb' : 'json'},private_note text,ungranted integer);
    INSERT INTO ${relation} VALUES
      (1,'=1+1',9007199254740993,NULL,'{"big":9007199254740993,"flag":true}','hidden_export_sentinel',11),
      (2,${label},-42,'नमस्ते','{"nested":[null,true]}','hidden_export_sentinel',12),
      (3,'+SUM(1,1)',3,'',NULL,'hidden_export_sentinel',13),
      (4,concat(${character(9)},'@danger'),4,'note','{"flag":false}','hidden_export_sentinel',14),
      (5,' -2+3',5,${character(1)},NULL,'hidden_export_sentinel',15),
      (6,repeat('z',900),6,NULL,NULL,'hidden_export_sentinel',16),
      (7,repeat('x',1500),7,NULL,NULL,'hidden_export_sentinel',17);
    GRANT SELECT(id,label,amount,optional_text,payload,private_note) ON ${relation} TO ${login};`)
  return {
    schema,
    table: 'export_preview',
    revoke: () => sql.sql(`REVOKE SELECT(label) ON ${relation} FROM ${login}`),
    restore: () => sql.sql(`GRANT SELECT(label) ON ${relation} TO ${login}`),
    unchanged: () => sql.sql(`SELECT count(*) FROM ${relation}`),
  }
}

export function exportOperation(source, format = 'json', maxRows = 200, maxBytes = 1048576) {
  const bounded =
    source.kind === 'search'
      ? { ...source, page: { ...source.page, limit: maxRows } }
      : { ...source, limit: maxRows }
  return { kind: 'export', format, maxRows, maxBytes, source: bounded }
}
