import time

from mysql import client
from runtime import execute
from vault import name


def admin(container, database, statement):
    execute(container, "sh", "-ec",
            'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql --user=root --batch "$1"',
            "admin", database, data=statement.encode())


def prepare(container, database):
    for _ in range(30):
        try:
            admin(container, database, "SELECT 1")
            break
        except ValueError:
            time.sleep(1)
    admin(container, database, f"""REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'dbm_snapshot'@'%';
          GRANT SELECT ON `{name(database)}`.* TO 'dbm_snapshot'@'%';""")


def restore(container, database, payload):
    # Only on the fresh disposable instance, for the duration of the load.
    rights = "CREATE,INSERT,REFERENCES,ALTER,INDEX"
    admin(container, database, f"GRANT {rights} ON `{name(database)}`.* TO 'dbm_snapshot'@'%'")
    try:
        client(container, "mysql", "--binary-mode", "--local-infile=0", "--batch", database, data=payload)
    finally:
        admin(container, database, f"REVOKE {rights} ON `{name(database)}`.* FROM 'dbm_snapshot'@'%'")
