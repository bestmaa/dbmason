"""MySQL 8.4. Single-database, ordinary InnoDB tables and a SELECT-only login."""
from runtime import execute
from vault import digest, name, require


def client(container, program, *args, data=b""):
    return execute(container, "sh", "-ec", 'MYSQL_PWD="$MYSQL_PASSWORD" exec "$@"',
                   "client", program, "--user=dbm_snapshot", "--protocol=socket", *args, data=data)


def query(container, database, sql):
    return client(container, "mysql", "--batch", "--skip-column-names", "--raw",
                  database, data=sql.encode()).decode().splitlines()


def version(container, database):
    return [query(container, database, "SELECT VERSION()")[0],
            client(container, "mysqldump", "--version").decode().strip()]


def inventory(container, database):
    grants = query(container, database, "SHOW GRANTS")
    expected = f"GRANT SELECT ON `{name(database)}`.* TO `dbm_snapshot`@`%`"
    require(sorted(grants) == sorted(["GRANT USAGE ON *.* TO `dbm_snapshot`@`%`", expected]))
    require(not query(container, database, """
      SELECT 1 FROM information_schema.tables WHERE table_schema=DATABASE()
      AND (table_type<>'BASE TABLE' OR engine<>'InnoDB' OR auto_increment IS NOT NULL) LIMIT 1"""))
    tables = query(container, database, """
      SELECT table_name FROM information_schema.tables WHERE table_schema=DATABASE()
      ORDER BY table_name""")
    links = query(container, database, """
      SELECT DISTINCT CONCAT(table_name,':',referenced_table_name)
      FROM information_schema.key_column_usage
      WHERE table_schema=DATABASE() AND referenced_table_schema=DATABASE() ORDER BY 1""")
    require(not query(container, database, """
      SELECT 1 FROM information_schema.key_column_usage WHERE table_schema=DATABASE()
      AND referenced_table_schema<>DATABASE() LIMIT 1"""))
    return tables, links


def dump(container, database, tables):
    return client(container, "mysqldump", "--single-transaction", "--skip-lock-tables",
                  "--skip-add-locks", "--skip-disable-keys", "--skip-add-drop-table",
                  "--no-tablespaces", "--set-gtid-purged=OFF", "--skip-triggers",
                  "--skip-comments", "--hex-blob", database, *tables)


def proof(container, database, tables):
    ddl = [query(container, database, f"SHOW CREATE TABLE `{name(t)}`") for t in tables]
    counts = [int(query(container, database, f"SELECT count(*) FROM `{name(t)}`")[0])
              for t in tables]
    return dict(schema=digest(repr(ddl).encode()), counts=counts, owner=None, acl="select-only")
