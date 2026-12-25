"""Rehearse a reviewed clone of two related synthetic tables, entirely in memory."""
from contextlib import closing
import hashlib
import json
import os
from pathlib import Path
import secrets
import sqlite3
import stat
import sys
import tempfile

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey

ROLES = ('source', 'destination', 'privacy')
POLICY = {
    'customers': {'id': 'customer-key', 'email': 'unique-alias', 'secret': 'exclude'},
    'orders': {'id': 'order-key', 'customer_id': 'customer-key', 'note': 'exclude'},
}
BUDGET = 64


def require(ok):
    if not ok:
        raise ValueError('Denied')


def fixture(extra=False):
    db = sqlite3.connect(':memory:')
    db.executescript("""
        PRAGMA temp_store=MEMORY;
        CREATE TABLE customers(id INTEGER PRIMARY KEY, email TEXT UNIQUE, secret TEXT);
        CREATE TABLE orders(id INTEGER PRIMARY KEY, customer_id INTEGER REFERENCES customers, note TEXT);
        INSERT INTO customers VALUES (11,'private-sentinel@example.invalid','private-sentinel'),
                                     (24,NULL,'private-sentinel'),(36,'other@example.invalid',NULL);
        INSERT INTO orders VALUES (1,11,'private-sentinel'),(2,11,NULL),(3,24,NULL),(4,NULL,NULL);
    """)
    if extra:
        db.execute('ALTER TABLE orders ADD COLUMN extra_secret TEXT')
    db.execute('PRAGMA query_only=ON')
    return db


def preview(db, destination):
    require(destination in ('development', 'staging'))
    require(db.execute('PRAGMA query_only').fetchone() == (1,))
    counts = {}
    for table, fields in POLICY.items():
        columns = db.execute('SELECT name FROM pragma_table_xinfo(?) ORDER BY cid', (table,))
        require([name for name, in columns] == list(fields))
        counts[table] = db.execute(f'SELECT count(*) FROM {table}').fetchone()[0]
    require(0 < sum(counts.values()) <= BUDGET)
    return dict(version=1, source='synthetic-v1', destination=destination, fields=POLICY,
                rowBudget=BUDGET, rows=counts, output='masked.sqlite')


def approval(plan, role):
    return json.dumps(dict(plan=plan, role=role), sort_keys=True, separators=(',', ':')).encode()


def authorize(plan, directory):
    trust = Path(os.environ['DBMASON_CLONE_TRUST'])
    info = trust.lstat()
    require(trust.is_absolute() and trust.resolve(strict=True) == trust)
    require(stat.S_ISDIR(info.st_mode) and info.st_uid in (0, os.getuid()) and not info.st_mode & 0o022)
    require(not trust.is_relative_to(directory.resolve()) and not directory.resolve().is_relative_to(trust))
    keys = set()
    for role in ROLES:
        path = trust / (role + '.pub')
        info = path.lstat()
        require(stat.S_ISREG(info.st_mode) and info.st_uid in (0, os.getuid())
                and not info.st_mode & 0o022 and info.st_size == 32)
        key = path.read_bytes()
        receipt = directory / (role + '.sig')
        info = receipt.lstat()
        require(stat.S_ISREG(info.st_mode) and info.st_size == 64)
        signature = receipt.read_bytes()
        require(key not in keys)
        Ed25519PublicKey.from_public_bytes(key).verify(signature, approval(plan, role))
        keys.add(key)


def transform(source, plan, checkpoint):
    aliases = {}

    def mask(kind, value):
        if value is None:
            return None
        identity = (kind, value)
        if identity not in aliases:
            aliases[identity] = secrets.token_hex(16)
        return aliases[identity]

    with closing(sqlite3.connect(':memory:')) as dest:
        dest.executescript("""
            PRAGMA temp_store=MEMORY;
            PRAGMA foreign_keys=ON;
            CREATE TABLE customers(id TEXT PRIMARY KEY NOT NULL, email TEXT UNIQUE);
            CREATE TABLE orders(id TEXT PRIMARY KEY NOT NULL, customer_id TEXT REFERENCES customers);
        """)
        for key, present in source.execute('SELECT id,email IS NOT NULL FROM customers ORDER BY id'):
            email = mask('email', key) + '@example.invalid' if present else None
            dest.execute('INSERT INTO customers VALUES (?,?)', (mask('customer', key), email))
        checkpoint()
        for key, parent in source.execute('SELECT id,customer_id FROM orders ORDER BY id'):
            dest.execute('INSERT INTO orders VALUES (?,?)', (mask('order', key), mask('customer', parent)))
        dest.commit()
        require(dest.execute('PRAGMA foreign_key_check').fetchone() is None)
        require(dest.execute('PRAGMA integrity_check').fetchall() == [('ok',)])
        for table, count in plan['rows'].items():
            require(dest.execute(f'SELECT count(*) FROM {table}').fetchone() == (count,))
        return dest.serialize()


def publish(source, destination, directory, checkpoint=lambda: None):
    info = directory.lstat()
    require(stat.S_ISDIR(info.st_mode) and info.st_uid == os.getuid() and not info.st_mode & 0o077)
    plan = preview(source, destination)
    authorize(plan, directory)
    data = transform(source, plan, checkpoint)
    with tempfile.NamedTemporaryFile(dir=directory, prefix='.quarantine-') as stage:
        stage.write(data)
        stage.flush()
        os.fsync(stage.fileno())
        checkpoint()
        os.link(stage.name, directory / plan['output'])
    return dict(status='verified', rows=plan['rows'], sha256=hashlib.sha256(data).hexdigest())


def run(args):
    action, destination, *rest = args
    with closing(fixture()) as db:
        plan = preview(db, destination)
        if action == 'preview' and not rest:
            return plan
        if action == 'review' and rest in [[r] for r in ROLES]:
            return json.loads(approval(plan, rest[0]))
        require(action == 'clone' and len(rest) == 1)
        return publish(db, destination, Path(rest[0]))


if __name__ == '__main__':
    try:
        print(json.dumps(run(sys.argv[1:]), sort_keys=True, separators=(',', ':')), end='')
    except (KeyboardInterrupt, Exception):
        print('{"status":"withheld"}')
        sys.exit(1)
