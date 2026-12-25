"""Property checks and measurements behind the lesson page.

Seeded random predictions compare the error with the same arithmetic over
exact fractions and check what must always hold: one bin never reports more
than any other binning, and bins that split coarser bins never lower the
error. The last group measures what shipped on the lesson's own twelve
predictions. The random predictions are reproducible, so every expectation
here is stable."""
import random
import unittest

from lesson_support import exact_equal_count_error, exact_error, random_predictions
from calibration_error import practice_answer
from calibration_error.solution import BINS, PREDICTIONS, calibration_table, expected_calibration_error


class Properties(unittest.TestCase):
    def test_the_error_matches_exact_fractions_on_seeded_random_predictions(self):
        rng = random.Random(13)
        for _ in range(300):
            predictions = random_predictions(rng)
            bins = rng.randint(1, 20)
            error = expected_calibration_error(predictions, bins)
            self.assertAlmostEqual(error, float(exact_error(predictions, bins)), places=12)
            self.assertTrue(0.0 <= error <= 1.0)
            self.assertEqual(sum(row["count"] for row in calibration_table(predictions, bins)), len(predictions), "every prediction lands in exactly one bin")

    def test_one_bin_never_reports_more_than_any_other_binning(self):
        rng = random.Random(25)
        strictly_less = 0
        for _ in range(300):
            predictions = random_predictions(rng)
            one = expected_calibration_error(predictions, 1)
            for bins in (2, 5, 10, 20):
                many = expected_calibration_error(predictions, bins)
                self.assertLessEqual(one, many + 1e-12, "gaps of opposite sign cancel in one bin and never in several")
                strictly_less += one < many - 1e-9
        self.assertEqual(strictly_less, 854, "of these 1,200 comparisons it reports strictly less in 854; the rest have gaps of one sign, where nothing cancels")
        too_sure_everywhere = [(0.9, False), (0.9, True), (0.7, False), (0.7, True), (0.5, False)]
        self.assertAlmostEqual(expected_calibration_error(too_sure_everywhere, 5), 0.34, places=12)
        self.assertAlmostEqual(expected_calibration_error(too_sure_everywhere, 1), 0.34, places=12, msg="every gap has the same sign, so one bin reports the same number")

    def test_bins_that_split_coarser_bins_never_lower_the_error(self):
        rng = random.Random(37)
        for _ in range(300):
            predictions = random_predictions(rng)
            errors = [expected_calibration_error(predictions, bins) for bins in (1, 5, 10, 20, 40)]
            for coarse, fine in zip(errors, errors[1:]):
                self.assertLessEqual(coarse, fine + 1e-12)

    def test_a_calibrated_set_scores_zero_and_one_prediction_per_bin_scores_its_distance(self):
        calibrated = [(0.7, True)] * 7 + [(0.7, False)] * 3 + [(0.25, True)] * 1 + [(0.25, False)] * 3
        for bins in (1, 2, 4, 10):
            self.assertAlmostEqual(expected_calibration_error(calibrated, bins), 0.0, places=12)
        alone = [(0.15, False), (0.35, True), (0.55, True), (0.75, False), (0.95, True)]
        distance = sum((1 - confidence) if right else confidence for confidence, right in alone) / len(alone)
        self.assertAlmostEqual(expected_calibration_error(alone, 5), distance, places=12, msg="alone in its bin, a prediction is as far off as its confidence is from 1 or from 0")

    def test_equal_count_bins_match_exact_fractions_on_seeded_random_predictions(self):
        rng = random.Random(49)
        for _ in range(300):
            bins = rng.choice([1, 2, 3, 4, 5])
            predictions = random_predictions(rng, count=bins * rng.randint(1, 8))
            self.assertAlmostEqual(practice_answer.equal_count_ece(predictions, bins), float(exact_equal_count_error(predictions, bins)), places=12)
            self.assertAlmostEqual(practice_answer.equal_count_ece(predictions, 1), expected_calibration_error(predictions, 1), places=12, msg="one bin is one bin, however it is cut")


class WhatShipped(unittest.TestCase):
    """The evaluation that separates the two checks, on the lesson's own twelve predictions."""

    def test_the_check_that_shipped_reports_zero_for_the_lesson_router(self):
        everything = calibration_table(PREDICTIONS, 1)[0]
        self.assertAlmostEqual(everything["confidence"], 2 / 3, places=12)
        self.assertAlmostEqual(everything["accuracy"], 2 / 3, places=12)
        self.assertLess(expected_calibration_error(PREDICTIONS, 1), 1e-12)
        self.assertAlmostEqual(expected_calibration_error(PREDICTIONS, BINS), 0.25, places=12)

    def test_the_most_confident_bin_is_right_half_the_time(self):
        top = calibration_table(PREDICTIONS, BINS)[4]
        self.assertEqual(top["count"], 4)
        self.assertAlmostEqual(top["confidence"], 0.875, places=12)
        self.assertEqual(top["accuracy"], 0.5)
        acted_on = [right for confidence, right in PREDICTIONS if confidence >= 0.8]
        self.assertEqual((len(acted_on), acted_on.count(False)), (4, 2), "a rule that acts at 0.8 acts on four tickets, two of them routed wrong")

    def test_the_least_confident_bin_is_right_more_often_than_it_says(self):
        low = calibration_table(PREDICTIONS, BINS)[2]
        self.assertEqual(low["count"], 4)
        self.assertAlmostEqual(low["confidence"], 0.45, places=12)
        self.assertEqual(low["accuracy"], 0.75)
        table = calibration_table(PREDICTIONS, BINS)
        signed = [(row["confidence"] - row["accuracy"]) * row["count"] for row in table if row["count"]]
        self.assertAlmostEqual(sum(signed), 0.0, places=12, msg="too modest below, too sure above: the signed gaps add up to nothing")

    def test_the_error_depends_on_how_the_bins_are_cut(self):
        wanted = {1: 0.0, 2: 0.2, 3: 0.153333, 4: 0.25, 5: 0.25, 10: 0.296667, 20: 0.36, 100: 0.465}
        for bins, value in wanted.items():
            self.assertAlmostEqual(expected_calibration_error(PREDICTIONS, bins), value, places=6)
        self.assertEqual(max(row["count"] for row in calibration_table(PREDICTIONS, 100)), 1, "with a hundred bins every prediction is alone")


if __name__ == "__main__":
    unittest.main()
