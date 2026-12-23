export function seedPages({ user, database }, sql, fields, marker) {
  const account = `'${user}'@'%'`
  sql(`USE ${database};
    CREATE TABLE page_items(id int primary key,label text,nullable_value text,payload json,body longtext,notes text);
    INSERT INTO page_items SELECT i,concat('entry_',i),NULL,json_object('message',repeat('z',1500)),
      IF(i=1,concat(repeat('a',32768),repeat('b',32768),repeat('c',150000)),'short'),'${marker}'
      FROM (SELECT (a.id-1)*225+b.id i FROM read_items a CROSS JOIN read_items b WHERE a.id<=23) src WHERE i<=5003;
    GRANT SELECT(id,label,nullable_value,payload,body) ON page_items TO ${account};
    CREATE SQL SECURITY INVOKER VIEW page_view AS SELECT id,label FROM page_items;
    GRANT SELECT(id,label),SHOW VIEW ON page_view TO ${account};
    CREATE TABLE two_keys(id int,part int,body text,PRIMARY KEY(id,part));
    INSERT INTO two_keys VALUES(1,2,'body');
    GRANT SELECT(id,body) ON two_keys TO ${account};
    CREATE TABLE wide_items(${fields.map((f) => f + ' text').join(',')});
    INSERT INTO wide_items SELECT ${fields.map((_, i) => 'repeat(char(' + (65 + (i % 26)) + '),1100)').join(',')} FROM read_items LIMIT 110;
    GRANT SELECT(${fields}) ON wide_items TO ${account};`)
  return () => sql(`REVOKE SELECT(payload) ON ${database}.page_items FROM ${account}`)
}
