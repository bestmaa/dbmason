import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from registry import MEDIA, PRODUCTION, Registry, digest, validate
from source import scan, version


def fixture(arch):
    image = {'digest': digest(arch.encode()), 'platform': {'os': 'linux', 'architecture': arch}}
    proof = {
        'digest': digest((arch + '-proof').encode()),
        'annotations': {
            'vnd.docker.reference.type': 'attestation-manifest',
            'vnd.docker.reference.digest': image['digest'],
        },
    }
    return {'schemaVersion': 2, 'mediaType': MEDIA, 'manifests': [image, proof]}


class ReleaseTest(unittest.TestCase):
    def test_reject_swapped_images_and_unrelated_provenance(self):
        index = fixture('arm64')
        expected = index['manifests'][0]['digest']
        self.assertEqual(validate(json.dumps(index), 'arm64', expected), index['manifests'])
        with self.assertRaises(ValueError):
            validate(json.dumps(index), 'amd64', expected)
        with self.assertRaises(ValueError):
            validate(json.dumps(index), 'arm64', digest(b'wrong'))
        index['manifests'][1]['annotations']['vnd.docker.reference.digest'] = digest(b'unrelated')
        with self.assertRaises(ValueError):
            validate(json.dumps(index), 'arm64', expected)

    def test_only_dispatch_from_the_matching_tag(self):
        with patch.dict(os.environ, {}, clear=True):
            for repo in [PRODUCTION, 'other.invalid/dbmason', '127.0.0.1.example.org/dbmason']:
                with self.assertRaises(ValueError):
                    Registry(repo, '.')
            os.environ.update(GITHUB_REPOSITORY='bestmaa/dbmason', GITHUB_EVENT_NAME='workflow_dispatch')
            with self.assertRaises(ValueError):
                Registry(PRODUCTION, '.')
            os.environ['GITHUB_REF'] = 'refs/tags/v' + version()
            Registry(PRODUCTION, '.')

    def test_index_requires_both_platforms_and_preserves_proofs(self):
        with tempfile.TemporaryDirectory() as temp:
            repo = Registry('127.0.0.1:5000/dbmason', temp)
            repo.local = False
            data = {}
            sources = []
            for arch in ['amd64', 'arm64']:
                index = fixture(arch)
                raw = json.dumps(index).encode()
                data[digest(raw)] = raw
                sources.append([arch, digest(raw), index['manifests'][0]['digest']])

            def request(*args):
                if args[:2] == ('repo', 'tags'):
                    return 'latest'
                if args[:2] == ('manifest', 'push'):
                    self.assertTrue(args[-2].endswith(':' + version()))
                    raw = args[-1].read_bytes()
                    data[digest(raw)] = raw
                    return ''
                self.assertEqual(args[0], 'resolve')
                return digest((Path(temp) / 'release.json').read_bytes())

            repo.run = request
            repo.fetch = data.__getitem__
            with self.assertRaises(ValueError):
                repo.combine(sources[:1])
            merged = json.loads(data[repo.combine(sources)])['manifests']
            self.assertEqual(merged, fixture('amd64')['manifests'] + fixture('arm64')['manifests'])
            repo.run = lambda *args: version()
            with self.assertRaises(ValueError):
                repo.combine(sources)

    def test_private_and_generated_inputs(self):
        for name in ['.env', 'private.db', 'data.sqlite-wal', 'test.zip', 'backup.dump', 'trace.har']:
            with self.assertRaises(ValueError):
                scan(Path(name), b'')
        with self.assertRaises(ValueError):
            scan(Path('source.txt'), b'ghp_' + b'x' * 36)
