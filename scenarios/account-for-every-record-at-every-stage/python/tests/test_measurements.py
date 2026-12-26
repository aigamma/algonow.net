"""Seeded property checks, and the measurement of what shipped.

The properties compare the lesson's ledger with the fate of every record
found another way (lesson_support.py) on 50,000 seeded tickets. The
measurement runs the pipeline on one export twice, once with the labels of
the billing product and once without them, and pins what the lesson page
reports."""
import unittest

import record_ledger.solution as solution
from lesson_support import RUN, edits, export, fates, fates_of, newest_another_way
from record_ledger import practice_answer, starter


def run_with(records, labels):
    """Run the lesson's stages with another export of labels in place of its own."""
    lesson_labels = solution.LABELS
    solution.LABELS = labels
    try:
        return solution.run(records, solution.STAGES)
    finally:
        solution.LABELS = lesson_labels


class Measurement(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.records, cls.complete = export(billing_labels=True)
        same, cls.labels = export()
        assert same == cls.records
        cls.before = run_with(cls.records, cls.complete)
        cls.after = run_with(cls.records, cls.labels)

    def rows(self, ledger):
        return [[row["stage"], row["in"], row["kept"], len(row["dropped"])] for row in ledger]

    def test_the_export_is_50000_tickets_of_four_products(self):
        self.assertEqual(RUN, {"seed": 7601, "tickets": 50000, "no_text": 0.02, "too_short": 0.03, "duplicate": 0.04, "no_label": 0.015, "edited": 0.03})
        self.assertEqual([len(self.records), [solution.count(self.records, product) for product in ("app", "web", "billing", "api")], len(self.complete), len(self.labels)],
                         [50_000, [22_512, 17_361, 6_153, 3_974], 49_253, 43_177])
        self.assertEqual(export()[0][:3], self.records[:3], "the same seed gives the same export")

    def test_every_record_has_the_fate_that_it_has_when_it_is_followed_on_its_own(self):
        for (written, ledger), labels in ((self.before, self.complete), (self.after, self.labels)):
            # assertTrue and not assertEqual: a difference between two dictionaries of 50,000 entries takes minutes to print.
            self.assertTrue(fates_of(written, ledger) == fates(self.records, labels, solution.SHORTEST), "the fate of some record differs from the one found in one pass")
            self.assertEqual(solution.check(ledger), [])
            self.assertEqual(len(written) + sum(len(row["dropped"]) for row in ledger), len(self.records), "every ticket is written or dropped with a reason")

    def test_with_every_label_nine_in_ten_tickets_of_each_product_are_written(self):
        written, ledger = self.before
        self.assertEqual(self.rows(ledger), [["parse", 50_000, 48_971, 1_029], ["filter", 48_971, 47_539, 1_432], ["dedupe", 47_539, 45_639, 1_900], ["join", 45_639, 44_955, 684]])
        shares = [round(100 * solution.count(written, product) / solution.count(self.records, product), 1) for product in ("app", "web", "billing", "api")]
        self.assertEqual(shares, [90.0, 89.8, 89.9, 90.0])

    def test_without_the_billing_labels_the_one_number_is_an_eighth_lower(self):
        written, ledger = self.after
        self.assertEqual(self.rows(ledger)[3], ["join", 45_639, 39_426, 6_213])
        self.assertEqual([len(written), 44_955 - 39_426, round(100 * (44_955 - 39_426) / 44_955, 1)], [39_426, 5_529, 12.3])
        self.assertEqual(self.rows(ledger)[:3], self.rows(self.before[1])[:3], "the first three stages are the same: only the join differs")

    def test_the_tally_shows_that_the_loss_is_one_product(self):
        written, ledger = self.after
        self.assertEqual(solution.tally(ledger, "product")["no label"], {"web": 252, "app": 298, "billing": 5_600, "api": 63})
        self.assertEqual([solution.count(written, "billing"), solution.count(self.records, "billing"), solution.tally(self.before[1], "product")["no label"]["billing"]], [0, 6_153, 71])
        self.assertEqual(round(100 * 5_600 / 6_213, 1), 90.1, "nine in ten of the records that the join drops are of the billing product")

    def test_a_stage_that_drops_without_a_word_is_named_by_the_check(self):
        stream, later = edits(self.records)
        kept, dropped = starter.newest(stream)
        self.assertEqual([len(stream), later, len(kept), len(dropped)], [52_305, 2_305, 50_000, 0])
        self.assertEqual(solution.check([{"stage": "newest", "in": len(stream), "kept": len(kept), "dropped": dropped}]), ["newest: 52305 came in, 50000 were kept, and 0 were dropped"])
        kept, dropped = practice_answer.newest(stream)
        want_kept, want_others = newest_another_way(stream)
        self.assertEqual([len(dropped), kept == want_kept, sorted((record["id"], record.get("version", 1)) for record, reason in dropped) == want_others, sum(1 for record in kept if record.get("version", 1) > 1)],
                         [2_305, True, True, 1_535])
        self.assertEqual(solution.check([{"stage": "newest", "in": len(stream), "kept": len(kept), "dropped": dropped}]), [])

    def test_the_24_tickets_of_the_lesson_in_numbers(self):
        written, ledger = solution.run(solution.RECORDS, solution.STAGES)
        self.assertEqual([len(written), solution.shipped(solution.RECORDS), round(100 * 6 / 10, 1), round(100 * 6 / 9, 1), round(100 * 5 / 6, 1)], [12, 12, 60.0, 66.7, 83.3],
                         "five of the six records that the join drops are of the billing product")


if __name__ == "__main__":
    unittest.main()
