"""Rehearse an approved recovery point and record evidence only after cleanup."""
import json
import os
import sys
import time

import restore_mysql
import restore_postgresql
from backup import ENGINES, progress, scope
from rehearsal import isolated, unused
from runtime import IMAGES, docker
from vault import access, open_point, require, room, save


def preflight(path):
    policy, root, cipher = access(path, "rehearse")
    manifest, payload = open_point(policy, root, cipher, policy["point"])
    engine = policy["engine"]
    require(manifest["reviewer"] != policy["reviewer"])
    require(policy["sha256"] == manifest["sha256"] and time.time() < manifest["expires"])
    require(policy["image"] == manifest["image"] == IMAGES[engine])
    require(policy["versions"] == manifest["version"])
    tables, links = scope(policy["tables"], manifest["included"], manifest["dependencies"])
    require(tables == manifest["included"] and links == manifest["dependencies"])
    require(len(tables) == len(manifest["proof"]["counts"]))
    unused(policy["destination"])
    room(root, 8192)
    storage = docker("info", "--format", "{{.DockerRootDir}}").decode().strip()
    room(storage, max(2 * 1024**3, 8 * len(payload)))
    return policy, root, manifest, payload


def rehearse(path):
    started = time.monotonic()
    policy, root, manifest, payload = preflight(path)
    engine = policy["engine"]
    database = policy["database"]
    adapter = ENGINES[engine]
    loader = restore_mysql if engine == "mysql" else restore_postgresql
    progress("provision")
    with isolated(engine, database, policy["destination"]) as target:
        require(target != policy["source"])
        loader.prepare(target, database)
        require(adapter.version(target, database) == manifest["version"])
        require(adapter.inventory(target, database) == ([], []))
        require(access(path, "rehearse")[0] == policy and time.time() < manifest["expires"])
        progress("restore")
        loader.restore(target, database, payload)
        progress("compare")
        tables, links = scope("*", *adapter.inventory(target, database))
        require(tables == manifest["included"] and links == manifest["dependencies"])
        require(adapter.proof(target, database, tables) == manifest["proof"])
    require(access(path, "rehearse")[0] == policy)
    result = dict(point=policy["point"], engine=engine, state="rehearsed",
                  backupReviewer=manifest["reviewer"], restoreReviewer=policy["reviewer"],
                  verifiedAt=int(time.time()), durationMs=round((time.monotonic() - started) * 1000),
                  tables=len(tables), checks=["schema", "counts", "dependencies", "owner", "grants"],
                  targetRemoved=True, promotionAuthorized=False)
    save(root, policy["destination"] + ".json", json.dumps(result).encode())
    return result


if __name__ == "__main__":
    os.umask(0o077)
    try:
        require(len(sys.argv) == 2)
        print(json.dumps(rehearse(sys.argv[1])))
    except (Exception, KeyboardInterrupt):
        sys.exit("Rehearsal failed. Do not promote this recovery point.")
