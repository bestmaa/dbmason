import contextlib
import os
import runpy
import secrets
import subprocess
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2] / 'scripts' / 'diagnostics'
IMAGES = {
    'mysql': 'mysql:8.4.10@sha256:c592c15aaf4a1961e15d82eb31ea5987dda862d1c4b1e93424438c0e91dc1f8d',
    'postgresql': 'postgres:17-alpine@sha256:742f40ea20b9ff2ff31db5458d127452988a2164df9e17441e191f3b72252193',
}


class Server:
    def __init__(self, engine):
        self.engine = engine
        self.admin = secrets.token_hex(20)
        self.password = secrets.token_hex(20)
        self.name = 'dbmason-diagnostics-' + secrets.token_hex(8)
        self.pg = engine == 'postgresql'
        self.socket = '/var/run/postgresql' if self.pg else '/var/run/mysqld/mysqld.sock'
        self.secret = 'PGPASSWORD' if self.pg else 'MYSQL_PWD'

    @contextlib.contextmanager
    def run(self):
        key = 'POSTGRES_PASSWORD' if self.pg else 'MYSQL_ROOT_PASSWORD'
        database = 'POSTGRES_DB' if self.pg else 'MYSQL_DATABASE'
        subprocess.run(['docker', 'run', '--pull=never', '--rm', '--detach', '--network', 'none',
                        '--name', self.name, '-e', key, '-e', database, IMAGES[self.engine]],
                       env={**os.environ, key: self.admin, database: 'dbmason'},
                       check=True, stdout=subprocess.DEVNULL)
        try:
            for _ in range(90):
                if self.query('SELECT 1;', check=False).returncode == 0:
                    # Wait for the final server, after the temporary init process exits.
                    ready = subprocess.run(['docker', 'exec', self.name, 'cat', '/proc/1/comm'],
                                           capture_output=True, check=True)
                    if ready.stdout.strip() in (b'postgres', b'mysqld'):
                        break
                time.sleep(1)
            else:
                raise RuntimeError('startup timed out')
            self.setup()
            yield self
        finally:
            subprocess.run(['docker', 'rm', '-fv', self.name], check=True, stdout=subprocess.DEVNULL)

    def query(self, sql, observer=False, check=True, background=False):
        user = 'dbmason_observer' if observer else ('postgres' if self.pg else 'root')
        client = (['psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-U', user, '-d', 'dbmason']
                  if self.pg else ['mysql', '-BN', '-u', user, 'dbmason'])
        cmd = ['docker', 'exec', '-i', '-e', self.secret, self.name, *client]
        env = {**os.environ, self.secret: self.password if observer else self.admin}
        if background:
            proc = subprocess.Popen(cmd, env=env, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL,
                                    stderr=subprocess.DEVNULL, text=True)
            proc.stdin.write(sql)
            proc.stdin.close()
            return proc
        result = subprocess.run(cmd, input=sql, env=env, text=True, capture_output=True, timeout=20)
        if check and result.returncode:
            raise RuntimeError('fixture operation failed')
        return result

    def setup(self):
        self.query('CREATE TABLE private_sentinel(id INT PRIMARY KEY); INSERT INTO private_sentinel VALUES (1);')
        if self.pg:
            self.query(f"CREATE ROLE dbmason_observer LOGIN PASSWORD '{self.password}';")
        else:
            self.query(f"CREATE USER 'dbmason_observer'@'localhost' IDENTIFIED BY '{self.password}';")
        ddl = runpy.run_path(str(ROOT / 'infrastructure' / self.engine / 'definition.py'))['DEFINITION']
        result = self.query(ddl, check=False)
        if result.returncode:
            raise RuntimeError('aggregate setup failed')
        assert self.query('SELECT * FROM private_sentinel;', observer=True, check=False).returncode
