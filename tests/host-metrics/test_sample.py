import json
import os
from pathlib import Path
import socket
import sys
import tempfile
import threading
import time
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'scripts/host-metrics'))
import sample

TOKEN = 'private_read_token_for_test_only'
MAP = dict(scope='host', source='north', resource='private_node', server='private_db')


class Provider(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve()
        self.mapping = self.root / 'mapping.json'
        self.mapping.write_text(json.dumps(MAP))
        self.args = [str(self.root), MAP['server']]
        self.listener = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self.addCleanup(self.listener.close)
        self.listener.bind(str(self.root / 'metrics.sock'))
        self.listener.listen()
        self.listener.settimeout(1)

    def read(self, token=TOKEN, **changes):
        seen = []

        def serve():
            with self.listener.accept()[0] as client:
                with client.makefile('rb') as stream:
                    seen.append(json.loads(stream.readline()))
                values = dict(MAP, collectedAt=int(time.time()), cpuPercent=31.5, memoryBytes=8192)
                values.update(changes)
                if seen[0]['bearer'] != TOKEN:
                    values = {'error': 'denied'}
                client.sendall(json.dumps(values).encode() + b'\n')

        worker = threading.Thread(target=serve)
        worker.start()
        with patch.dict(os.environ, {sample.SECRET: token}):
            result = sample.sample(self.args)
            self.assertNotIn(sample.SECRET, os.environ)
        worker.join()
        self.assertEqual(seen, [dict(json.loads(self.mapping.read_text()),
                                     action='metrics.read.v1', bearer=token)])
        for private in (token, MAP['resource'], MAP['server'], str(self.root)):
            self.assertNotIn(private, json.dumps(result))
        return result

    def test_measurements(self):
        report = self.read()
        self.assertEqual((report['scope'], report['source'], report['cpuPercent'],
                          report['memoryBytes']), ('host', 'north', 31.5, 8192))
        self.assertIn(report['ageSeconds'], (0, 1))
        self.mapping.write_text(json.dumps(dict(MAP, scope='container')))
        self.assertEqual(self.read()['status'], 'unavailable')
        report = self.read(scope='container', cpuPercent=0, memoryBytes=0)
        self.assertEqual((report['scope'], report['cpuPercent'], report['memoryBytes']),
                         ('container', 0, 0))

    def test_disabled_missing_token_and_unmapped_do_not_connect(self):
        with patch.object(socket, 'socket', side_effect=AssertionError), \
                patch.dict(os.environ, {sample.SECRET: TOKEN}):
            self.assertEqual(sample.sample([])['status'], 'disabled')
            self.assertNotIn(sample.SECRET, os.environ)
            self.assertEqual(sample.sample(self.args)['status'], 'unavailable')
            os.environ[sample.SECRET] = TOKEN
            self.assertEqual(sample.sample([str(self.root), 'other'])['status'], 'unavailable')
            self.mapping.write_text(json.dumps(dict(MAP, url='http://invalid.test')))
            os.environ[sample.SECRET] = TOKEN
            self.assertEqual(sample.sample(self.args)['status'], 'unavailable')

    def test_untrusted_sample(self):
        for fields in [dict(resource='other'), dict(source='other'), dict(server='other'),
                       dict(token='X' * 24), dict(collectedAt=int(time.time()) - 61),
                       dict(collectedAt=int(time.time()) + 100), dict(cpuPercent=True),
                       dict(cpuPercent=float('nan')), dict(cpuPercent=101), dict(memoryBytes=-1),
                       dict(detail=TOKEN), dict(detail='A' * 5000)]:
            with self.subTest(fields=list(fields)):
                self.assertEqual(self.read(**fields),
                                 dict(status='unavailable', cpuPercent=None, memoryBytes=None))

    def test_timeout_and_connection_failure(self):
        with patch.object(sample, 'DEADLINE', 0.05), patch.dict(os.environ, {sample.SECRET: TOKEN}):
            self.assertEqual(sample.sample(self.args)['status'], 'unavailable')
            self.listener.close()
            os.environ[sample.SECRET] = TOKEN
            self.assertEqual(sample.sample(self.args)['status'], 'unavailable')


if __name__ == '__main__':
    unittest.main()
