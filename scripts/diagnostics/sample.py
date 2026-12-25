"""Run one fixed aggregate read over a trusted local socket."""
import hashlib
import json
import os
import re
import sqlite3
import subprocess
import sys
from pathlib import Path

from history import sample
from infrastructure import mysql, postgresql

ADAPTERS = {'postgresql': postgresql, 'mysql': mysql}
FIELDS = ['connected', 'capacity', 'active', 'slow', 'blocked', 'bytes', 'counter', 'started', 'reset']


def decode(engine, output, separator):
    cells = output.rstrip('\n').split(separator)
    if len(cells) != len(FIELDS):
        raise ValueError
    values = {}
    for field, cell in zip(FIELDS, cells):
        if field in ('active', 'slow', 'blocked', 'bytes', 'counter') and cell in ('NULL', ''):
            values[field] = None
        elif re.fullmatch('[0-9]{1,20}', cell):
            values[field] = int(cell)
        else:
            raise ValueError
    if values['capacity'] == 0:
        raise ValueError
    return {**values, 'engine': engine, 'failedLogins': None,
            'counterKind': 'transactions' if engine == 'postgresql' else 'questions',
            'utilizationPercent': values['connected'] * 100 // values['capacity']}


def collect(engine, socket, database, password):
    args, env, sql, separator = ADAPTERS[engine].probe(socket, database, password)
    result = subprocess.run(args, input=sql, text=True, timeout=3, check=True,
                            env={'PATH': os.environ['PATH'], 'LC_ALL': 'C', **env},
                            stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    return decode(engine, result.stdout, separator)


def main(args):
    if len(args) != 4:
        return {'error': 'invalid'}
    engine, socket, database, state = args
    password = os.environ.pop('DBMASON_OBSERVER_PASSWORD', '')
    if (engine not in ADAPTERS or not Path(socket).is_absolute() or not password
            or not state or state == ':memory:'
            or not re.fullmatch('[a-z][a-z0-9_]{0,62}', database)):
        return {'error': 'invalid'}
    binding = hashlib.sha256(json.dumps([engine, socket, database]).encode()).hexdigest()
    return sample(state, binding, lambda: collect(engine, socket, database, password))


if __name__ == '__main__':
    os.umask(0o077)
    try:
        report = main(sys.argv[1:])
    except sqlite3.OperationalError as error:
        report = {'error': 'busy' if getattr(error, 'sqlite_errorcode', 0) == sqlite3.SQLITE_BUSY
                  else 'storage'}
    except Exception:
        report = {'error': 'unavailable'}
    print(json.dumps(report, separators=(',', ':')))
    sys.exit(int('error' in report))
