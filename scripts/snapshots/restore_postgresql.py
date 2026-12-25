import time

from runtime import execute


def prepare(container, database):
    for _ in range(30):
        try:
            execute(container, "pg_isready", "-U", "postgres", "-d", database)
            break
        except ValueError:
            time.sleep(1)
    execute(container, "psql", "-XqAt", "-v", "ON_ERROR_STOP=1", "-U", "postgres",
            "-d", database, data=b"CREATE ROLE dbm_snapshot LOGIN; GRANT CREATE ON SCHEMA public TO dbm_snapshot;")


def restore(container, database, payload):
    execute(container, "pg_restore", "-U", "dbm_snapshot", "-d", database,
            "--single-transaction", "--no-owner", "--no-privileges", "--exit-on-error", data=payload)
