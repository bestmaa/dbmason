export function seedPages({ user }, sql, fields, marker) {
  sql(`CREATE TABLE page_items(id integer primary key,label text,nullable_value text,payload jsonb,body text,notes text);
    INSERT INTO page_items SELECT i,'entry_'||i,NULL,jsonb_build_object('message',repeat('z',1500)),
      CASE WHEN i=1 THEN repeat('a',32768)||repeat('b',32768)||repeat('c',150000)
      ELSE 'short' END,'${marker}' FROM generate_series(1,5003)i;
    GRANT SELECT(id,label,nullable_value,payload,body) ON page_items TO ${user};
    CREATE VIEW page_view WITH(security_invoker=true,security_barrier=true) AS SELECT id,label FROM page_items;
    GRANT SELECT(id,label) ON page_view TO ${user};
    CREATE TABLE two_keys(id integer,part integer,body text,PRIMARY KEY(id,part));
    INSERT INTO two_keys VALUES(1,2,'body');
    GRANT SELECT(id,body) ON two_keys TO ${user};
    CREATE TABLE wide_items(${fields.map((f) => f + ' text').join(',')});
    INSERT INTO wide_items SELECT ${fields.map((_, i) => 'repeat(chr(' + (65 + (i % 26)) + '),1100)').join(',')} FROM generate_series(1,110);
    GRANT SELECT(${fields}) ON wide_items TO ${user};`)
  return () => sql(`REVOKE SELECT(payload) ON page_items FROM ${user}`)
}
