"""Seeded property checks, and the measurement of what shipped.

The properties compare the functions with other ways of working the same
thing out, on random runs. The measurements use a simulated run whose true
loss is known (lesson_support.simulated_run), so that every curve can be
held against it: the numbers on the lesson page are the ones pinned here."""
import math
import random
import unittest

from lesson_support import RUN, ends, from_first, mean_gap, random_run, simulated_run, spikes_in_full, weighted_mean, window_mean
from loss_average import practice_answer
from loss_average.solution import BETA, LOSSES, smoothed, smoothed_shipped, steps_until_close


def three(value):
    return f"{value:.3f}"


def highest_point(curve):
    """The step, counted from 1, at which a curve has its largest value."""
    return max(range(len(curve)), key=lambda index: curve[index]) + 1


def rises_in(curve, upto):
    return sum(1 for step in range(1, upto) if curve[step] > curve[step - 1])


class Properties(unittest.TestCase):
    def test_random_runs_equal_the_weighted_mean_written_out_in_full(self):
        rng = random.Random(4511)
        longest = 0
        for _ in range(2000):
            losses, beta = random_run(rng)
            got, want = smoothed(losses, beta), weighted_mean(losses, beta)
            self.assertEqual(len(got), len(losses))
            for count, (one, other) in enumerate(zip(got, want), start=1):
                self.assertAlmostEqual(one, other, delta=1e-9)
                self.assertTrue(min(losses[:count]) - 1e-9 <= one <= max(losses[:count]) + 1e-9)
            longest = max(longest, len(losses))
        self.assertEqual(longest, 40)

    def test_random_runs_as_shipped_are_the_corrected_curve_times_the_share_filled(self):
        rng = random.Random(4512)
        for _ in range(2000):
            losses, beta = random_run(rng)
            shipped, right = smoothed_shipped(losses, beta), smoothed(losses, beta)
            for step in range(1, len(losses) + 1):
                self.assertAlmostEqual(shipped[step - 1], right[step - 1] * (1 - beta ** step), delta=1e-9)
                self.assertAlmostEqual((right[step - 1] - shipped[step - 1]) / right[step - 1], beta ** step, delta=1e-9,
                                       msg="the curve from 0 is too low by the share beta to the power of the step, whatever the losses are")
                self.assertLessEqual(shipped[step - 1], right[step - 1] + 1e-12)

    def test_steps_until_close_is_the_first_step_at_which_the_share_is_within_the_tolerance(self):
        rng = random.Random(4513)
        seen = set()
        for _ in range(500):
            beta, tolerance = round(rng.uniform(0.01, 0.97), 3), round(rng.uniform(0.01, 0.95), 3)
            step = ends(steps_until_close, beta, tolerance)
            self.assertLessEqual(beta ** step, tolerance)
            self.assertTrue(step == 1 or beta ** (step - 1) > tolerance, (beta, tolerance, step))
            exact = math.log(tolerance) / math.log(beta)
            if abs(exact - round(exact)) > 1e-6:
                self.assertEqual(step, max(1, math.ceil(exact)), (beta, tolerance))
            seen.add(step)
        self.assertEqual(len(seen), 30, "the random cases cover this many different answers")
        self.assertIn(1, seen)

    def test_the_practice_answer_equals_the_average_worked_out_from_scratch_for_every_step(self):
        rng = random.Random(4514)
        with_spikes = 0
        for _ in range(1000):
            losses, beta = random_run(rng)
            factor = round(rng.uniform(0.8, 3.0), 2)
            got = practice_answer.spikes(losses, practice_answer.smoothed(losses, beta), factor)
            self.assertEqual(got, spikes_in_full(losses, beta, factor), (losses, beta, factor))
            self.assertNotIn(1, got)
            with_spikes += 1 if got else 0
        self.assertGreater(with_spikes, 500)
        self.assertLess(with_spikes, 1000)


