"""Property checks and measurements behind the lesson page.

Seeded random batches compare the profile and the report with a second
implementation and check what must always hold (a batch does not drift from
itself; reading the comparison the other way swaps added and removed); the
last group measures what the check that shipped accepts on the lesson's own
two batches. The random batches are reproducible, so every expectation here
is stable."""
import random
import unittest

from lesson_support import oracle_drift, oracle_profile, random_batch
from schema_drift import practice_answer
from schema_drift.solution import NEW, OLD, profile, schema_drift, shipped_check


class Properties(unittest.TestCase):
    def test_profile_and_report_match_a_second_implementation_on_seeded_random_batches(self):
        rng = random.Random(13)
        reported = {"added": 0, "removed": 0, "retyped": 0, "partial": 0}
        for _ in range(300):
            old, new = random_batch(rng), random_batch(rng)
            self.assertEqual(profile(old), oracle_profile(old))
            report = schema_drift(old, new)
            self.assertEqual(report, oracle_drift(old, new))
            for kind, fields in report.items():
                self.assertEqual(fields, sorted(fields))
                reported[kind] += len(fields)
        for kind, count in reported.items():
            self.assertGreater(count, 100, f"the seeded batches exercise {kind}")

    def test_a_batch_does_not_drift_from_itself_and_swapping_swaps_added_and_removed(self):
        rng = random.Random(31)
        for _ in range(300):
            old, new = random_batch(rng), random_batch(rng)
            same = schema_drift(old, old)
            self.assertEqual((same["added"], same["removed"], same["retyped"]), ([], [], []))
            forward, backward = schema_drift(old, new), schema_drift(new, old)
            self.assertEqual((forward["added"], forward["removed"]), (backward["removed"], backward["added"]))
            self.assertEqual(forward["retyped"], backward["retyped"])
            types, counts = profile(new)
            self.assertEqual(forward["partial"], sorted(field for field in types if counts[field] < len(new)))

    def test_the_practice_answer_only_ever_removes_number_mixes_from_the_report(self):
        rng = random.Random(47)
        dropped = 0
        for _ in range(300):
            old, new = random_batch(rng), random_batch(rng)
            strict, loose = schema_drift(old, new), practice_answer.schema_drift(old, new)
            self.assertEqual(loose, oracle_drift(old, new, practice_answer.type_name))
            for kind in ("added", "removed", "partial"):
                self.assertEqual(loose[kind], strict[kind], "only the retyped list can change")
            self.assertTrue(set(loose["retyped"]) <= set(strict["retyped"]))
            old_types, _ = profile(old)
            new_types, _ = profile(new)
            merge = lambda names: {"number" if name in ("int", "float") else name for name in names}
            for field in set(strict["retyped"]) - set(loose["retyped"]):
                self.assertEqual(merge(old_types[field]), merge(new_types[field]), "what dropped out differed only in int against float")
                dropped += 1
        self.assertGreater(dropped, 5, "the seeded batches do include number mixes")


class TheCheckThatShipped(unittest.TestCase):
    """The evaluation that separates the two checks, on the lesson's own batches."""

    def test_it_accepts_the_new_batch_that_the_report_flags_four_ways(self):
        self.assertTrue(shipped_check(OLD))
        self.assertTrue(shipped_check(NEW))
        report = schema_drift(OLD, NEW)
        self.assertEqual(sum(len(fields) for fields in report.values()), 6)
        self.assertEqual([kind for kind, fields in report.items() if fields], ["added", "removed", "retyped", "partial"])

    def test_the_filter_on_score_fails_on_the_new_batch_and_not_on_the_old(self):
        self.assertEqual(sum(1 for record in OLD if record["score"] >= 0.8), 2)
        with self.assertRaises(TypeError) as caught:
            sum(1 for record in NEW if record["score"] >= 0.8)
        self.assertEqual(str(caught.exception), "'>=' not supported between instances of 'str' and 'float'")
        self.assertEqual(NEW[0]["score"] >= 0.8, True, "the first new record passes, so the failure comes at the second")
        self.assertEqual([record["id"] for record in NEW if isinstance(record["score"], str)], ["b2", "b3"])

    def test_the_rename_shows_as_one_field_removed_and_one_added_with_the_same_values(self):
        report = schema_drift(OLD, NEW)
        self.assertEqual((report["removed"], report["added"]), (["source"], ["channel"]))
        self.assertEqual({record["source"] for record in OLD}, {record["channel"] for record in NEW})

    def test_a_missing_label_and_an_empty_label_are_reported_differently(self):
        self.assertEqual([record["id"] for record in NEW if "label" not in record], ["b4"])
        self.assertEqual([record["id"] for record in NEW if "label" in record and record["label"] is None], ["b3"])
        report = schema_drift(OLD, NEW)
        self.assertIn("label", report["partial"], "one record has no label at all")
        self.assertIn("label", report["retyped"], "and one has a label of None")
        without_missing = [record for record in NEW if "label" in record]
        self.assertEqual(schema_drift(OLD, without_missing)["partial"], [])
        without_none = [record for record in NEW if record.get("label") is not None or "label" not in record]
        self.assertNotIn("label", schema_drift(OLD, without_none)["retyped"])

    def test_the_practice_answer_drops_the_one_harmless_finding(self):
        strict, loose = schema_drift(OLD, NEW), practice_answer.schema_drift(OLD, NEW)
        self.assertEqual(set(strict["retyped"]) - set(loose["retyped"]), {"ms"})
        self.assertEqual([type(record["ms"]).__name__ for record in NEW], ["float", "int", "int", "int"])
        self.assertIn("score", loose["retyped"], "a number that became text is still reported")


if __name__ == "__main__":
    unittest.main()
