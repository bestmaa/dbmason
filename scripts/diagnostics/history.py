"""Bounded, local sampling state. No database clients or private metadata in the history."""
import json
import sqlite3
import time
from contextlib import closing

INTERVAL = 10
RETENTION = 60
MAX_AGE = 3600
THRESHOLDS = {'slow': 1, 'blocked': 1, 'utilizationPercent': 85}
APPLICATION_ID = 0x44424D44


def transitions(values, firing):
    alerts = []
    for metric, limit in THRESHOLDS.items():
        value = values[metric]
        if value is None:
            continue
        breached = value >= limit
        if breached != (metric in firing):
            alerts.append({'metric': metric, 'threshold': limit,
                           'state': 'firing' if breached else 'recovered'})
            if breached:
                firing.add(metric)
            else:
                firing.discard(metric)
    return alerts


def trends(previous, point):
    result = {'counterDelta': None, 'growthBytes': None, 'counterReset': None}
    if previous is None:
        return result
    if point['bytes'] is not None and previous['bytes'] is not None:
        result['growthBytes'] = point['bytes'] - previous['bytes']
    if None not in (point['counter'], previous['counter']):
        reset = (point['counter'] < previous['counter'] or point['reset'] != previous['reset']
                 or abs(point['started'] - previous['started']) > (2 if point['engine'] == 'mysql' else 0))
        result['counterReset'] = reset
        if not reset:
            result['counterDelta'] = point['counter'] - previous['counter']
    return result


def sample(file, binding, probe, clock=time.time):
    with closing(sqlite3.connect(file, timeout=0)) as db:
        db.execute('BEGIN IMMEDIATE')
        if db.execute('PRAGMA application_id').fetchone()[0] != APPLICATION_ID:
            if db.execute('SELECT 1 FROM sqlite_master LIMIT 1').fetchone():
                return {'error': 'wrong-store'}
            db.execute(f'PRAGMA application_id={APPLICATION_ID}')
        db.execute('CREATE TABLE IF NOT EXISTS monitor (binding TEXT, attempted INTEGER, firing TEXT)')
        db.execute('CREATE TABLE IF NOT EXISTS points (at INTEGER PRIMARY KEY, sample TEXT)')
        now = int(clock())
        state = db.execute('SELECT * FROM monitor').fetchone()
        if state and state[0] != binding:
            return {'error': 'wrong-target'}
        if state and now - state[1] < INTERVAL:
            return {'error': 'rate-limited'}
        firing = set(json.loads(state[2])) if state else set()
        db.execute('DELETE FROM monitor')
        db.execute('INSERT INTO monitor VALUES (?,?,?)', (binding, now, json.dumps(sorted(firing))))
        db.execute('DELETE FROM points WHERE at <= ?', (now - MAX_AGE,))
        try:
            point = probe()
        except Exception:
            db.commit()
            return {'error': 'unavailable', 'attemptedAt': now}
        point['sampledAt'] = now
        previous = db.execute('SELECT sample FROM points ORDER BY at DESC LIMIT 1').fetchone()
        delta = trends(json.loads(previous[0]) if previous else None, point)
        alerts = transitions(point, firing)
        db.execute('UPDATE monitor SET firing=?', (json.dumps(sorted(firing)),))
        db.execute('INSERT INTO points VALUES (?,?)', (now, json.dumps(point)))
        db.execute('DELETE FROM points WHERE at NOT IN (SELECT at FROM points ORDER BY at DESC LIMIT ?)',
                   (RETENTION,))
        history = [json.loads(row[0]) for row in db.execute('SELECT sample FROM points ORDER BY at')]
        db.commit()
        return {'sample': point, 'alerts': alerts, 'trends': delta, 'history': history,
                'tracking': {'activity': point['active'] is not None,
                             'locks': point['blocked'] is not None,
                             'counter': point['counter'] is not None,
                             'failedLogins': 'unavailable'},
                'limits': {'minIntervalSeconds': INTERVAL, 'maxPoints': RETENTION,
                           'maxAgeSeconds': MAX_AGE, 'longActivitySeconds': 5},
                'thresholds': THRESHOLDS}
