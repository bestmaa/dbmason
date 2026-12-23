export function seed({ user }, sql, marker) {
  const account = user
  const execute = (text) => sql(`SET TIME ZONE 'UTC'; ${text}`)
  execute(`CREATE TABLE drawer_items (
 id bigint primary key, amount decimal(34,8), moment timestamptz, zoned varchar(48),
 note text, document jsonb, blank text, missing text, clipped text, password_hash text, withheld text
 );
 INSERT INTO drawer_items VALUES
 (9007199254740993,12345678901234567890123456.12345678,'2024-02-29 12:34:56.123456','2024-02-29T18:04:56.123456+05:30',
 'नमस्ते 🌱
 <img src=x onerror=alert(1)>','{"nested":[{"id":9007199254740993,"text":"東京"}]}','',NULL,concat(repeat('界',1024),'${marker}'),'${marker}','${marker}'),
 (9007199254740994,0,NULL,NULL,'another record',NULL,'',NULL,NULL,NULL,NULL);
 GRANT SELECT(id,amount,moment,zoned,note,document,blank,missing,clipped,password_hash) ON drawer_items TO ${account};
 CREATE VIEW drawer_view WITH(security_invoker=true,security_barrier=true) AS SELECT note,blank,missing FROM drawer_items;
 GRANT SELECT(note,blank,missing) ON drawer_view TO ${account};`)
  return {
    revoke: () => execute(`REVOKE SELECT(note) ON drawer_items FROM ${account}`),
    restore: () => execute(`GRANT SELECT(note) ON drawer_items TO ${account}`),
    change: () => execute("UPDATE drawer_items SET note='changed' WHERE id=9007199254740994;"),
  }
}
export function revokeNote(fixture) {
  const { execute, username, database, user } = fixture
  execute(
    ['psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-U', username, '-d', database],
    `REVOKE SELECT(note) ON drawer_items FROM ${user}`,
  )
}
