"""Create or inspect one encrypted recovery point using a private policy."""
import json
import os
import secrets
import sys
import time

import mysql
import postgresql
from runtime import IMAGES, inspect
from vault import LIMIT, access, digest, name, open_point, require, room, save, seal, unseal

ENGINES = {"postgresql": postgresql, "mysql": mysql}


def scope(requested, tables, links):
    require(0 < len(tables) <= 64 and len(set(tables)) == len(tables))
    for table in tables:
        name(table)
    require(requested == "*" or isinstance(requested, list))
    chosen = sorted(tables if requested == "*" else requested)
    require(0 < len(chosen) == len(set(chosen)) and set(chosen) <= set(tables))
    dependencies = []
    for link in links:
        child, parent = link.split(":")
        require(child in tables and parent in tables)
        if child in chosen:
            require(parent in chosen)
            dependencies.append(link)
    return chosen, sorted(dependencies)


def progress(stage):
    print(json.dumps({"stage": stage}), file=sys.stderr, flush=True)


def capture(path):
    policy, root, cipher = access(path, "backup")
    engine = policy["engine"]
    adapter = ENGINES[engine]
    days = policy["retentionDays"]
    require(type(days) is int and 1 <= days <= 365 and policy["quiesced"] is True)
    source, database = policy["source"], policy["database"]
    require(engine != "mysql" or "_" not in database)
    room(root, LIMIT)
    inspect(source, engine)
    progress("inventory")
    version = adapter.version(source, database)
    inventory = adapter.inventory(source, database)
    tables, links = scope(policy["tables"], *inventory)
    proof = adapter.proof(source, database, tables)
    progress("copy")
    payload = adapter.dump(source, database, tables)
    require(adapter.inventory(source, database) == inventory)
    require(adapter.proof(source, database, tables) == proof)
    now = int(time.time())
    point = secrets.token_hex(16)
    manifest = {key: policy[key] for key in ("engine", "source", "project", "database", "tables")}
    manifest.update(id=point, image=IMAGES[engine], version=version, included=tables,
                    dependencies=links, proof=proof, created=now, expires=now + days * 86400,
                    bytes=len(payload), sha256=digest(payload), reviewer=policy["reviewer"])
    progress("seal")
    sealed = seal(cipher, manifest, payload)
    room(root, len(sealed))
    approved, _, current_key = access(path, "backup")
    require(approved == policy)
    # Check the current key again in case the reference was rotated.
    require(unseal(current_key, sealed) == (manifest, payload))
    save(root, point + ".sealed", sealed)
    return summary(path, point)


def summary(path, point):
    policy, root, cipher = access(path, "backup")
    manifest, _ = open_point(policy, root, cipher, point)
    return dict(point=point, engine=manifest["engine"], versions=manifest["version"],
                state="sealed", restoreVerified=False, size=manifest["bytes"],
                tableCount=len(manifest["included"]), dependencyCount=len(manifest["dependencies"]),
                created=manifest["created"], expires=manifest["expires"],
                expired=time.time() >= manifest["expires"], sha256=manifest["sha256"])


if __name__ == "__main__":
    os.umask(0o077)
    try:
        require(len(sys.argv) in (2, 3))
        result = capture(sys.argv[1]) if len(sys.argv) == 2 else summary(*sys.argv[1:])
        print(json.dumps(result))
    except (Exception, KeyboardInterrupt):
        sys.exit("Backup unavailable. Keep the previous recovery point.")
