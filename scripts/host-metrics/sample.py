"""One explicitly mapped, local, read-only metrics request on Linux."""
import json
import math
import os
from pathlib import Path
import re
import socket
import stat
import struct
import sys
import time

DEADLINE = 2
MAX_AGE = 60
LIMIT = 4096
SECRET = 'DBMASON_METRICS_READ_TOKEN'


def require(condition):
    if not condition:
        raise ValueError


def unique(pairs):
    obj = dict(pairs)
    require(len(obj) == len(pairs))
    return obj


def binding(directory, server):
    root = Path(directory)
    require(root.is_absolute() and root.resolve(strict=True) == root)
    info = root.stat()
    require(info.st_uid == os.getuid() and info.st_mode & 0o077 == 0)
    path = root / 'mapping.json'
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK), 'rb') as stream:
        info = os.fstat(stream.fileno())
        require(stat.S_ISREG(info.st_mode) and info.st_uid == os.getuid()
                and not info.st_mode & 0o022 and info.st_size <= LIMIT)
        data = json.loads(stream.read(LIMIT), object_pairs_hook=unique)
    require(set(data) == {'server', 'resource', 'scope', 'source'})
    require(all(re.fullmatch('[a-z][a-z0-9_-]{0,39}', value) for value in data.values()))
    require(data['server'] == server and data['scope'] in ('host', 'container'))
    endpoint = root / 'metrics.sock'
    info = endpoint.lstat()
    require(stat.S_ISSOCK(info.st_mode) and info.st_uid == os.getuid())
    return data, str(endpoint)


def request(endpoint, mapping, token):
    until = time.monotonic() + DEADLINE
    with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as client:
        client.settimeout(DEADLINE)
        client.connect(endpoint)
        peer = client.getsockopt(socket.SOL_SOCKET, socket.SO_PEERCRED, struct.calcsize('3i'))
        require(struct.unpack('3i', peer)[1] == os.getuid())
        query = dict(mapping, action='metrics.read.v1', bearer=token)
        client.sendall(json.dumps(query).encode() + b'\n')
        response = bytearray()
        while b'\n' not in response:
            client.settimeout(max(0, until - time.monotonic()))
            part = client.recv(LIMIT + 1 - len(response))
            require(part and len(response) + len(part) <= LIMIT)
            response.extend(part)
        return json.loads(response.decode(), object_pairs_hook=unique)


def sample(args):
    token = os.environ.pop(SECRET, '')
    missing = dict(cpuPercent=None, memoryBytes=None)
    if not args:
        return dict(missing, status='disabled')
    try:
        require(re.fullmatch('[a-zA-Z0-9_-]{24,256}', token))
        mapping, endpoint = binding(*args)
        data = request(endpoint, mapping, token)
        require(set(data) == set(mapping) | {'cpuPercent', 'memoryBytes', 'collectedAt'})
        require(all(data[k] == v for k, v in mapping.items()))
        cpu, memory, collected = data['cpuPercent'], data['memoryBytes'], data['collectedAt']
        require(type(cpu) in (float, int) and math.isfinite(cpu) and 0 <= cpu <= 100)
        require(type(memory) is int and 0 <= memory < 2**53)
        now = int(time.time())
        require(type(collected) is int and 0 <= now - collected <= MAX_AGE)
        return dict(status='available', source=mapping['source'], scope=mapping['scope'],
                    cpuPercent=cpu, memoryBytes=memory, collectedAt=collected,
                    ageSeconds=now - collected, maxAgeSeconds=MAX_AGE)
    except (OSError, ValueError, TypeError, OverflowError, RecursionError, AttributeError):
        return dict(missing, status='unavailable')


if __name__ == '__main__':
    report = sample(sys.argv[1:])
    print(json.dumps(report, allow_nan=False))
    sys.exit(int(report['status'] == 'unavailable'))
