"""Seeded property checks, and the measurement of what shipped.

The properties compare the lesson's functions with the same counts found
another way (lesson_support.py) on thousands of seeded random extractions.
The measurement scores two simulated extractors on 300 records of eight
fields: one fails in one field, and the other a little in every field. It
pins what the lesson page reports."""
import random
import unittest

from lesson_support import EXTRACTORS, NAMES, counts_another_way, focused, random_extraction, scattered, shares_another_way
from field_scores import practice_answer
from field_scores.solution import EXPECTED, EXTRACTED, FIELDS, by_field, exact_shipped, totals


class Properties(unittest.TestCase):
    def test_random_extractions_have_the_table_that_a_flat_list_gives(self):
        rng = random.Random(6102)
        whole = records = 0
        for _ in range(3_000):
            wanted, got, fields = random_extraction(rng)
            counts, made_up = by_field(wanted, got, fields)
            self.assertEqual((counts, made_up), counts_another_way(wanted, got, fields), (wanted, got))
            precision, recall = totals(counts, made_up)
            other = shares_another_way(wanted, got, fields)
            self.assertAlmostEqual(precision, other[0])
            self.assertAlmostEqual(recall, other[1])
            self.assertTrue(0.0 <= precision <= 1.0 and 0.0 <= recall <= 1.0)
            for field in fields:
                self.assertEqual(sum(counts[field].values()), len(wanted))
                self.assertLessEqual(exact_shipped(wanted, got), counts[field]["right"], "a record that matches in every field is right in each of them")
            whole += exact_shipped(wanted, got)
            records += len(wanted)
        self.assertEqual([records, whole], [10_357, 1_785])

    def test_the_practice_answer_reads_an_amount_however_it_is_written(self):
        rng = random.Random(6103)
        equal = 0
        for _ in range(4_000):
            one, other = rng.choice([0, 5, 59.9, 86.4, 745, 754, 1200, 2310.5, 1234567.25]), rng.choice([0, 5, 59.9, 86.4, 745, 754, 1200, 2310.5, 1234567.25])
            written = [f"{one:.2f}", f"{one:,.2f}", f"{one:g}" if one < 100000 else f"{one:.2f}"]
            self.assertIs(practice_answer.same("total", f"{other:.2f}", rng.choice(written)), one == other, (one, other))
            equal += one == other
        self.assertEqual(equal, 440)


class Measurement(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.focused = focused()
        cls.scattered = scattered()

    def scores(self, pair):
        wanted, got = pair
        counts, made_up = by_field(wanted, got, NAMES)
        precision, recall = totals(counts, made_up)
        return exact_shipped(wanted, got), round(100 * precision, 1), round(100 * recall, 1), counts, made_up

    def test_the_two_simulated_extractors_read_300_records_of_eight_fields(self):
        self.assertEqual(EXTRACTORS, {"seed": 6101, "documents": 300, "fields": 8})
        for wanted, got in (self.focused, self.scattered):
            self.assertEqual([len(wanted), len(got), {len(record) for record in wanted}], [300, 300, {8}])
        self.assertEqual(self.focused, focused(), "the same seed gives the same reading")

    def test_whole_records_put_the_scattered_extractor_far_ahead(self):
        self.assertEqual([self.scores(self.focused)[0], self.scores(self.scattered)[0]], [82, 143])
        self.assertEqual([round(100 * 82 / 300), round(100 * 143 / 300)], [27, 48])

    def test_field_by_field_the_two_are_level(self):
        self.assertEqual([self.scores(self.focused)[1:3], self.scores(self.scattered)[1:3]], [(91.2, 89.9), (90.8, 90.8)])

    def test_the_table_names_the_one_field_that_the_focused_extractor_gets_wrong(self):
        counts, made_up = self.scores(self.focused)[3:]
        self.assertEqual({field: (one["right"], one["wrong"], one["missing"]) for field, one in counts.items() if one["right"] < 300},
                         {"f3": (104, 196, 0), "f7": (254, 0, 46)})
        self.assertEqual(made_up, 12)
        self.assertEqual(min(NAMES, key=lambda field: counts[field]["right"]), "f3")

    def test_the_scattered_extractor_has_no_field_to_fix(self):
        counts = self.scores(self.scattered)[3]
        wrong = [counts[field]["wrong"] for field in NAMES]
        self.assertEqual(wrong, [32, 21, 38, 22, 36, 13, 31, 28])
        self.assertEqual([min(wrong), max(wrong), sum(wrong)], [13, 38, 221])

    def test_the_six_invoices_of_the_lesson_in_numbers(self):
        counts, made_up = by_field(EXPECTED, EXTRACTED, FIELDS)
        precision, recall = totals(counts, made_up)
        self.assertEqual([exact_shipped(EXPECTED, EXTRACTED), made_up, round(100 * precision, 1), round(100 * recall, 1)], [0, 1, 79.3, 76.7])
        self.assertEqual([sum(one["right"] for one in counts.values()), sum(one["wrong"] for one in counts.values()), sum(one["missing"] for one in counts.values())], [23, 5, 2])
        self.assertEqual(counts["date"]["wrong"], 4, "four of the five wrong fields are dates")


if __name__ == "__main__":
    unittest.main()
