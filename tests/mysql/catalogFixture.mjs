export function mysqlFixture(execute, database, user, password) {
  execute(
    ['sh', '-ec', 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql --user=root --batch'],
    `CREATE DATABASE ${database};
     CREATE USER '${user}'@'%' IDENTIFIED BY '${password}';
     CREATE TABLE ${database}.invoices (id integer);
     CREATE TABLE ${database}.private_items (id integer);
     GRANT SELECT ON ${database}.invoices TO '${user}'@'%';`,
  )
}
