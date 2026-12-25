"""Compare fixed catalog projections without making changes to either endpoint."""
import argparse
import hashlib
import hmac
import json
import os
import re
import subprocess
import sys
from pathlib import Path

from infrastructure import mysql, postgresql

ADAPTERS = {'postgresql': postgresql, 'mysql': mysql}
ENVIRONMENTS = ('development', 'staging', 'production')
NAMES = re.compile(r'[A-Za-z_][A-Za-z0-9_]{0,63}')
MIGRATIONS = re.compile(r'[A-Za-z0-9][A-Za-z0-9_.-]{0,127}')
REVISION = re.compile(r'[0-9a-f]{32}')
DIGEST = re.compile(r'[0-9a-f]{64}')
LIMIT = 4096
BYTES = 4 * 1024 * 1024
REPORT_BYTES = 16 * 1024 * 1024
GUIDANCE = {
    'migration-missing': 'Check the approved deployment history and review the pending migration.',
    'migration-unexpected': 'Reconcile the recorded migration with the approved release manifest.',
    'object-missing': 'Review the migration history for creation, removal or rename of the object.',
    'object-changed': 'Review the recorded object properties against the approved migrations.',
}


class Invalid(ValueError):
    pass


def require(condition):
    if not condition:
        raise Invalid


def matching(pattern, value):
    return isinstance(value, str) and pattern.fullmatch(value) is not None


def unique_list(values, pattern):
    require(isinstance(values, list) and len(values) <= LIMIT)
    require(all(matching(pattern, value) for value in values) and len(set(values)) == len(values))
    return values


def exact(value, *fields):
    return isinstance(value, dict) and value.keys() == set(fields)


def no_duplicates(pairs):
    result = dict(pairs)
    require(len(result) == len(pairs))
    return result


def read(path, limit=BYTES):
    with path.open('rb') as source:
        raw = source.read(limit + 1)
    require(len(raw) <= limit)
    return json.loads(raw, object_pairs_hook=no_duplicates)


def manifest(raw, allow_production, directory=Path('.')):
    require(exact(raw, 'baseline', 'expectedMigrations', 'intentional', 'environments'))
    targets = raw['environments']
    require(isinstance(targets, dict) and 2 <= len(targets) <= 3)
    require(set(targets) <= set(ENVIRONMENTS) and isinstance(raw['baseline'], str) and raw['baseline'] in targets)
    require(allow_production or 'production' not in targets)
    unique_list(raw['expectedMigrations'], MIGRATIONS)
    unique_list(raw['intentional'], DIGEST)
    locations, revisions, receipts = set(), set(), set()
    for target in targets.values():
        require(exact(target, 'engine', 'socket', 'port', 'database', 'schema', 'user',
                      'accountHost', 'revision', 'migrationReceipt'))
        require(isinstance(target['engine'], str) and target['engine'] in ADAPTERS)
        require(isinstance(target['socket'], str) and Path(target['socket']).is_absolute())
        require('\x00' not in target['socket'] and ',' not in target['socket'])
        require(all(matching(NAMES, target[field]) for field in ('database', 'schema', 'user')))
        require(not target['schema'].lower().startswith('pg_'))
        require(target['schema'].lower() not in ('information_schema', 'mysql', 'sys', 'performance_schema'))
        require(type(target['port']) is int and 1 <= target['port'] <= 65535)
        require(matching(REVISION, target['revision']))
        require(isinstance(target['migrationReceipt'], str) and bool(target['migrationReceipt']))
        if target['engine'] == 'mysql':
            require(target['database'] == target['schema'] and target['port'] == 3306)
            require(matching(re.compile(r'[A-Za-z0-9_.:%-]{1,255}'), target['accountHost']))
        else:
            require(target['accountHost'] is None)
        socket = Path(target['socket']).resolve()
        locations.add((target['engine'], socket, target['port'], target['database']))
        revisions.add(target['revision'])
        receipts.add((directory / target['migrationReceipt']).resolve())
    require(len(locations) == len(revisions) == len(receipts) == len(targets))
    return raw


def fingerprint(key, label, value):
    payload = json.dumps([label, value], sort_keys=True, separators=(',', ':'), allow_nan=False)
    return hmac.new(key, payload.encode(), hashlib.sha256).hexdigest()


def observation(adapter, target, result):
    """Validate identity, supported version, coverage and bounded object facts."""
    try:
        lines = result.stdout.splitlines()
        require(len(lines) <= LIMIT + 2)
        version, database, user = json.loads(lines[0])
        expected_user = target['user']
        if target['engine'] == 'mysql':
            expected_user += '@' + target['accountHost']
        if database != target['database'] or user != expected_user:
            return None, {}, 'identity-mismatch'
        version = adapter.version(version)
        if version is None:
            return None, {}, 'unsupported-version'
        if result.returncode:
            return version, {}, 'metadata-unavailable'
        coverage, visible, omitted, count = json.loads(lines[1])
        require(coverage == 'coverage' and type(visible) in (bool, int) and visible in (0, 1))
        require(type(omitted) in (bool, int) and omitted in (0, 1) and type(count) is int)
        if not visible:
            return version, {}, 'limited-metadata'
        if count > LIMIT or count != len(lines) - 2:
            return version, {}, 'incomplete-capture'
        facts = {}
        for line in lines[2:]:
            kind, table, name, position, properties = json.loads(line)
            require(kind in ('table', 'column', 'index', 'constraint') and matching(NAMES, table))
            require(name == '' if kind == 'table' else matching(NAMES, name))
            require(type(position) is int and 0 <= position <= 4096 and isinstance(properties, list))
            require((position == 0) == (kind == 'table'))
            item = facts.setdefault((kind, table, name), {})
            require(position not in item)
            item[position] = properties
        for kind, table, _ in facts:
            require(kind == 'table' or ('table', table, '') in facts)
        return version, {item: sorted(parts.items()) for item, parts in facts.items()}, (
            'unsupported-metadata' if omitted else None)
    except (ValueError, IndexError, TypeError, AttributeError):
        return None, {}, 'metadata-unavailable'


