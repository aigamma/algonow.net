"""Property checks and measurements behind the lesson page.

Every count of every eval of up to sixty cases is checked against the roots
of the equation the Wilson interval solves, with what must always hold: the
interval holds the rate it was computed from, it is mirrored for failures,
it narrows with more cases, and it moves up with one more pass. The last
group measures what shipped: the exact chance that each interval holds the
true pass rate, and a seeded simulation of ten thousand evals that agrees
with it."""
import math
import random
import unittest

from lesson_support import SIMULATION, coverage, holds, roots, simulate
from pass_rate_interval import practice_answer
from pass_rate_interval.solution import CASES, Z95, overlap, textbook_interval, wilson_interval

GRID = [(total, rate) for total in (20, 100, 1000) for rate in (0.5, 0.8, 0.9, 0.95, 0.99)]


class Properties(unittest.TestCase):
    def test_every_interval_up_to_sixty_cases_solves_its_equation_and_holds_its_rate(self):
        worst = 0.0
        for total in range(1, 61):
            for passed in range(total + 1):
                low, high = wilson_interval(passed, total)
                root_low, root_high = roots(passed, total)
                worst = max(worst, abs(low - root_low), abs(high - root_high))
                self.assertTrue(0.0 <= low <= passed / total <= high <= 1.0, (passed, total))
                self.assertGreater(high - low, 0.0, "there is no count that leaves no doubt")
        self.assertLess(worst, 1e-12)

    def test_the_interval_is_mirrored_for_failures(self):
        for total in range(1, 61):
            for passed in range(total + 1):
                low, high = wilson_interval(passed, total)
                mirror_low, mirror_high = wilson_interval(total - passed, total)
                self.assertAlmostEqual(low, 1 - mirror_high, places=12)
                self.assertAlmostEqual(high, 1 - mirror_low, places=12)

    def test_more_cases_at_the_same_rate_narrow_the_interval(self):
        for rate in (0.5, 0.85, 0.95, 1.0):
            widths = []
            for total in (20, 40, 80, 160, 400, 1600):
                low, high = wilson_interval(rate * total, total)
                widths.append(high - low)
            self.assertEqual(widths, sorted(widths, reverse=True))
            self.assertEqual(len(set(widths)), len(widths))
        low, high = wilson_interval(200, 400)
        wide = high - low
        low, high = wilson_interval(800, 1600)
        self.assertAlmostEqual((high - low) / wide, 0.5, places=2, msg="four times the cases halve the width")

    def test_one_more_pass_moves_both_ends_up(self):
        for total in range(1, 61):
            for passed in range(total):
                low, high = wilson_interval(passed, total)
                next_low, next_high = wilson_interval(passed + 1, total)
                self.assertLess(low, next_low)
                self.assertLessEqual(high, next_high)

    def test_seeded_random_counts_agree_with_the_bisection(self):
        rng = random.Random(1213)
        for _ in range(300):
            total = rng.randint(1, 5000)
            passed = rng.randint(0, total)
            z = rng.choice([1.645, 1.96, 2.576])
            low, high = wilson_interval(passed, total, z)
            root_low, root_high = roots(passed, total, z)
            self.assertAlmostEqual(low, root_low, places=12)
            self.assertAlmostEqual(high, root_high, places=12)

    def test_cases_needed_is_the_first_eval_that_is_narrow_enough_on_seeded_requests(self):
        rng = random.Random(1217)
        for _ in range(60):
            rate = rng.choice([0.5, 0.7, 0.8, 0.9, 0.95, 0.99, 1.0])
            width = rng.choice([0.3, 0.2, 0.15, 0.1, 0.08])
            total = practice_answer.cases_needed(rate, width)
            low, high = wilson_interval(rate * total, total)
            self.assertLessEqual(high - low, width)
            if total > 1:
                low, high = wilson_interval(rate * (total - 1), total - 1)
                self.assertGreater(high - low, width)


