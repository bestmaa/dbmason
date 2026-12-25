"""Provision an empty disposable target. No command accepts an existing target ID."""
import os
import re
import secrets
import time
from contextlib import contextmanager

from runtime import IMAGES, docker, execute, inspect
from vault import name, require


def unused(target):
    require(re.fullmatch("dbmason-drill-[a-f0-9]{24}", target))
    require(not docker("ps", "-aq", "--filter", "name=^/" + target + "$"))


@contextmanager
def isolated(engine, database, target):
    unused(target)
    settings = ({"POSTGRES_PASSWORD": secrets.token_hex(24), "POSTGRES_DB": name(database)}
                if engine == "postgresql" else
                {"MYSQL_ROOT_PASSWORD": secrets.token_hex(24), "MYSQL_DATABASE": name(database),
                 "MYSQL_USER": "dbm_snapshot", "MYSQL_PASSWORD": secrets.token_hex(24)})
    env = [part for key in settings for part in ("--env", key)]
    container = docker("run", "-d", "--network=none", "--pull=never", "--log-driver=none",
                       "--memory=1g", "--cpus=2", "--pids-limit=256", "--name", target,
                       *env, IMAGES[engine], environment={**os.environ, **settings}).decode().strip()
    require(re.fullmatch("[0-9a-f]{64}", container))
    try:
        inspect(container, engine)
        for _ in range(90):
            try:
                process = execute(container, "cat", "/proc/1/comm").strip()
                if process in (b"postgres", b"mysqld"):
                    break
            except ValueError:
                pass
            time.sleep(1)
        else:
            raise RuntimeError("Target did not start")
        yield container
    finally:
        docker("rm", "-fv", container)
