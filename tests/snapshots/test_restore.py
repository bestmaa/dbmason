import secrets
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from test_backup import settings, grant
from fixture import fixture
from backup import capture, ENGINES
from runtime import IMAGES, docker
from vault import access, open_point, seal
from restore import rehearse
from cryptography.exceptions import InvalidTag


class Restore(unittest.TestCase):
    def test_rehearsal(self):
        for engine in ("postgresql", "mysql"):
            with self.subTest(engine=engine), fixture(engine) as source, tempfile.TemporaryDirectory() as path:
                root = Path(path)
                adapter = ENGINES[engine]
                policy = settings(root, engine, source)
                tables, _ = adapter.inventory(source, "example")
                before = adapter.proof(source, "example", tables)
                for selected, count in [("*", 3), (["child", "parent"], 2)]:
                    policy["tables"] = selected
                    backup = grant(root, policy)
                    report = capture(backup)
                    point = report["point"]
                    target = "dbmason-drill-" + secrets.token_hex(12)
                    approval = policy | dict(operation="rehearse", reviewer="bob", point=point,
                                             image=IMAGES[engine], destination=target,
                                             versions=report["versions"], sha256=report["sha256"])
                    with patch("restore.isolated") as blocked:
                        for change in [dict(reviewer="alice"), dict(versions=["unsupported"]),
                                       dict(sha256="0"*64), dict(destination=source)]:
                            with self.assertRaises(ValueError):
                                rehearse(grant(root, approval | change))
                        with self.assertRaises(ValueError):
                            rehearse(backup)
                        policy_data, store, cipher = access(backup, "backup")
                        manifest, data = open_point(policy_data, store, cipher, point)
                        artifact = store / (point + ".sealed")
                        original = artifact.read_bytes()
                        artifact.write_bytes(original[:-1])
                        with self.assertRaises(InvalidTag):
                            rehearse(grant(root, approval))
                        artifact.write_bytes(seal(cipher, manifest | dict(dependencies=["child:missing"]), data))
                        with self.assertRaises(ValueError):
                            rehearse(grant(root, approval))
                        artifact.write_bytes(original)
                        blocked.assert_not_called()
                    result = rehearse(grant(root, approval))
                    self.assertEqual(result["tables"], count)
                    self.assertTrue(result["targetRemoved"])
                    self.assertFalse(result["promotionAuthorized"])
                    self.assertFalse(docker("ps", "-aq", "--filter", "name=" + target))
                    self.assertEqual(before, adapter.proof(source, "example", tables))
                    print(engine, count, "tables verified in", result["durationMs"], "ms", flush=True)
                approval["destination"] = target = "dbmason-drill-" + secrets.token_hex(12)
                existing = docker("create", "--pull=never", "--network=none", "--name", target,
                                  IMAGES[engine]).decode().strip()
                try:
                    with self.assertRaises(ValueError):
                        rehearse(grant(root, approval))
                    self.assertEqual(docker("inspect", "-f", "{{.Id}} {{.State.Status}}", target)
                                     .decode().strip(), existing + " created")
                finally:
                    docker("rm", "-v", existing)
                with patch.object(adapter, "proof", return_value={}):
                    with self.assertRaises(ValueError):
                        rehearse(grant(root, approval))
                self.assertFalse((store / (target + ".json")).exists())
                self.assertFalse(docker("ps", "-aq", "--filter", "name=" + target))
                self.assertEqual(before, adapter.proof(source, "example", tables))


if __name__ == "__main__":
    unittest.main()