class WhatShipped(unittest.TestCase):
    """The evaluation that separates the dashboard's interval from the Wilson interval, on the lesson's eval and beyond."""

    def test_the_dashboard_interval_has_no_width_at_a_perfect_score_and_leaves_the_scale(self):
        for total in (1, 5, 20, 73, 1000):
            self.assertEqual(textbook_interval(total, total), (1.0, 1.0))
            self.assertEqual(textbook_interval(0, total), (0.0, 0.0))
        self.assertEqual([passed for passed in range(CASES + 1) if textbook_interval(passed, CASES)[1] > 1], [17, 18, 19])
        self.assertEqual([passed for passed in range(CASES + 1) if textbook_interval(passed, CASES)[0] < 0], [1, 2, 3])

    def test_the_exact_chance_that_each_interval_holds_the_true_rate_on_twenty_cases(self):
        self.assertEqual((round(coverage(textbook_interval, 20, 0.95), 3), round(coverage(wilson_interval, 20, 0.95), 3)), (0.639, 0.925))
        self.assertEqual((round(coverage(textbook_interval, 20, 0.99), 3), round(coverage(wilson_interval, 20, 0.99), 3)), (0.182, 0.983))

    def test_ten_thousand_simulated_evals_agree_with_the_exact_chance(self):
        histogram = simulate(CASES)
        self.assertEqual(histogram, {15: 19, 16: 118, 17: 637, 18: 1863, 19: 3778, 20: 3585})
        self.assertEqual((holds(textbook_interval, histogram, CASES), holds(wilson_interval, histogram, CASES)), (6396, 9226))
        runs = SIMULATION["runs"]
        self.assertAlmostEqual(holds(textbook_interval, histogram, CASES) / runs, coverage(textbook_interval, 20, 0.95), delta=0.01)
        self.assertAlmostEqual(holds(wilson_interval, histogram, CASES) / runs, coverage(wilson_interval, 20, 0.95), delta=0.01)
        self.assertEqual(simulate(CASES), simulate(CASES), "the same seed gives the same evals")

    def test_a_prompt_that_fails_one_case_in_twenty_often_passes_all_twenty(self):
        self.assertEqual((round(0.95 ** 20, 3), round(0.85 ** 20, 3)), (0.358, 0.039))
        self.assertAlmostEqual(simulate(CASES)[20] / SIMULATION["runs"], 0.95 ** 20, delta=0.01)

    def test_with_many_cases_and_a_middle_rate_the_two_intervals_agree(self):
        for ours, theirs in zip(wilson_interval(500, 1000), textbook_interval(500, 1000)):
            self.assertAlmostEqual(ours, theirs, delta=0.0001)
        for ours, theirs in zip(wilson_interval(170, 200), textbook_interval(170, 200)):
            self.assertAlmostEqual(abs(ours - theirs), 0.0066, places=4)

    def test_the_bootstrap_has_the_same_blind_spot_at_a_perfect_score(self):
        rng = random.Random(1223)
        outcomes = [1] * CASES
        rates = set()
        for _ in range(2000):
            rates.add(sum(rng.choice(outcomes) for _ in range(CASES)) / CASES)
        self.assertEqual(rates, {1.0}, "every resample of twenty passes is twenty passes")

    def test_the_coverage_of_the_wilson_interval_is_near_ninety_five_percent_and_not_exactly_it(self):
        ours = [round(coverage(wilson_interval, total, rate), 3) for total, rate in GRID]
        theirs = [round(coverage(textbook_interval, total, rate), 3) for total, rate in GRID]
        self.assertEqual((min(ours), max(ours)), (0.921, 0.983))
        self.assertEqual((min(theirs), max(theirs)), (0.182, 0.959))
        self.assertEqual(theirs[GRID.index((100, 0.99))], 0.633, "a hundred cases do not rescue the dashboard near 100%")

    def test_a_perfect_score_needs_seventy_three_cases_to_show_ninety_five_percent(self):
        self.assertGreaterEqual(wilson_interval(73, 73)[0], 0.95)
        self.assertLess(wilson_interval(72, 72)[0], 0.95)
        self.assertEqual(round(wilson_interval(20, 20)[0], 4), 0.8389)

    def test_twenty_cases_leave_the_old_prompt_and_the_new_one_a_shared_range(self):
        shared = overlap(wilson_interval(17, 20), wilson_interval(20, 20))
        self.assertEqual((round(shared[0], 4), round(shared[1], 4)), (0.8389, 0.9476))
        self.assertIsNone(overlap(wilson_interval(170, 200), wilson_interval(200, 200)))
        self.assertAlmostEqual(Z95 * Z95, 3.8416, places=10)


if __name__ == "__main__":
    unittest.main()
