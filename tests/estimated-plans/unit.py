import json
import os
import subprocess
import sys
import time
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2] / 'scripts' / 'estimated-plans'
sys.path.insert(0, str(ROOT))
import review
from fixture import MAX_BYTES, receive


class Plans(unittest.TestCase):
    def test_invalid_before_provisioning(self):
        with patch.object(review, 'Fixture') as factory:
            for args in [[], ['mysql', 'indexed', 'analyze'], ['foreign', 'indexed'],
                         ['mysql', 'UPDATE items SET id=0'], ['postgresql', 'SELECT * FROM denied'],
                         ['mysql', 'EXPLAIN ANALYZE SELECT 1'], ['postgresql', 'indexed; SELECT 2']]:
                self.assertEqual(review.main(args), ('', {'action': 'estimated-plan', 'outcome': 'refused'}))
            factory.assert_not_called()
        proc = subprocess.run([sys.executable, '-B', ROOT / 'review.py', 'postgresql', 'hidden_literal'],
                              capture_output=True)
        self.assertEqual(proc.returncode, 1)
        self.assertFalse(proc.stdout)
        self.assertEqual(json.loads(proc.stderr), {'action': 'estimated-plan', 'outcome': 'refused'})

    def test_redacted_results(self):
        cases = {
            'mysql': {'query_block': {'table': {'access_type': 'ALL', 'key': 'hidden_index',
                                                 'attached_condition': 'private_literal'}}},
            'postgresql': [{'Plan': {'Node Type': 'Seq Scan', 'Relation Name': 'hidden_table',
                                      'Filter': 'private_literal', 'Output': ['hidden_column']}}],
        }
        for engine, data in cases.items():
            with patch.object(review, 'Fixture') as factory:
                reader = factory.return_value.run.return_value.__enter__.return_value
                reader.inspect.return_value = json.dumps(data).encode()
                html, audit = review.main([engine, 'indexed'])
                self.assertIn('Unavailable', html)
                self.assertEqual(audit['outcome'], 'estimated')
                self.assertNotRegex(html + json.dumps(audit), 'private_|hidden_')

    def test_closed_failures(self):
        for value, status in [(TimeoutError('private_literal'), 'timeout'),
                              (PermissionError('hidden_table'), 'denied'),
                              (b'x' * (MAX_BYTES + 1), 'too-large'),
                              (b'private_literal', 'unavailable'),
                              (b'[{"Plan":{"Node Type":"hidden_index"}}]', 'unavailable'),
                              (b'[{"Plan":{"Node Type":"Limit","Actual Rows":1}}]', 'unavailable'),
                              (b'[{"Plan":{"Node Type":"Limit","Total Cost":"<script>"}}]', 'unavailable')]:
            with patch.object(review, 'Fixture') as factory:
                reader = factory.return_value.run.return_value.__enter__.return_value
                reader.inspect.side_effect = [value]
                html, audit = review.main(['postgresql', 'compare'])
                self.assertFalse(html)
                self.assertEqual(audit, {'action': 'estimated-plan', 'outcome': status,
                                         'engine': 'postgresql', 'read': 'compare'})

    def test_pipe_cutoffs(self):
        r, w = os.pipe()
        with os.fdopen(r, 'rb') as source, os.fdopen(w, 'wb', buffering=0) as sink:
            with self.assertRaises(TimeoutError):
                receive(source, time.monotonic() + .02)
            sink.write(b'wrong login\n')
            with self.assertRaises(PermissionError):
                receive(source, time.monotonic() + 1, b'ready\n')
            with patch('fixture.MAX_BYTES', 8), self.assertRaises(OverflowError):
                sink.write(b'x' * 9)
                receive(source, time.monotonic() + 1)


if __name__ == '__main__':
    unittest.main()
