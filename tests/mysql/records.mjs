export function seed({ user, database }, sql, marker) {
  const account = `'${user}'@'%'`
  const execute = (text) => sql(`USE ${database};SET NAMES utf8mb4;SET time_zone='+00:00'; ${text}`)
  execute(`CREATE TABLE drawer_items (
 id bigint primary key, amount decimal(34,8), moment timestamp(6), zoned varchar(48),
 note text, document json, blank text, missing text, clipped text, password_hash text, withheld text
 );
 INSERT INTO drawer_items VALUES
 (9007199254740993,12345678901234567890123456.12345678,'2024-02-29 12:34:56.123456','2024-02-29T18:04:56.123456+05:30',
 'नमस्ते 🌱
 <img src=x onerror=alert(1)>','{"nested":[{"id":9007199254740993,"text":"東京"}]}','',NULL,concat(repeat('界',1024),'${marker}'),'${marker}','${marker}'),
 (9007199254740994,0,NULL,NULL,'another record',NULL,'',NULL,NULL,NULL,NULL);
 GRANT SELECT(id,amount,moment,zoned,note,document,blank,missing,clipped,password_hash) ON drawer_items TO ${account};
 CREATE SQL SECURITY INVOKER VIEW drawer_view AS SELECT note,blank,missing FROM drawer_items;
 GRANT SELECT(note,blank,missing),SHOW VIEW ON drawer_view TO ${account};`)
  return {
    revoke: () => execute(`REVOKE SELECT(note) ON drawer_items FROM ${account}`),
    restore: () => execute(`GRANT SELECT(note) ON drawer_items TO ${account}`),
    change: () => execute("UPDATE drawer_items SET note='changed' WHERE id=9007199254740994;"),
  }
}
export function revokeNote(fixture) {
  const { execute, database, user } = fixture
  execute(
    ['sh', '-ec', 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql --user=root --batch -N'],
    `REVOKE SELECT(note) ON ${database}.drawer_items FROM '${user}'@'%'`,
  )
}
