import json
import os
import secrets
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch

from fixture import fixture
from backup import capture, scope, summary
from vault import access, open_point
from cryptography.exceptions import InvalidTag


def settings(base, engine, container):
    key = base / "material"
    key.write_bytes(secrets.token_bytes(32))
    key.chmod(0o600)
    store = base / "archive"
    store.mkdir(mode=0o700)
    return dict(operation="backup", source=container, database="example", engine=engine,
                project="training", uid=os.geteuid(), reviewer="alice", tables="*",
                quiesced=True, key=str(key), directory=str(store), retentionDays=1,
                expires=int(time.time()) + 3600)


def grant(base, policy):
    path = base / policy["operation"]
    path.write_text(json.dumps(policy))
    path.chmod(0o600)
    return path


class Backup(unittest.TestCase):
    def test_invalid_scope(self):
        for tables in (["child"], ["other"], [], ["parent", "parent"]):
            with self.assertRaises(ValueError):
                scope(tables, ["parent", "child"], ["child:parent"])

    def test_guards(self):
        with tempfile.TemporaryDirectory() as path:
            root = Path(path)
            policy = settings(root, "postgresql", "a" * 64)
            for change in (dict(operation="restore"), dict(uid=os.geteuid() + 1),
                           dict(retentionDays=0), dict(retentionDays=366), dict(quiesced=False),
                           dict(expires=0), dict(key=str(root / "missing"))):
                with self.assertRaises((ValueError, FileNotFoundError)):
                    capture(grant(root, policy | change))
            with patch("vault.shutil.disk_usage") as disk:
                disk.return_value.free = 1
                with self.assertRaises(ValueError):
                    capture(grant(root, policy))
            Path(policy["directory"]).chmod(0o755)
            with self.assertRaises(ValueError):
                capture(grant(root, policy))

    def test_engines(self):
        for engine in ("postgresql", "mysql"):
            with self.subTest(engine=engine), fixture(engine) as container, tempfile.TemporaryDirectory() as path:
                root = Path(path)
                policy = settings(root, engine, container)
                archive = Path(policy["directory"])
                for tables, count in [("*", 3), (["parent", "child"], 2)]:
                    current = grant(root, policy | dict(tables=tables))
                    report = capture(current)
                    self.assertEqual(report["tableCount"], count)
                    self.assertEqual(report["dependencyCount"], 1)
                    self.assertFalse(report["restoreVerified"])
                    point = report["point"]
                    before = (archive / (point + ".sealed")).read_bytes()
                    self.assertNotIn(b"child_parent", before)
                    manifest, _ = open_point(*access(current, "backup"), point)
                    self.assertEqual(manifest["dependencies"], ["child:parent"])
                    self.assertEqual(manifest["expires"] - manifest["created"], 86400)
                    print(engine, count, report["versions"], "sealed", flush=True)
                with patch("vault.os.link", side_effect=KeyboardInterrupt):
                    with self.assertRaises(KeyboardInterrupt):
                        capture(current)
                self.assertEqual(len(list(archive.iterdir())), 2)
                target = archive / (point + ".sealed")
                self.assertEqual(target.read_bytes(), before)
                with self.assertRaises(ValueError):
                    summary(grant(root, policy | dict(tables=tables, project="other")), point)
                target.write_bytes(before[:-1] + bytes([before[-1] ^ 1]))
                with self.assertRaises(InvalidTag):
                    summary(current, point)


if __name__ == "__main__":
    unittest.main()