def collect(target, password):
    adapter = ADAPTERS[target['engine']]
    if not password:
        return None, {}, 'access-unavailable'
    args, env = adapter.client(target, password)
    try:
        result = subprocess.run(args, input=adapter.SQL, encoding='utf-8', timeout=6,
                                cwd='/', env={'PATH': os.environ['PATH'], 'LC_ALL': 'C', **env},
                                stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    except (OSError, subprocess.TimeoutExpired, UnicodeError):
        return None, {}, 'metadata-unavailable'
    return observation(adapter, target, result)


def migrations(target, environment, directory):
    try:
        receipt = read(directory / target['migrationReceipt'])
        require(exact(receipt, 'environment', 'revision', 'applied'))
        require(receipt['environment'] == environment and receipt['revision'] == target['revision'])
        return sorted(unique_list(receipt['applied'], MIGRATIONS))
    except (OSError, ValueError, RecursionError):
        return None


def compare(config, key, directory, observe=collect):
    baseline = config['baseline']
    expected = set(config['expectedMigrations'])
    intentional = set(config['intentional'])
    targets, facts, findings = {}, {}, []

    def finding(environment, kind, identity, detail, object_kind=None):
        reference = fingerprint(key, 'finding', [baseline, environment, kind, identity, detail])
        findings.append({'environment': environment, 'kind': kind, 'objectKind': object_kind,
                         'reference': reference, 'intentional': reference in intentional,
                         'remediation': None if reference in intentional else GUIDANCE[kind]})

    for environment in ENVIRONMENTS:
        if environment not in config['environments']:
            continue
        target = config['environments'][environment]
        password = os.environ.get('DBMASON_DRIFT_' + environment.upper() + '_PASSWORD')
        version, objects, issue = observe(target, password)
        applied = migrations(target, environment, directory)
        facts[environment] = objects
        targets[environment] = {
            'engine': target['engine'], 'version': version,
            'revision': fingerprint(key, 'environment', [environment, target, version, sorted(objects.items()),
                                                         issue, applied]),
            'metadata': issue or 'complete',
            'migrations': 'complete' if applied is not None else 'receipt-unavailable',
        }
        if applied is not None:
            for migration in sorted(expected - set(applied)):
                finding(environment, 'migration-missing', migration, target['revision'])
            for migration in sorted(set(applied) - expected):
                finding(environment, 'migration-unexpected', migration, target['revision'])

    for environment, target in targets.items():
        if environment == baseline:
            continue
        source = targets[baseline]
        if (source['engine'], source['version']) != (target['engine'], target['version']):
            target['comparison'] = 'incompatible-engine-or-version'
            continue
        if source['metadata'] != 'complete' or target['metadata'] != 'complete':
            target['comparison'] = 'incomplete-metadata'
            continue
        before, after = facts[baseline], facts[environment]
        target['comparison'] = 'compared'
        for item in sorted(before.keys() | after.keys()):
            old, new = before.get(item), after.get(item)
            if old != new:
                kind = 'object-missing' if old is None or new is None else 'object-changed'
                detail = [old, new, config['environments'][baseline]['revision'],
                          config['environments'][environment]['revision']]
                finding(environment, kind, item, detail, item[0])
                if kind == 'object-missing':
                    findings[-1]['missingFrom'] = baseline if old is None else environment

    unknown = any(target['metadata'] != 'complete' or target['migrations'] != 'complete'
                  or target.get('comparison', 'compared') != 'compared' for target in targets.values())
    status = ('unknown' if unknown else 'drift' if any(not item['intentional'] for item in findings)
              else 'intentional-differences' if findings else 'identical')
    report = {'status': status, 'baseline': baseline, 'environments': targets, 'findings': findings}
    report['review'] = fingerprint(key, 'review', [report, sorted(expected), sorted(intentional)])
    return report


class Parser(argparse.ArgumentParser):
    def error(self, message):
        raise Invalid


def main(argv):
    parser = Parser(description=__doc__)
    parser.add_argument('command', choices=('compare', 'recheck'))
    parser.add_argument('manifest', type=Path)
    parser.add_argument('previous', nargs='?', type=Path)
    parser.add_argument('--allow-production', action='store_true')
    args = parser.parse_args(argv)
    require((args.command == 'recheck') == (args.previous is not None))
    secret = os.environ.get('DBMASON_DRIFT_KEY')
    require(matching(DIGEST, secret))
    directory = args.manifest.parent.resolve()
    config = manifest(read(args.manifest), args.allow_production, directory)
    previous = read(args.previous, REPORT_BYTES) if args.previous else None
    report = compare(config, bytes.fromhex(secret), directory)
    if args.previous and (report != previous or report['status'] == 'unknown'):
        return {'status': 'invalidated', 'current': report}, 3
    return report, 2 if report['status'] == 'unknown' else 0


if __name__ == '__main__':
    try:
        output, code = main(sys.argv[1:])
    except (OSError, ValueError, RecursionError):
        output, code = {'error': 'invalid-input-or-production-opt-in-required'}, 1
    print(json.dumps(output, separators=(',', ':')))
    sys.exit(code)
