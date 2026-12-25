"""Render a local estimated-plan comparison for fixed fixture reads."""
import json
import re
import subprocess
import sys

from fixture import ADAPTERS, Fixture, MAX_BYTES
from view import render


def number(value, *, integer=False):
    if value is None:
        return 'Unavailable'
    if integer and type(value) is not int:
        raise ValueError
    if not re.fullmatch(r'[0-9]{1,16}(?:\.[0-9]{1,8})?', str(value)):
        raise ValueError
    return f'{value:,}' if integer else str(value)


def decode(engine, raw):
    if len(raw) > MAX_BYTES:
        raise OverflowError
    return [(name, number(rows, integer=True), number(cost))
            for name, rows, cost in ADAPTERS[engine].project(json.loads(raw))]


def main(args):
    event = {'action': 'estimated-plan', 'outcome': 'refused'}
    if len(args) != 2 or args[0] not in ADAPTERS or args[1] not in ('indexed', 'unindexed', 'compare'):
        return '', event
    engine, mode = args
    event.update(engine=engine, read=mode)
    choices = ['indexed', 'unindexed'] if mode == 'compare' else [mode]
    try:
        with Fixture(engine).run() as fixture:
            plans = {key: decode(engine, fixture.inspect(key)) for key in choices}
        html = render(engine, plans)
        return html, {**event, 'outcome': 'estimated'}
    except (TimeoutError, subprocess.TimeoutExpired):
        event['outcome'] = 'timeout'
    except OverflowError:
        event['outcome'] = 'too-large'
    except PermissionError:
        event['outcome'] = 'denied'
    except Exception:
        event['outcome'] = 'unavailable'
    return '', event


if __name__ == '__main__':
    html, event = main(sys.argv[1:])
    print(json.dumps(event), file=sys.stderr)
    sys.stdout.write(html)
    sys.exit(int(not html))
