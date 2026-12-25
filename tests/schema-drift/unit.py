import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2] / 'scripts' / 'schema-drift'
sys.path.insert(0, str(ROOT))
from compare import Invalid, compare, main, manifest, observation, postgresql


class Review(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.directory = Path(temporary.name)
        self.config = {'baseline': 'development', 'expectedMigrations': ['private_001', 'private_002'],
                       'intentional': [], 'environments': {}}
        for index, name in enumerate(('development', 'staging', 'production'), start=1):
            self.config['environments'][name] = {
                'engine': 'postgresql', 'database': 'private_db', 'schema': 'private_schema',
                'user': 'private_user', 'accountHost': None, 'socket': f'/private/{name}',
                'port': 5432, 'revision': str(index) * 32, 'migrationReceipt': f'{name}.json',
            }
            self.receipt(name)
        self.index = ('index', 'private_table', 'private_idx')
        self.table = ('table', 'private_table', '')
        self.objects = {self.table: [(0, [])], self.index: [(1, ['alpha']), (2, ['beta'])]}
        self.captures = {name: ('170009', copy.deepcopy(self.objects), None)
                         for name in self.config['environments']}

    def receipt(self, name, applied=None):
        target = self.config['environments'][name]
        (self.directory / target['migrationReceipt']).write_text(json.dumps({
            'environment': name, 'revision': target['revision'],
            'applied': self.config['expectedMigrations'] if applied is None else applied,
        }), encoding='utf-8')

    def observe(self, target, password):
        return self.captures[Path(target['socket']).name]

    def report(self):
        return compare(manifest(self.config, True), bytes(32), self.directory, self.observe)

    def test_matches_across_all_environments(self):
        self.assertEqual(self.report()['status'], 'identical')
        self.assertEqual(len({item['revision'] for item in self.report()['environments'].values()}), 3)
        self.assertEqual(self.report(), self.report())

    def test_missing_migration_renamed_table_and_ordered_index(self):
        self.receipt('staging', ['private_001'])
        staging = self.captures['staging'][1]
        staging[('table', 'private_renamed', '')] = staging.pop(self.table)
        staging[('index', 'private_renamed', 'private_idx')] = staging.pop(self.index)
        self.captures['production'][1][self.index] = [(1, ['beta']), (2, ['alpha'])]
        report = self.report()
        self.assertEqual(report['status'], 'drift')
        self.assertEqual({entry['kind'] for entry in report['findings']},
                         {'migration-missing', 'object-missing', 'object-changed'})
        self.assertEqual({entry['missingFrom'] for entry in report['findings'] if entry['kind'] == 'object-missing'},
                         {'development', 'staging'})
        self.assertNotIn('private', json.dumps(report))
        self.config['intentional'] = [item['reference'] for item in report['findings']]
        self.assertEqual(self.report()['status'], 'intentional-differences')
        self.captures['production'][1][self.index] = [(1, ['new'])]
        self.assertEqual(self.report()['status'], 'drift')

    def test_partial_unsupported_and_incompatible_are_unknown(self):
        for version, reason in [('170009', 'limited-metadata'), ('170009', 'incomplete-capture'),
                                ('170009', 'unsupported-metadata'), (None, 'unsupported-version'),
                                ('170008', None)]:
            with self.subTest(reason=reason, version=version):
                self.captures['production'] = (version, self.objects, reason)
                result = self.report()
                self.assertEqual(result['status'], 'unknown')
                self.assertEqual(result['findings'], [])
        self.captures['production'] = ('170009', self.objects, None)
        (self.directory / 'production.json').unlink()
        self.assertEqual(self.report()['status'], 'unknown')

    def test_independent_access_and_explicit_production(self):
        with self.assertRaises(Invalid):
            manifest(self.config, False)
        target = self.config['environments']['staging']
        for field in ('socket', 'revision', 'migrationReceipt'):
            original = target[field]
            target[field] = self.config['environments']['development'][field]
            with self.assertRaises(Invalid):
                manifest(self.config, True)
            target[field] = original

    def test_previous_report_invalidates_on_receipt_or_metadata_revision(self):
        config, previous = self.directory / 'manifest.json', self.directory / 'report.json'
        config.write_text(json.dumps(self.config), encoding='utf-8')
        baseline_report = self.report()
        previous.write_text(json.dumps(baseline_report), encoding='utf-8')
        args = ['recheck', str(config), str(previous), '--allow-production']
        with patch.dict('os.environ', {'DBMASON_DRIFT_KEY': '0' * 64}), patch(
                'compare.compare', side_effect=lambda config, key, directory:
                compare(config, key, directory, self.observe)):
            self.assertEqual(main(args), (baseline_report, 0))
            self.captures['staging'][1][self.index][0] = (1, ['different'])
            current, code = main(args)
            self.assertEqual((current['status'], code), ('invalidated', 3))
            self.captures['staging'][1][self.index][0] = (1, ['alpha'])
            self.receipt('staging', ['private_001'])
            self.assertEqual(main(args)[1], 3)
            self.receipt('staging')
            self.assertEqual(main(args)[1], 0)
            baseline_report['status'] = 'drift'
            previous.write_text(json.dumps(baseline_report), encoding='utf-8')
            self.assertEqual(main(args)[1], 3)

    def test_decode_closed_and_distinguish_unknown_versions(self):
        target = self.config['environments']['development']
        header = ['170009', target['database'], target['user']]
        rows = [['coverage', True, False, 1], ['table', 'private_table', '', 0, []]]

        def decode(lines, status=0):
            result = subprocess.CompletedProcess([], status, '\n'.join(map(json.dumps, lines)))
            return observation(postgresql, target, result)

        self.assertIsNone(decode([header, *rows])[2])
        self.assertEqual(decode([header, rows[0]])[2], 'incomplete-capture')
        self.assertEqual(decode([header, ['coverage', True, False, 4097]])[2], 'incomplete-capture')
        self.assertEqual(decode([['180001', *header[1:]]], 1)[2], 'unsupported-version')
        self.assertEqual(decode([['170009', 'incorrect', header[2]], *rows])[2], 'identity-mismatch')
        self.assertEqual(decode([header, *rows], 1)[2], 'metadata-unavailable')


if __name__ == '__main__':
    unittest.main()
