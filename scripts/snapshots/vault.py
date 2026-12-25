"""Private local recovery points. Only sealed packages reach the archive directory."""
import hashlib
import json
import os
import re
import shutil
import stat
import tempfile
import time
from pathlib import Path

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

LIMIT = 32 * 1024 * 1024
FORMAT = b"DBMASON-SNAPSHOT-1\n"


def require(ok):
    if not ok:
        raise ValueError("Recovery point check failed")


def private(path, directory=False):
    path = Path(path)
    info = path.lstat()
    require(path.is_absolute() and path.resolve() == path and info.st_uid == os.geteuid())
    require((info.st_mode & 0o077) == 0)
    if directory:
        require(stat.S_ISDIR(info.st_mode))
    else:
        require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1 and info.st_size <= LIMIT + 1048576)
    return path


def digest(data):
    return hashlib.sha256(data).hexdigest()


def name(value):
    require(isinstance(value, str) and re.fullmatch("[a-z][a-z0-9_]{0,47}", value))
    return value


def access(path, action):
    policy = json.loads(private(path).read_bytes())
    require(policy["operation"] == action and policy["uid"] == os.geteuid())
    require(time.time() < policy["expires"] <= time.time() + 86400)
    name(policy["reviewer"])
    name(policy["project"])
    require(policy["engine"] in ("postgresql", "mysql"))
    require(re.fullmatch("[0-9a-f]{64}", policy["source"]))
    require(policy["database"] not in ("mysql", "sys", "performance_schema", "information_schema",
                                       "postgres", "template0", "template1"))
    name(policy["database"])
    root = private(policy["directory"], True)
    key = private(policy["key"])
    require(root not in key.parents and root not in Path(path).parents)
    secret = key.read_bytes()
    require(len(secret) == 32)
    return policy, root, AESGCM(secret)


def room(root, minimum):
    require(shutil.disk_usage(root).free >= minimum + 16 * 1024 * 1024)


def save(root, filename, data):
    # Link a complete, flushed file without replacing any prior recovery point.
    with tempfile.NamedTemporaryFile(dir=root, prefix=".pending-", delete=False) as stream:
        temp = Path(stream.name)
        try:
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
            os.link(temp, root / filename)
        finally:
            temp.unlink(missing_ok=True)
    handle = os.open(root, os.O_DIRECTORY)
    try:
        os.fsync(handle)
    finally:
        os.close(handle)


def point_id(value):
    require(isinstance(value, str) and re.fullmatch("[a-f0-9]{32}", value))
    return value


def seal(cipher, manifest, payload):
    require(0 < len(payload) <= LIMIT)
    header = json.dumps(manifest, sort_keys=True, separators=(",", ":")).encode()
    require(len(header) < 512 * 1024)
    nonce = os.urandom(12)
    return FORMAT + nonce + cipher.encrypt(nonce, header + b"\n" + payload, FORMAT)


def unseal(cipher, data):
    require(data.startswith(FORMAT))
    body = data[len(FORMAT):]
    clear = cipher.decrypt(body[:12], body[12:], FORMAT)
    header, payload = clear.split(b"\n", 1)
    return json.loads(header), payload


def open_point(policy, root, cipher, point):
    path = private(root / (point_id(point) + ".sealed"))
    manifest, payload = unseal(cipher, path.read_bytes())
    require(manifest["id"] == point and manifest["sha256"] == digest(payload))
    require(0 < len(payload) <= LIMIT and len(payload) == manifest["bytes"])
    for key in ("engine", "source", "database", "project", "tables"):
        require(manifest[key] == policy[key])
    return manifest, payload
