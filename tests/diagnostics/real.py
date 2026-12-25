"""Real aggregate reads through the same CLI and clients used outside the fixture."""
import json
import os
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory

from servers import ROOT, Server


def cli(s, path, state='history'):
    client = 'psql' if s.pg else 'mysql'
    bridge = path / client
    bridge.write_text(f'#!/bin/sh\nexec docker exec -i -e {s.secret} -e PGOPTIONS -e PGCONNECT_TIMEOUT '
                      f'{s.name} {client} "$@"\n')
    bridge.chmod(0o700)
    env = {**os.environ, 'PATH': str(path) + ':' + os.environ['PATH'],
           'DBMASON_OBSERVER_PASSWORD': s.password}
    proc = subprocess.run([sys.executable, '-B', str(ROOT / 'sample.py'), s.engine, s.socket,
                           'dbmason', str(path / state)], text=True, capture_output=True,
                          env=env, timeout=6)
    assert not proc.stderr
    for secret in [s.admin, s.password, 'private_sentinel', 'activity_sentinel',
                   'SELECT', 'SLEEP', 'dbmason_observer', 'CPU', 'memory']:
        assert secret not in proc.stdout
    result = json.loads(proc.stdout)
    assert proc.returncode == int('error' in result)
    return result


def browse(s):
    delay = 'pg_sleep' if s.pg else 'SLEEP'
    sql = f'SELECT id,{delay}(0.005) FROM private_sentinel WHERE id=1;\n'
    start = time.monotonic()
    rows = s.query(sql * 120).stdout.splitlines()
    assert len(rows) == 120
    return round(1000 * (time.monotonic() - start))


def exercise(engine):
    with Server(engine).run() as s, TemporaryDirectory() as folder:
        path = Path(folder)
        sleep = 'pg_sleep' if s.pg else 'SLEEP'
        lock = 'SELECT id FROM private_sentinel WHERE id=1 FOR UPDATE;'
        holder = s.query(f'BEGIN; {lock} SELECT {sleep}(10); ROLLBACK;\n', background=True)
        reader = s.query(f"SELECT {sleep}(10), 'activity_sentinel';\n", background=True)
        time.sleep(0.6)
        waiter = s.query(f'BEGIN; {lock} ROLLBACK;\n', background=True)
        baseline = browse(s)
        time.sleep(5.3)
        with ThreadPoolExecutor(max_workers=1) as pool:
            concurrent = pool.submit(browse, s)
            time.sleep(0.15)
            report = cli(s, path)
            assert not concurrent.done()
            loaded = concurrent.result()
        assert 'sample' in report, report
        point = report['sample']
        assert point['slow'] >= 2 and point['blocked'] >= 1, point
        assert point['failedLogins'] is None
        assert point['bytes'] and point['counter'] > 0
        assert {a['metric'] for a in report['alerts']} == {'slow', 'blocked'}
        assert cli(s, path) == {'error': 'rate-limited'}
        for proc in [holder, reader, waiter]:
            assert proc.wait(timeout=10) == 0
        time.sleep(max(0, point['sampledAt'] + 10.1 - time.time()))
        clean = cli(s, path)
        assert clean['sample']['blocked'] == clean['sample']['slow'] == 0
        assert len(clean['alerts']) == 2 and all(a['state'] == 'recovered' for a in clean['alerts'])
        assert clean['trends']['counterDelta'] > 0
        assert clean['trends']['growthBytes'] is not None
        revoke = ('REVOKE EXECUTE ON FUNCTION public.dbmason_metrics_v1() FROM dbmason_observer;' if s.pg else
                  "REVOKE SELECT ON dbmason_metrics_v1 FROM 'dbmason_observer'@'localhost';")
        s.query(revoke)
        assert cli(s, path, 'revoked')['error'] == 'unavailable'
        print(json.dumps({'engine': engine, 'reads': 120, 'baselineMs': baseline,
                          'withSampleMs': loaded, 'differenceMs': loaded - baseline,
                          'longActivity': point['slow'], 'blocked': point['blocked']}), flush=True)


if __name__ == '__main__':
    with ThreadPoolExecutor(max_workers=2) as workers:
        list(workers.map(exercise, ['postgresql', 'mysql']))
