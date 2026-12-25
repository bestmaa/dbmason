"""A deliberately small, lossless staging format shared by the two adapters."""
import hashlib
import json
import re
from datetime import datetime

MAX_ROWS = 256
MAX_CELL = 4096


class Refused(Exception):
    def __init__(self, reason, batch=None):
        self.result = {"error": reason, "ready": False}
        if batch is not None:
            self.result["batch"] = batch


def require(condition, reason="invalid-request"):
    if not condition:
        raise Refused(reason)


def name(value):
    require(isinstance(value, str) and re.fullmatch("[a-z][a-z0-9_]{0,47}", value))
    return value


def digest(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def mapping(request, source, destination):
    pairs = request["columns"]
    require(isinstance(pairs, list) and 1 <= len(pairs) <= 8)
    require(all(isinstance(pair, list) and len(pair) == 2 for pair in pairs))
    for side, schema in enumerate([source, destination]):
        names = [name(pair[side]) for pair in pairs]
        require(len(names) == len(set(names)) and set(names) == set(schema), "incomplete-map")
    warnings = []
    for index, (left, right) in enumerate(pairs):
        a, b = source[left], destination[right]
        require(a["type"] == b["type"] and a["nullable"] == b["nullable"], "incompatible-type")
        require(a["key"] == b["key"] == (index == 0) and not b["generated"], "invalid-key")
        if index == 0:
            require(a["type"] == "bigint" and not a["nullable"], "invalid-key")
            if a["generated"]:
                warnings.append("Generated key values only. Staging has no generator.")
        else:
            require(not a["generated"], "generated-expression")
        if a["collation"] and (a["collation"] != b["collation"] or
                               request["source"]["engine"] != request["destination"]["engine"]):
            warnings.append(f"{left} to {right} preserves text. Ordering and equality can change.")
        if a["type"] == "instant":
            warnings.append(f"{left} transfers UTC instants. Original offsets are unavailable.")
    return warnings


def normalize(value, field):
    if value == "-":
        require(field["nullable"], "unexpected-null")
        return None
    require(len(value) <= MAX_CELL * 2 and re.fullmatch("(?:[0-9a-fA-F]{2})*", value),
            "invalid-or-oversized-cell")
    raw = bytes.fromhex(value)
    kind = field["type"]
    if kind == "binary":
        return raw.hex()
    text = raw.decode("utf-8")
    if kind == "bigint":
        require(re.fullmatch("-?[0-9]+", text), "invalid-key")
    elif kind.startswith("decimal"):
        precision, scale = map(int, re.findall("[0-9]+", kind))
        integer, _, fraction = text.lstrip("-").partition(".")
        require(re.fullmatch(r"-?[0-9]+(?:\.[0-9]+)?", text) and
                len(integer.lstrip("0")) <= precision - scale and len(fraction) == scale,
                "inexact-decimal")
    elif kind == "instant":
        try:
            instant = datetime.strptime(text, "%Y-%m-%d %H:%M:%S.%f")
        except ValueError:
            raise Refused("timestamp-out-of-range") from None
        require(datetime(1970, 1, 1, 0, 0, 1) <= instant <= datetime(2038, 1, 19, 3, 14, 7),
                "timestamp-out-of-range")
    else:
        require(kind.startswith("varchar") and "\x00" not in text, "incompatible-text")
    return raw.hex()


def batches(rows, size):
    return [rows[start:start + size] for start in range(0, len(rows), size)]


def verify(expected, actual, size, *, prefix=False):
    for number, part in enumerate(batches(actual, size), start=1):
        offset = (number - 1) * size
        if digest(part) != digest(expected[offset:offset + size]):
            raise Refused("batch-mismatch", number)
    if len(actual) != len(expected) and not prefix:
        raise Refused("batch-mismatch", len(actual) // size + 1)
