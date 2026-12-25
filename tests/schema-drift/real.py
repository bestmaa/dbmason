"""Qualify the catalog reads and inspect both database query logs."""
import os
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tests' / 'diagnostics'))
from servers import Server

sys.path.insert(0, str(ROOT / 'scripts' / 'schema-drift'))
from compare import ADAPTERS, observation


class Fixture(Server):
    def setup(self):
        self.query('CREATE TABLE parent (id INT PRIMARY KEY); '
                   'CREATE TABLE child (id INT PRIMARY KEY, parent_id INT, '
                   'CONSTRAINT child_parent FOREIGN KEY(parent_id) REFERENCES parent(id)); '
                   'CREATE INDEX child_lookup ON child(parent_id,id); '
                   'INSERT INTO parent VALUES (12345);')
        if self.pg:
            self.query(f"CREATE ROLE dbmason_observer LOGIN PASSWORD '{self.password}'; "
                       "REVOKE USAGE ON SCHEMA public FROM PUBLIC; "
                       "GRANT USAGE ON SCHEMA public TO dbmason_observer; "
                       "ALTER ROLE dbmason_observer SET log_statement='all';")
        else:
            self.query(f"CREATE USER 'dbmason_observer'@'localhost' IDENTIFIED BY '{self.password}'; "
                       "GRANT REFERENCES ON dbmason.* TO 'dbmason_observer'@'localhost'; "
                       "SET GLOBAL log_output='TABLE'; SET GLOBAL general_log=ON;")

    def inspect(self):
        adapter = ADAPTERS[self.engine]
        target = {'engine': self.engine, 'database': 'dbmason', 'schema': 'public' if self.pg else 'dbmason',
                  'user': 'dbmason_observer', 'accountHost': 'localhost', 'socket': self.socket,
                  'port': 5432 if self.pg else 3306}
        args, _ = adapter.client(target, self.password)
        result = subprocess.run(['docker', 'exec', '-i', '-e', self.secret, self.name, *args],
                                env={**os.environ, self.secret: self.password}, input=adapter.SQL,
                                text=True, capture_output=True, timeout=15)
        if result.returncode:
            raise RuntimeError(result.stderr)
        return result.stdout, observation(adapter, target, result)

    def logs(self):
        if self.pg:
            result = subprocess.run(['docker', 'logs', self.name], text=True, capture_output=True, check=True)
            begin = result.stderr.index('statement: BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
            end = result.stderr.index('statement: ROLLBACK', begin)
            return result.stderr[begin:end]
        self.query('SET GLOBAL general_log=OFF;')
        return self.query("SELECT argument FROM mysql.general_log WHERE command_type='Query' "
                          "AND user_host LIKE 'dbmason_observer[%';").stdout


class Qualification(unittest.TestCase):
    def test_catalog_only_and_no_direct_access(self):
        for engine in ADAPTERS:
            with self.subTest(engine=engine), Fixture(engine).run() as server:
                output, (version, objects, issue) = server.inspect()
                self.assertIsNotNone(version)
                self.assertIsNone(issue)
                self.assertIn(('index', 'child', 'child_lookup'), objects)
                self.assertIn(('constraint', 'child', 'child_parent'), objects)
                self.assertNotIn('12345', output)
                log = server.logs()
                self.assertIn('READ ONLY', log)
                self.assertRegex(log, r'pg_namespace|information_schema\.tables')
                self.assertNotRegex(log.upper(), r'\b(CREATE|ALTER|DROP|GRANT|INSERT|UPDATE|DELETE|TRUNCATE)\s')
                self.assertNotRegex(log.lower(), r'\b(?:from|join)\s+(?:dbmason\.|public\.)?(?:child|parent)\b')
                self.assertNotIn('definition', log.lower())
                self.assertNotEqual(server.query('SELECT * FROM parent;', observer=True, check=False).returncode, 0)
                revoke = ('REVOKE USAGE ON SCHEMA public FROM dbmason_observer;' if server.pg else
                          "REVOKE REFERENCES ON dbmason.* FROM 'dbmason_observer'@'localhost'; "
                          "GRANT REFERENCES ON dbmason.parent TO 'dbmason_observer'@'localhost';")
                server.query(revoke)
                self.assertEqual(server.inspect()[1][2], 'limited-metadata')


if __name__ == '__main__':
    unittest.main()