class WhatShipped(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.true, cls.seen = simulated_run()
        cls.shipped = {beta: smoothed_shipped(cls.seen, beta) for beta in (0.9, 0.99)}
        cls.right = {beta: smoothed(cls.seen, beta) for beta in (0.5, 0.8, 0.9, 0.95, 0.98, 0.99)}

    def test_the_simulated_run_has_600_steps_of_a_loss_that_truly_falls_at_every_step(self):
        self.assertEqual((len(self.true), len(self.seen), RUN["steps"]), (600, 600, 600))
        self.assertEqual((f"{self.true[0]:.2f}", f"{self.true[-1]:.2f}"), ("2.49", "0.77"))
        self.assertTrue(all(self.true[step] < self.true[step - 1] for step in range(1, 600)))
        self.assertEqual(rises_in(self.seen, 600), 298, "the loss that a dashboard sees goes up at about half of the steps, which is why it is smoothed")
        self.assertEqual(three(mean_gap(self.seen, self.true)), "0.122", "the mean distance of the raw loss from the true one")

    def test_as_shipped_the_curve_climbs_to_step_40_and_with_more_smoothing_to_step_185(self):
        self.assertEqual((highest_point(self.shipped[0.9]), highest_point(self.shipped[0.99])), (40, 185))
        self.assertEqual((f"{self.shipped[0.9][39]:.2f}", f"{self.true[39]:.2f}", f"{self.shipped[0.99][184]:.2f}", f"{self.true[184]:.2f}"), ("2.34", "2.25", "1.59", "1.58"))
        self.assertEqual((rises_in(self.shipped[0.9], 50), rises_in(self.shipped[0.99], 50)), (39, 49), "of the 49 steps after the first")
        self.assertEqual(rises_in(self.shipped[0.99], 185), 172, "with a beta of 0.99 the curve as shipped rises at this many of the 184 steps up to its highest point")
        self.assertEqual(highest_point(self.right[0.9]), 1, "the corrected curve is highest at the start, as the true loss is")
        self.assertEqual(highest_point(self.true), 1)

    def test_over_the_first_50_steps_the_curve_as_shipped_is_far_from_the_true_loss(self):
        self.assertEqual((three(mean_gap(self.shipped[0.9], self.true, 50)), three(mean_gap(self.right[0.9], self.true, 50))), ("0.428", "0.057"))
        self.assertEqual((three(mean_gap(self.shipped[0.99], self.true, 50)), three(mean_gap(self.right[0.99], self.true, 50))), ("1.820", "0.076"))

    def test_the_corrected_curve_is_a_third_as_far_from_the_true_loss_as_the_raw_loss(self):
        raw, right = mean_gap(self.seen, self.true), mean_gap(self.right[0.9], self.true)
        self.assertEqual((three(raw), three(right)), ("0.122", "0.040"))
        self.assertTrue(0.32 < right / raw < 0.34, right / raw)
        self.assertEqual(three(mean_gap(self.shipped[0.9], self.true)), "0.070", "as shipped, over all 600 steps")

    def test_more_smoothing_is_not_better_because_the_curve_lags(self):
        gaps = [three(mean_gap(self.right[beta], self.true)) for beta in (0.5, 0.8, 0.9, 0.95, 0.98, 0.99)]
        self.assertEqual(gaps, ["0.072", "0.043", "0.040", "0.058", "0.128", "0.216"])
        self.assertGreater(mean_gap(self.right[0.99], self.true), mean_gap(self.seen, self.true), "with a beta of 0.99 the corrected curve is further from the true loss than the raw loss is")
        late = range(300, 600)
        self.assertTrue(all(self.right[0.99][step] > self.true[step] for step in late), "it is above a loss that falls: it lags")

    def test_an_average_that_starts_at_the_first_loss_keeps_a_bad_first_loss_for_long(self):
        bad = [6.0] + LOSSES[1:]
        self.assertEqual((f"{from_first(bad, BETA)[-1]:.2f}", f"{smoothed(bad, BETA)[-1]:.2f}"), ("3.30", "2.24"))
        self.assertEqual((f"{from_first(LOSSES, BETA)[-1]:.2f}", f"{smoothed(LOSSES, BETA)[-1]:.2f}"), ("2.15", "2.08"))
        # The weight of the first loss in the value after twelve steps: change it by 1 and see what moves.
        moved = [1.0 + LOSSES[0]] + LOSSES[1:]
        self.assertEqual((f"{from_first(moved, BETA)[-1] - from_first(LOSSES, BETA)[-1]:.0%}", f"{smoothed(moved, BETA)[-1] - smoothed(LOSSES, BETA)[-1]:.0%}"), ("31%", "4%"))
        self.assertEqual((three(mean_gap(from_first(self.seen, 0.9), self.true, 50)), three(mean_gap(from_first(self.seen, 0.9), self.true))), ("0.076", "0.041"),
                         "on the simulated run, whose first loss is an ordinary one, it is nearly as close as the corrected curve")

    def test_a_plain_mean_of_the_last_ten_losses_is_as_close_and_has_to_keep_them(self):
        self.assertEqual([three(mean_gap(window_mean(self.seen, size), self.true)) for size in (10, 20, 100)], ["0.040", "0.040", "0.137"])
        self.assertEqual(window_mean([1.0, 2.0, 3.0, 4.0], 2), [1.0, 1.5, 2.5, 3.5])

    def test_the_twelve_steps_of_the_lesson_in_numbers(self):
        shipped, right = smoothed_shipped(LOSSES, BETA), smoothed(LOSSES, BETA)
        self.assertEqual(sum(1 for step in range(1, 12) if shipped[step] > shipped[step - 1]), 11)
        self.assertEqual((f"{shipped[0]:.2f}", f"{shipped[-1]:.2f}", f"{right[0]:.2f}", f"{right[-1]:.2f}"), ("0.23", "1.49", "2.31", "2.08"))
        self.assertEqual((ends(steps_until_close, 0.9, 0.05), ends(steps_until_close, 0.99, 0.05)), (29, 299))


if __name__ == "__main__":
    unittest.main()
