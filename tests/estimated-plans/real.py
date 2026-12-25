"""Inspect disposable engines through the same reader and renderer as the CLI."""
import os
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'scripts' / 'estimated-plans'))
import review
from fixture import ADAPTERS, Fixture
from infrastructure import mysql_checks, postgresql_checks


def challenge(server, checks):
    adapter = ADAPTERS[server.engine]
    denied = subprocess.run(['docker', 'exec', '-i', '-e', server.secret, server.name, *adapter.CLIENT],
                            env={**os.environ, server.secret: server.password},
                            input=checks.DENIED, text=True, capture_output=True, timeout=7)
    assert denied.returncode and not denied.stdout
    holder = server.query(checks.HOLD, background=True)
    for _ in range(25):
        if server.query(checks.LOCKED).stdout.strip() == '1':
            break
        time.sleep(.05)
    else:
        raise AssertionError('fixture lock was not acquired')
    start = time.monotonic()
    try:
        server.inspect('indexed')
    except (PermissionError, ValueError):
        assert time.monotonic() - start < 4
    else:
        raise AssertionError('blocked plan unexpectedly succeeded')
    assert holder.wait(timeout=8) == 0


def exercise(engine):
    pg = engine == 'postgresql'
    checks = postgresql_checks if pg else mysql_checks
    with Fixture(engine).run() as server:
        initial = server.query(checks.SNAPSHOT).stdout

        plans = {k: review.decode(engine, server.inspect(k)) for k in ('indexed', 'unindexed')}
        html = review.render(engine, plans)
        for key in [server.password, server.admin, 'hidden_index', 'private_sentinel', '827',
                    'indexed_value', 'plain_value', 'items', 'plan_reader', 'SELECT']:
            assert key not in html, 'unsafe report content'
        assert plans['indexed'][-1][0] == ('Index Scan' if pg else 'ref')
        assert plans['unindexed'][-1][0] == ('Seq Scan' if pg else 'ALL')
        for rows in plans.values():
            assert all('Unavailable' not in row for row in rows)
        for bad in ['denied', 'DELETE FROM items', 'indexed; DELETE FROM items', 'ANALYZE']:
            assert review.main([engine, bad])[1]['outcome'] == 'refused'
        challenge(server, checks)
        server.query(checks.REVOKE)
        try:
            server.inspect('indexed')
        except PermissionError:
            pass
        else:
            raise AssertionError('missing grant accepted')
        assert server.query(checks.SNAPSHOT).stdout == initial
        print(engine, plans, flush=True)


if __name__ == '__main__':
    with ThreadPoolExecutor(max_workers=2) as workers:
        list(workers.map(exercise, ['postgresql', 'mysql']))
