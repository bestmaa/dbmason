"""Fresh local engines without host ports, network or durable volumes."""
import os
import secrets
import sys
import time
from contextlib import contextmanager
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts/snapshots"))
from runtime import IMAGES, docker, execute, require


def admin(container, engine, sql):
    if engine == "postgresql":
        return execute(container, "psql", "-XqAt", "-v", "ON_ERROR_STOP=1", "-U", "postgres",
                       "-d", "example", data=sql.encode())
    return execute(container, "sh", "-ec",
                   'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql --user=root --batch example',
                   data=sql.encode())


@contextmanager
def fixture(engine):
    pg = engine == "postgresql"
    settings = ({"POSTGRES_PASSWORD": secrets.token_hex(24), "POSTGRES_DB": "example"} if pg else
                {"MYSQL_ROOT_PASSWORD": secrets.token_hex(24), "MYSQL_DATABASE": "example",
                 "MYSQL_USER": "dbm_snapshot", "MYSQL_PASSWORD": secrets.token_hex(24)})
    env = [part for key in settings for part in ("--env", key)]
    container = docker("run", "-d", "--network=none", "--pull=never", "--log-driver=none",
                       *env, IMAGES[engine], environment={**os.environ, **settings}).decode().strip()
    try:
        for _ in range(90):
            try:
                process = execute(container, "cat", "/proc/1/comm").strip()
                if process in (b"postgres", b"mysqld"):
                    admin(container, engine, "SELECT 1")
                    break
            except ValueError:
                pass
            time.sleep(1)
        else:
            raise RuntimeError("Server did not start")
        if pg:
            admin(container, engine, "CREATE ROLE dbm_snapshot LOGIN; GRANT CREATE ON SCHEMA public TO dbm_snapshot;")
        else:
            admin(container, engine, """REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'dbm_snapshot'@'%';
                  GRANT SELECT ON example.* TO 'dbm_snapshot'@'%';""")
        schema = """
            CREATE TABLE parent (id integer PRIMARY KEY);
            CREATE TABLE child (id integer PRIMARY KEY, pid integer,
              CONSTRAINT child_parent FOREIGN KEY (pid) REFERENCES parent(id));
            CREATE TABLE other (id integer PRIMARY KEY);
            INSERT INTO parent VALUES (1),(2);
            INSERT INTO child VALUES (1,2);
            INSERT INTO other VALUES (3);
        """
        admin(container, engine, ("SET ROLE dbm_snapshot;" if pg else "") + schema)
        yield container
    finally:
        require(len(container) == 64)
        docker("rm", "-fv", container)
