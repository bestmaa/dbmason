"""Operator-managed, short-lived grants for the local metadata rehearsal."""
import hashlib
import hmac
import json
import os
from pathlib import Path
import re
import secrets
import stat
import sys
import time

PROJECTS = ('orchard', 'harbor')
TOKEN = 'DBMASON_METADATA_TOKEN'
LIFETIME = 300


def require(ok):
    if not ok:
        raise ValueError('unavailable')


def private(directory):
    require(directory.is_absolute() and directory.resolve(strict=True) == directory)
    info = directory.lstat()
    require(stat.S_ISDIR(info.st_mode) and info.st_uid == os.geteuid()
            and not info.st_mode & 0o077)


def binding(project, issued, token):
    value = f'v1|stdio|{project}-catalog|{project}|{issued}|{issued + LIFETIME}'
    return hmac.new(token.encode('ascii'), value.encode('ascii'), hashlib.sha256).hexdigest()


def approve(directory, project):
    require(project in PROJECTS and directory.is_absolute())
    directory.mkdir(mode=0o700)
    private(directory)
    token = secrets.token_hex(32)
    issued = int(time.time())
    grant = dict(project=project, issued=issued, proof=binding(project, issued, token))
    for name, value in [('credential', token), ('grant.json', json.dumps(grant))]:
        with os.fdopen(os.open(directory / name, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), 'w') as f:
            f.write(value)


def authorize(directory, token):
    require(re.fullmatch('[0-9a-f]{64}', token))
    private(directory)
    flags = os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK
    with os.fdopen(os.open(directory / 'grant.json', flags), 'rb') as f:
        info = os.fstat(f.fileno())
        require(stat.S_ISREG(info.st_mode) and info.st_uid == os.geteuid()
                and not info.st_mode & 0o077 and info.st_size <= 512)
        raw = f.read(513)
    require(len(raw) <= 512)
    grant = json.loads(raw)
    require(isinstance(grant, dict) and set(grant) == {'project', 'issued', 'proof'})
    project, issued = grant['project'], grant['issued']
    require(project in PROJECTS and type(issued) is int and issued <= time.time() < issued + LIFETIME)
    require(hmac.compare_digest(binding(project, issued, token), grant['proof']))
    return project


def revoke(directory):
    private(directory)
    grant = directory / 'grant.json'
    credential = directory / 'credential'
    info = grant.lstat()
    require(stat.S_ISREG(info.st_mode) and info.st_uid == os.geteuid() and info.st_size <= 512)
    data = json.loads(grant.read_bytes())
    require(set(data) == {'project', 'issued', 'proof'} and data['project'] in PROJECTS)
    require(type(data['issued']) is int and re.fullmatch('[0-9a-f]{64}', data['proof']))
    # Removing the grant takes priority even if the launcher consumed the secret file.
    grant.unlink()
    try:
        info = credential.lstat()
    except FileNotFoundError:
        return
    require(stat.S_ISREG(info.st_mode) and info.st_uid == os.geteuid() and info.st_size == 64)
    token = credential.read_text()
    require(hmac.compare_digest(data['proof'], binding(data['project'], data['issued'], token)))
    credential.unlink()


if __name__ == '__main__':
    try:
        os.umask(0o077)
        if len(sys.argv) == 4 and sys.argv[1] == 'approve':
            approve(Path(sys.argv[3]), sys.argv[2])
            print('Approved one local catalog reader for five minutes.')
        elif len(sys.argv) == 3 and sys.argv[1] == 'revoke':
            revoke(Path(sys.argv[2]))
            print('Revoked local catalog access.')
        else:
            raise ValueError
    except Exception:
        sys.exit('Local grant unavailable.')
