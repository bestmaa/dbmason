"""Local Linux rehearsal transport. Run clients only in opted-in, isolated containers."""
import json
import os
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "snapshots"))
from runtime import docker, inspect

from model import MAX_ROWS, name, normalize, require
from infrastructure import mysql, postgresql

ENGINES = {"postgresql": postgresql, "mysql": mysql}


def connect(target, writing, password):
    require(set(target) == {"engine", "container", "database", "schema", "table"})
    engine, container = target["engine"], target["container"]
    require(engine in ENGINES and re.fullmatch("[a-f0-9]{64}", container))
    database, schema, table = (name(target[k]) for k in ("database", "schema", "table"))
    require(database not in {"postgres", "template0", "template1", "mysql", "sys",
                             "performance_schema", "information_schema"})
    require(schema == database if engine == "mysql" else schema == "public")
    inspect(container, engine)
    # Never request the container environment, which may hold bootstrap secrets.
    fields = docker("inspect", "--type=container", "--format",
                    "{{.Name}} {{.HostConfig.Privileged}} {{json .Mounts}}", container)
    label, privileged, mounts = fields.decode().split(" ", 2)
    require(re.fullmatch("/dbmason-transfer-test-[a-f0-9]{16}", label)
            and privileged == "false" and all(m["Type"] == "volume" for m in json.loads(mounts)),
            "not-isolated")
    adapter = ENGINES[engine]
    user = "transfer_writer" if writing else "transfer_reader"
    args, secret = adapter.client(database, user)

    def execute(query):
        raw = docker("exec", "-i", "-e", secret, container, "timeout", "12", *args,
                     data=query.encode(), environment={"PATH": os.environ["PATH"], secret: password})
        require(not raw or raw.endswith(b"\n"), "incomplete-read")
        return [line.split("\t") for line in raw.decode().split("\n")[:-1]]

    return Table(adapter, execute, user, database, schema, table, writing)


class Table:
    def __init__(self, adapter, execute, user, database, schema, table, writing):
        self.adapter, self.execute = adapter, execute
        self.args = user, database, schema, table, writing
        self.table = adapter.table_name(schema, table)

    def schema(self):
        return self.adapter.describe(self.execute, *self.args)

    def rows(self, schema, names):
        fields = [schema[column] for column in names]
        raw = self.execute(self.adapter.read(self.table, names, fields))
        require(raw and raw.pop() == ["complete"], "incomplete-read")
        require(len(raw) <= MAX_ROWS and all(len(row) == len(names) for row in raw), "row-limit")
        return [[normalize(cell, field) for cell, field in zip(row, fields)] for row in raw]

    def append(self, schema, names, rows):
        fields = [schema[column] for column in names]
        self.execute(self.adapter.insert(self.table, names, fields, rows))
