import sqlite3
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from servers import ROOT

sys.path.insert(0, str(ROOT))
from history import INTERVAL, MAX_AGE, RETENTION, sample, trends
from sample import decode


class History(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name) / 'state'
        self.now = 100
        self.row = decode('postgresql', '8|10|2|1|0|50|9007199254740993|1|0', '|')

    def run_once(self):
        report = sample(self.path, 'target', lambda: self.row.copy(), lambda: self.now)
        self.now += INTERVAL
        return report

    def test_suppression_unknown_and_recovery_across_restarts(self):
        self.assertEqual(self.run_once()['alerts'], [{'metric': 'slow', 'threshold': 1, 'state': 'firing'}])
        self.assertEqual(self.run_once()['alerts'], [])
        self.row.update(slow=None)
        self.assertEqual(self.run_once()['alerts'], [])
        self.row.update(slow=0, utilizationPercent=85)
        self.assertEqual([item['state'] for item in self.run_once()['alerts']], ['recovered', 'firing'])
        self.assertEqual(self.run_once()['alerts'], [])

    def test_resets_and_precision(self):
        self.run_once()
        self.row.update(counter=9007199254740994, bytes=43)
        self.assertEqual(self.run_once()['trends'], {'growthBytes': -7, 'counterDelta': 1, 'counterReset': False})
        for changed in [{'counter': 4}, {'reset': 10}, {'started': 2}]:
            self.row.update(changed)
            delta = self.run_once()['trends']
            self.assertIsNone(delta['counterDelta'])
            self.assertTrue(delta['counterReset'])
        self.row.update(counter=None)
        self.assertIsNone(self.run_once()['trends']['counterReset'])
        base = dict(self.row, engine='mysql', counter=1)
        self.assertFalse(trends(base, dict(base, started=3))['counterReset'])
        self.assertTrue(trends(base, dict(base, started=100))['counterReset'])

    def test_age_and_capacity(self):
        for _ in range(RETENTION + 2):
            result = self.run_once()
        self.assertEqual(len(result['history']), RETENTION)
        self.assertEqual(result['history'][0]['sampledAt'], 100 + 2 * INTERVAL)
        self.now += MAX_AGE
        self.assertEqual(len(self.run_once()['history']), 1)

    def test_single_active_rate_failure_and_target(self):
        def failed():
            with self.assertRaises(sqlite3.OperationalError):
                sample(self.path, 'target', lambda: None)
            raise RuntimeError('private_sentinel')

        self.assertEqual(sample(self.path, 'target', failed, lambda: self.now),
                         {'error': 'unavailable', 'attemptedAt': self.now})
        self.assertEqual(sample(self.path, 'new', self.fail), {'error': 'wrong-target'})
        self.assertEqual(sample(self.path, 'target', self.fail, lambda: self.now + INTERVAL - 1),
                         {'error': 'rate-limited'})
        self.now += INTERVAL
        self.assertIn('sample', self.run_once())

    def test_closed_projection(self):
        for malformed in ['1|10|2|private_sentinel|0|0|0|0|0', '1|2|3', '0|0|0|0|0|0|0|0|0',
                          '1|10|2|1|0|0|0|0|0\n0|10|2|1|0|0|0|0|0']:
            with self.assertRaises(ValueError):
                decode('postgresql', malformed, '|')
        row = decode('mysql', '2|20|NULL|NULL|NULL|NULL|4|3|0', '|')
        for field in ['active', 'slow', 'blocked', 'bytes', 'failedLogins']:
            self.assertIsNone(row[field])

    def test_unrelated_store_is_left_alone(self):
        db = sqlite3.connect(self.path)
        try:
            db.execute('CREATE TABLE unrelated (v INTEGER)')
            self.assertEqual(sample(self.path, 'target', self.fail), {'error': 'wrong-store'})
            self.assertEqual(db.execute('SELECT name FROM sqlite_master').fetchall(), [('unrelated',)])
        finally:
            db.close()


if __name__ == '__main__':
    unittest.main()
