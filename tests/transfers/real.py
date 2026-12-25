"""Exercise the CLI against four local, network-isolated servers."""
import json
import os
import runpy
import secrets
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tests" / "diagnostics"))
from servers import Server

CLI = ROOT / "scripts" / "transfers" / "transfer.py"


class Fixture(Server):
    def __init__(self, engine, reader):
        super().__init__(engine)
        self.name = "dbmason-transfer-test-" + secrets.token_hex(8)
        self.reader = reader
        self.sql = runpy.run_path(str(Path(__file__).parent / "infrastructure" / (engine + ".py")))

    def setup(self):
        self.query(self.sql["setup"](self.reader, self.password))
        self.container = subprocess.check_output(
            ["docker", "inspect", "--format={{.Id}}", self.name], text=True).strip()

    def target(self):
        return dict(engine=self.engine, database="dbmason", container=self.container,
                    schema="public" if self.pg else "dbmason", table="items" if self.reader else "stage")

    def admin_query(self, action):
        return self.query(self.sql[action]).stdout


def exercise(source, destination):
    baseline = source.admin_query("SOURCE"), destination.admin_query("GRANTS")
    with TemporaryDirectory() as folder:
        request = Path(folder) / "plan.json"
        config = dict(source=source.target(), destination=destination.target(), quiesced=True,
                      columns=[["id", "item_key"]] + [[c, c] for c in ["amount", "label", "raw", "happened"]],
                      batchSize=2)
        request.write_text(json.dumps(config))
        request.chmod(0o600)
        env = dict(os.environ, TRANSFER_READER_PASSWORD=source.password,
                   TRANSFER_WRITER_PASSWORD=destination.password)

        def cli(operation, *args, error=None, interrupt=False):
            command = [sys.executable, "-B", str(CLI), operation, str(request), *args]
            with subprocess.Popen(command, env=env, text=True, stdout=subprocess.PIPE,
                                  stderr=subprocess.PIPE) as proc:
                if interrupt:
                    assert json.loads(proc.stderr.readline()) == {"checkpoint": 1, "rows": 2}
                    proc.kill()
                    proc.wait(timeout=10)
                    return
                out, err = proc.communicate(timeout=45)
                for secret in [source.password, destination.password, "999999999999999999", "雪", "INSERT INTO"]:
                    assert secret not in out + err
                result = json.loads(out)
                assert result.get("error") == error and proc.returncode == int(bool(error)), result
                if error:
                    assert not result["ready"]
                return result

        destination.admin_query("CHANGE")
        cli("preview", error="incompatible-type")
        destination.admin_query("RESTORE")
        preview = cli("preview")
        assert len(preview["report"]["warnings"]) == 3 and preview["report"]["rows"] == 5
        point = preview["point"]
        args = [point, "--approve-destination", destination.container, "--accept-review", preview["approval"]]
        cli("copy", *args[:-1], "wrong", error="approval-required")
        cli("copy", point, "--approve-destination", source.container, *args[3:], error="approval-required")
        source.admin_query("DRIFT")
        assert cli("copy", *args, error="source-changed")["batch"] == 3
        source.admin_query("UNDO")
        cli("copy", *args, interrupt=True)
        assert cli("verify", point, error="batch-mismatch")["batch"] == 2
        summary = cli("copy", *args)
        assert summary["ready"] and summary["rows"] == 5 and summary["checkpoints"] == 3
        assert cli("verify", point) == cli("copy", *args) == summary
        assert baseline == (source.admin_query("SOURCE"), destination.admin_query("GRANTS"))
        cli("preview", error="stage-not-empty")
        destination.admin_query("CORRUPT")
        for operation, params in [("verify", [point]), ("copy", args)]:
            assert cli(operation, *params, error="batch-mismatch")["batch"] == 2
        destination.admin_query("RESET")
        destination.admin_query("WIDEN")
        cli("preview", error="unsupported-schema-or-access")
        destination.admin_query("NARROW")
        print(source.engine, "to", destination.engine, "passed", flush=True)
        return summary["checksum"]


def main():
    if os.environ.get("TRANSFER_ISOLATED_TESTS") != "1":
        sys.exit("Set TRANSFER_ISOLATED_TESTS=1 to run disposable tests")
    os.environ["DOCKER_HOST"] = "unix:///var/run/docker.sock"
    os.environ.pop("DOCKER_CONTEXT", None)
    fixtures = [Fixture(engine, reader) for reader in (True, False) for engine in ("postgresql", "mysql")]
    with ExitStack() as cleanup, ThreadPoolExecutor(max_workers=4) as pool:
        pg, my, dest_pg, dest_my = pool.map(lambda s: cleanup.enter_context(s.run()), fixtures)
        checksums = []
        for sources in [(pg, my), (my, pg)]:
            checksums.extend(pool.map(exercise, sources, [dest_my, dest_pg]))
        assert len(set(checksums)) == 1


if __name__ == "__main__":
    main()
