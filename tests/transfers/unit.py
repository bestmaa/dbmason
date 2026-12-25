"""Pure conversion and checkpoint checks. No Docker access."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts" / "transfers"))
from model import Refused, mapping, normalize, verify


class TransferTests(unittest.TestCase):
    def cell(self, kind, value):
        return normalize(value.encode().hex(), dict(type=kind, nullable=True))

    def test_values(self):
        self.assertEqual(self.cell("varchar(2)", "🙂"), "f09f9982")
        self.assertEqual(self.cell("binary", ""), "")
        self.assertEqual(normalize("00FFFF", dict(type="binary")), "00ffff")
        self.assertIsNone(normalize("-", dict(nullable=True)))
        self.assertEqual(self.cell("decimal(24,6)", "-999999999999999999.000001"),
                         b"-999999999999999999.000001".hex())

    def test_reject_loss(self):
        for kind, value in [
            ("instant", "2040-06-02 01:02:03.123456"),
            ("decimal(3,2)", "0.001"), ("decimal(3,2)", "10.00"),
            ("decimal(6,2)", "NaN"), ("varchar(20)", "a\0b"),
            ("binary", "x" * 4097)
        ]:
            with self.subTest(kind=kind), self.assertRaises(Refused):
                self.cell(kind, value)
        with self.assertRaises(Refused):
            normalize("-", dict(nullable=False))

    def test_reject_partial_or_invalid_mapping(self):
        key = dict(type="bigint", nullable=False, generated=False, key=True, collation=None)
        schema = dict(id=key, f=dict(key, key=False))
        for pairs in [[["id", "id"]], [["id", "id"], ["f", "id"]],
                      [["f", "f"], ["id", "id"]], [["id", "id"], ["f", "f;"]]]:
            with self.assertRaises(Refused):
                mapping(dict(columns=pairs), schema, schema)

    def test_only_whole_committed_batches_resume(self):
        expected = list(range(5))
        for size in [0, 2, 4, 5]:
            verify(expected, expected[:size], 2, prefix=True)
        for actual, batch in [([0], 1), ([0, 1, 3, 2], 2), (expected + [6], 3)]:
            with self.assertRaises(Refused) as failure:
                verify(expected, actual, 2, prefix=True)
            self.assertEqual(failure.exception.result["batch"], batch)
        with self.assertRaises(Refused):
            verify(expected, expected[:4], 2)


if __name__ == "__main__":
    unittest.main()
