"""Property checks and measurements behind the lesson page.

Seeded random ragged batches compare both means with the same arithmetic over
exact fractions (computed from the rows before any padding) and check what
must always hold: the width and the fill never change the masked mean, and
what shipped is the masked mean scaled by the share of real positions. The
last group measures what shipped on the lesson's own three sequences. The
random batches are reproducible, so every expectation here is stable."""
import random
import unittest

from lesson_support import exact_mean_of_row_means, exact_token_mean, random_rows
from masked_loss import practice_answer
from masked_loss.solution import JUNK, SEQUENCES, diluted_mean, masked_mean, pad_batch


class Properties(unittest.TestCase):
    def test_the_masked_mean_matches_exact_fractions_on_seeded_random_batches(self):
        rng = random.Random(11)
        checked = 0
        for _ in range(300):
            rows = random_rows(rng)
            width = max(len(row) for row in rows) + rng.randint(0, 3)
            losses, mask = pad_batch(rows, width, JUNK)
            real = sum(len(row) for row in rows)
            if real == 0:
                with self.assertRaises(ValueError):
                    masked_mean(losses, mask)
                continue
            mean, tokens = masked_mean(losses, mask)
            self.assertEqual(tokens, real)
            self.assertAlmostEqual(mean, float(exact_token_mean(rows)), places=12)
            checked += 1
        self.assertGreater(checked, 250)

    def test_the_width_and_the_fill_never_change_the_masked_mean(self):
        rng = random.Random(23)
        for _ in range(300):
            rows = random_rows(rng)
            if sum(len(row) for row in rows) == 0:
                continue
            longest = max(len(row) for row in rows)
            reference = masked_mean(*pad_batch(rows, longest, JUNK))
            for extra in (1, 4, 20):
                for fill in (0.0, -5.0, 1e9):
                    self.assertEqual(masked_mean(*pad_batch(rows, longest + extra, fill)), reference)

    def test_what_shipped_is_the_masked_mean_scaled_by_the_share_of_real_positions(self):
        rng = random.Random(35)
        padded = 0
        for _ in range(300):
            rows = random_rows(rng)
            width = max(len(row) for row in rows) + rng.randint(0, 3)
            if sum(len(row) for row in rows) == 0 or width == 0:
                continue
            losses, mask = pad_batch(rows, width, JUNK)
            mean, tokens = masked_mean(losses, mask)
            shipped, positions = diluted_mean(losses, mask)
            self.assertEqual(positions, len(rows) * width)
            self.assertAlmostEqual(shipped, mean * tokens / positions, places=12)
            self.assertLessEqual(shipped, mean + 1e-12, "losses are not negative, so dilution can only lower the mean")
            if tokens == positions:
                self.assertAlmostEqual(shipped, mean, places=12, msg="no padding: the two means agree")
            else:
                padded += 1
        self.assertGreater(padded, 200)

    def test_the_mean_of_row_means_matches_exact_fractions_on_seeded_random_batches(self):
        rng = random.Random(47)
        for _ in range(300):
            rows = random_rows(rng)
            width = max(len(row) for row in rows) + rng.randint(0, 3)
            losses, mask = pad_batch(rows, width, JUNK)
            used = sum(1 for row in rows if row)
            if used == 0:
                with self.assertRaises(ValueError):
                    practice_answer.mean_of_row_means(losses, mask)
                continue
            value, counted = practice_answer.mean_of_row_means(losses, mask)
            self.assertEqual(counted, used)
            self.assertAlmostEqual(value, float(exact_mean_of_row_means(rows)), places=12)
            if len({len(row) for row in rows}) == 1:
                self.assertAlmostEqual(value, masked_mean(losses, mask)[0], places=12, msg="rows of one length: both means agree")


class WhatShipped(unittest.TestCase):
    """The evaluation that separates the two means, on the lesson's own three sequences."""

    def test_the_same_sequences_report_a_lower_loss_at_a_larger_width(self):
        narrow = diluted_mean(*pad_batch(SEQUENCES, 5, JUNK))
        wide = diluted_mean(*pad_batch(SEQUENCES, 8, JUNK))
        self.assertAlmostEqual(narrow[0], 7 / 15, places=12)
        self.assertAlmostEqual(wide[0], 7 / 24, places=12)
        self.assertAlmostEqual(1 - wide[0] / narrow[0], 0.375, places=12, msg="a fall of 37.5 percent from padding alone")

    def test_what_shipped_under_reports_the_token_loss_by_the_share_of_padding(self):
        for width, share in ((5, 10 / 15), (8, 10 / 24), (64, 10 / 192)):
            losses, mask = pad_batch(SEQUENCES, width, JUNK)
            self.assertAlmostEqual(diluted_mean(losses, mask)[0] / masked_mean(losses, mask)[0], share, places=12)

    def test_the_masked_mean_is_the_same_at_every_width_from_five_to_sixty_four(self):
        reference = masked_mean(*pad_batch(SEQUENCES, 5, JUNK))
        self.assertEqual(reference[1], 10)
        self.assertAlmostEqual(reference[0], 0.7, places=12)
        self.assertAlmostEqual(reference[0], float(exact_token_mean(SEQUENCES)), places=12)
        for width in range(5, 65):
            self.assertEqual(masked_mean(*pad_batch(SEQUENCES, width, JUNK)), reference)

    def test_two_batches_of_equal_token_loss_differ_under_what_shipped(self):
        even = pad_batch([[0.7] * 5, [0.7] * 5, [0.7] * 5], 5, JUNK)
        ragged = pad_batch([[0.7] * 5, [0.7], [0.7]], 5, JUNK)
        self.assertAlmostEqual(masked_mean(*even)[0], 0.7, places=12)
        self.assertAlmostEqual(masked_mean(*ragged)[0], 0.7, places=12)
        self.assertAlmostEqual(diluted_mean(*even)[0], 0.7, places=12)
        self.assertAlmostEqual(diluted_mean(*ragged)[0], 0.7 * 7 / 15, places=12)
        self.assertEqual(round(diluted_mean(*ragged)[0], 4), 0.3267)

    def test_counting_rows_the_same_raises_the_mean_when_short_rows_are_harder(self):
        losses, mask = pad_batch(SEQUENCES, 5, JUNK)
        value, rows = practice_answer.mean_of_row_means(losses, mask)
        mean, tokens = masked_mean(losses, mask)
        self.assertEqual((rows, tokens), (3, 10))
        self.assertAlmostEqual(value, 2.5 / 3, places=12)
        self.assertGreater(value, mean)
        self.assertEqual(len(SEQUENCES[0]) / tokens, 0.5, "the first row holds half of the real tokens")


if __name__ == "__main__":
    unittest.main()
