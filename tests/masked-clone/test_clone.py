from contextlib import closing
import hashlib
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'scripts/masked-clone'))
import clone


class Clone(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.directory = Path(tmp.name) / 'release'
        self.directory.mkdir(mode=0o700)
        self.trust = Path(tmp.name).resolve() / 'trust'
        self.trust.mkdir(mode=0o700)
        env = patch.dict(os.environ, DBMASON_CLONE_TRUST=str(self.trust))
        env.start()
        self.addCleanup(env.stop)
        self.path = self.directory / 'masked.sqlite'
        self.source = clone.fixture()
        self.addCleanup(self.source.close)
        self.plan = clone.preview(self.source, 'staging')
        self.keys = {role: Ed25519PrivateKey.generate() for role in clone.ROLES}
        self.sign()

    def sign(self):
        for role, key in self.keys.items():
            public = key.public_key().public_bytes(Encoding.Raw, PublicFormat.Raw)
            (self.trust / (role + '.pub')).write_bytes(public)
            message = clone.approval(self.plan, role)
            (self.directory / (role + '.sig')).write_bytes(key.sign(message))

    def cli(self, *args, ok=True):
        result = subprocess.run([sys.executable, '-B', clone.__file__, *args], capture_output=True)
        self.assertEqual(result.stderr, b'')
        self.assertNotIn(b'private-sentinel', result.stdout)
        self.assertEqual(result.returncode, 0 if ok else 1)
        return result.stdout

    def test_relations_and_private_data(self):
        for role in clone.ROLES:
            self.assertEqual(self.cli('review', 'staging', role), clone.approval(self.plan, role))
        report = json.loads(self.cli('clone', 'staging', self.directory))
        raw = self.path.read_bytes()
        self.assertEqual(report['sha256'], hashlib.sha256(raw).hexdigest())
        self.assertNotIn(b'private-sentinel', raw)
        self.assertNotIn(b'other@example.invalid', raw)
        self.assertEqual(self.path.stat().st_mode & 0o777, 0o600)
        with closing(sqlite3.connect(self.path)) as dest, closing(sqlite3.connect(':memory:')) as backup:
            self.assertEqual(dest.execute('PRAGMA foreign_key_check').fetchall(), [])
            self.assertEqual(dest.execute('SELECT count(*),count(DISTINCT email),count(email) FROM customers')
                             .fetchone(), (3, 2, 2))
            self.assertEqual(dest.execute('SELECT count(*),count(customer_id),count(DISTINCT customer_id) FROM orders')
                             .fetchone(), (4, 3, 2))
            self.assertEqual(dest.execute('SELECT count(*) FROM orders JOIN customers ON customer_id=customers.id '
                                          'WHERE email IS NULL').fetchone(), (1,))
            dest.backup(backup)
            self.assertNotIn(b'private-sentinel', backup.serialize())
            self.assertNotIn('private-sentinel', '\n'.join(dest.iterdump()))
        self.cli('clone', 'staging', self.directory, ok=False)
        self.assertEqual(self.path.read_bytes(), raw)

    def test_deny_changed_target_missing_right_and_shared_key(self):
        for target in ('development', 'production'):
            self.cli('clone', target, self.directory, ok=False)
        for role in clone.ROLES:
            (self.directory / (role + '.sig')).unlink()
            self.cli('clone', 'staging', self.directory, ok=False)
            self.sign()
        self.keys['privacy'] = self.keys['destination']
        self.sign()
        self.cli('clone', 'staging', self.directory, ok=False)
        self.assertFalse(self.path.exists())

    def test_unmapped_and_budget(self):
        with closing(clone.fixture(extra=True)) as changed, self.assertRaises(ValueError):
            clone.publish(changed, 'staging', self.directory)
        self.source.execute('PRAGMA query_only=OFF')
        self.source.executemany('INSERT INTO orders(id) VALUES (?)', [(n,) for n in range(100, 165)])
        self.source.execute('PRAGMA query_only=ON')
        with self.assertRaises(ValueError):
            clone.preview(self.source, 'staging')
        self.assertFalse(self.path.exists())

    def test_interruptions(self):
        before = self.source.serialize()
        files = set(self.directory.iterdir())
        for at in (1, 2):
            calls = []

            def stop():
                calls.append(True)
                if len(calls) == at:
                    raise KeyboardInterrupt

            with self.assertRaises(KeyboardInterrupt):
                clone.publish(self.source, 'staging', self.directory, stop)
            self.assertEqual(self.source.serialize(), before)
            self.assertEqual(set(self.directory.iterdir()), files)


if __name__ == '__main__':
    unittest.main()
