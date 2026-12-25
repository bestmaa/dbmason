"""Review, copy and verify one bounded transfer into an empty disposable stage."""
import argparse
import json
import os
import re
import secrets
import sys
import time
from pathlib import Path

from infrastructure.registry import connect
from model import Refused, batches, digest, mapping, require, verify
from vault import private, save


def read(path):
    file = private(path)
    require(file.stat().st_size <= 65536)
    return json.loads(file.read_bytes())


def credentials():
    reader, writer = (os.environ.pop("TRANSFER_" + role + "_PASSWORD") for role in ("READER", "WRITER"))
    require(reader != writer and all(16 <= len(value) <= 256 for value in [reader, writer]),
            "independent-logins-required")
    return reader, writer


def snapshot(request, passwords):
    require(set(request) == {"source", "destination", "columns", "batchSize", "quiesced"})
    require(request["quiesced"] is True)
    require(request["source"]["container"] != request["destination"]["container"])
    size = request["batchSize"]
    require(type(size) is int and 1 <= size <= 32)
    source = connect(request["source"], False, passwords[0])
    stage = connect(request["destination"], True, passwords[1])
    left, right = source.schema(), stage.schema()
    warnings = mapping(request, left, right)
    source_names, destination_names = zip(*request["columns"])
    rows = source.rows(left, source_names)
    copied = stage.rows(right, destination_names)
    report = dict(request=request, sourceSchema=left, destinationSchema=right,
                  warnings=warnings, rows=len(rows), checksum=digest(rows),
                  batches=[digest(batch) for batch in batches(rows, size)])
    return report, rows, copied, stage, destination_names


def run(args):
    request = read(args.request)
    root = private(Path(args.request).parent, directory=True)
    passwords = credentials()
    if args.operation == "preview":
        report, _, copied, _, _ = snapshot(request, passwords)
        require(not copied, "stage-not-empty")
        point = secrets.token_hex(16)
        receipt = dict(point=point, emptyStage=True, expires=int(time.time()) + 1800, report=report)
        save(root, point + ".json", json.dumps(receipt).encode())
        return {**receipt, "approval": digest(receipt), "ready": False}

    require(re.fullmatch("[a-f0-9]{32}", args.point))
    receipt = read(root / (args.point + ".json"))
    require(receipt["point"] == args.point and receipt["emptyStage"] is True
            and receipt["report"]["request"] == request and time.time() < receipt["expires"],
            "stale-review")
    if args.operation == "copy":
        require(args.approve_destination == request["destination"]["container"]
                and args.accept_review == digest(receipt), "approval-required")
    report, rows, copied, stage, names = snapshot(request, passwords)
    size = request["batchSize"]
    if report != receipt["report"]:
        old, new = receipt["report"]["batches"], report["batches"]
        for i in range(max(len(old), len(new))):
            if old[i:i + 1] != new[i:i + 1]:
                raise Refused("source-changed", i + 1)
        raise Refused("schema-changed")
    verify(rows, copied, size, prefix=args.operation == "copy")
    if args.operation == "copy":
        # The stage itself is the durable checkpoint. Recover even when the
        # client disappeared after COMMIT and before receiving its reply.
        pending = batches(rows[len(copied):], size)
        for part in pending:
            number = len(copied) // size + 1
            require(time.time() < receipt["expires"], "stale-review")
            require(stage.schema() == report["destinationSchema"], "schema-changed")
            try:
                stage.append(report["destinationSchema"], names, part)
                copied = stage.rows(report["destinationSchema"], names)
            except Exception:
                raise Refused("write-outcome-unknown", number) from None
            verify(rows[:number * size], copied, size)
            print(json.dumps(dict(checkpoint=number, rows=len(copied))), file=sys.stderr, flush=True)
        # Re-read both endpoints independently, including schema and access.
        current, fresh, copied, _, _ = snapshot(request, passwords)
        verify(rows, fresh, size)
        require(current == report, "schema-changed")
        verify(rows, copied, size)
    return dict(ready=True, rows=len(copied), checksum=digest(copied),
                checkpoints=len(report["batches"]), point=args.point)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    ops = parser.add_subparsers(dest="operation", required=True)
    for op in ["preview", "copy", "verify"]:
        command = ops.add_parser(op)
        command.add_argument("request")
        if op != "preview":
            command.add_argument("point")
        if op == "copy":
            command.add_argument("--approve-destination", required=True)
            command.add_argument("--accept-review", required=True)
    os.umask(0o077)
    try:
        result = run(parser.parse_args())
    except Refused as error:
        result = error.result
    except Exception:
        result = dict(error="unavailable-or-invalid", ready=False)
    print(json.dumps(result, sort_keys=True))
    return int("error" in result)


if __name__ == "__main__":
    sys.exit(main())
