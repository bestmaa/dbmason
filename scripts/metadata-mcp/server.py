"""Single-client, bounded stdio evaluation. No listener or background work."""
import json
import os
from pathlib import Path
import sys
import time

from access import TOKEN, authorize
from protocol import METHODS, Session, error, identifier

LIMIT = 8192


def unique(pairs):
    result = dict(pairs)
    if len(pairs) != len(result):
        raise ValueError
    return result


def reject(_):
    raise ValueError


def audit(project, operation, outcome):
    event = dict(at=int(time.time()), project=project,
                 reader=f'{project}-catalog' if project else None,
                 action=operation if operation in METHODS else 'other', outcome=outcome)
    print(json.dumps(event, separators=(',', ':')), file=sys.stderr, flush=True)


def serve(directory, token):
    session = Session()
    try:
        project = authorize(directory, token)
    except Exception:
        audit(None, 'session', 'denied')
        return 1
    for _ in range(256):
        raw = sys.stdin.buffer.readline(LIMIT + 1)
        if not raw:
            return 0
        if len(raw) > LIMIT or not raw.endswith(b'\n'):
            audit(project, 'frame', 'denied')
            return 1
        method = None
        try:
            message = json.loads(raw.decode('utf-8'), object_pairs_hook=unique, parse_constant=reject)
            if isinstance(message, dict):
                method = message.get('method')
        except (ValueError, RecursionError):
            audit(project, method, 'denied')
            print(json.dumps(error(None, -32700)), flush=True)
            continue
        try:
            if authorize(directory, token) != project:
                raise ValueError
        except Exception:
            audit(project, method, 'denied')
            if isinstance(message, dict) and 'id' in message:
                print(json.dumps(error(identifier(message['id']), -32001)), flush=True)
            return 1
        response = session.dispatch(message, project)
        if response is None:
            audit(project, method, 'notification')
            continue
        audit(project, method, 'allowed' if 'result' in response else 'denied')
        print(json.dumps(response, separators=(',', ':')), flush=True)
    return 0


if __name__ == '__main__':
    token = os.environ.pop(TOKEN, '')
    if len(sys.argv) != 3 or sys.argv[1] != '--evaluate':
        sys.exit(0 if len(sys.argv) == 1 else 1)
    try:
        sys.exit(serve(Path(sys.argv[2]), token))
    except (OSError, ValueError):
        sys.exit(1)
