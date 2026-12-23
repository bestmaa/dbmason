"""Validate release metadata and scan only the tracked source tree."""
import datetime
import json
from pathlib import Path
import re
import subprocess
import tomllib


def require(ok, message):
    if not ok:
        raise ValueError(message)


def version():
    def package(name):
        return json.loads(Path(name).read_text())['version']

    value = package('package.json')
    require(re.fullmatch(r'\d+\.\d+\.\d+(-rc\.[1-9]\d*)?', value), 'Unexpected version')
    api = tomllib.loads(Path('apps/api/Cargo.toml').read_text())['package']
    lock = tomllib.loads(Path('apps/api/Cargo.lock').read_text())['package']
    [entry] = [p for p in lock if p['name'] == api['name']]
    require(value == package('apps/web/package.json') == api['version'] == entry['version'],
            'Component versions differ')
    changelog = Path('CHANGELOG.md').read_text()
    dates = re.findall(r'^## \[' + re.escape(value) + r'\] - ([\d-]+)$', changelog, re.M)
    require(len(dates) == 1, 'Missing or duplicate release heading')
    datetime.date.fromisoformat(dates[0])
    return value


def scan(path, data):
    name = path.name.lower()
    require(not re.search(r'\.(db|db-shm|db-wal|sqlite[0-9]?(-wal|-shm)?|dump|bak|pem|pfx|key|har|trace|zip|tgz|tar|env)$', name)
            or (str(path) == 'test.env' and data.strip() == b'NODE_OPTIONS="--no-deprecation --no-experimental-strip-types"'),
            'Unexpected generated or private file')
    require(not name.startswith('.env') or name.endswith('.example'), 'Environment file')
    require(not data.startswith((b'SQLite format 3\0', b'PGDMP', b'-- MySQL dump')), 'Database copy')
    if path.suffix == '.sql':
        require(str(path).startswith('apps/api/'), 'Unreviewed SQL file')
    secrets = rb'-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[a-zA-Z0-9_]{50,}|AKIA[A-Z0-9]{16}'
    require(not re.search(secrets, data), 'Credential marker')


if __name__ == '__main__':
    release = version()
    paths = subprocess.check_output(['git', 'ls-files', '-z']).decode().split('\0')
    for path in filter(None, paths):
        file = Path(path)
        require(not file.is_symlink() and file.is_file(), 'Expected a tracked regular file')
        scan(file, file.read_bytes())
    print('Release metadata and tracked file scan passed for', release)
