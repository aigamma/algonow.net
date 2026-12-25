"""Property checks and measurements behind the lesson page.

Seeded random tables of results compare every accuracy with the same number
recounted ticket by ticket in exact fractions, and check what must always
hold: the overall accuracy is the accuracy on a prompt's own mix, and a prompt
that is ahead in every slice is ahead on every mix. The last group measures
what shipped on the lesson's own rows. Everything is seeded, so every
expectation here is stable."""
import random
import unittest

from lesson_support import exact_by_slice, exact_on_mix, exact_overall, exact_pooled_mix, random_mix, random_results
from slice_accuracy import practice_answer
from slice_accuracy.solution import MIX, RESULTS, by_slice, on_mix, overall


class Properties(unittest.TestCase):
    def test_every_accuracy_matches_a_recount_ticket_by_ticket_on_seeded_random_results(self):
        rng = random.Random(17)
        for _ in range(300):
            results, parts = random_results(rng)
            mix = random_mix(rng, parts)
            for name in ("A", "B"):
                self.assertAlmostEqual(overall(results, name), float(exact_overall(results, name)), places=12)
                rates = by_slice(results, name)
                wanted = exact_by_slice(results, name)
                self.assertEqual(sorted(rates), sorted(wanted))
                for part in rates:
                    self.assertAlmostEqual(rates[part], float(wanted[part]), places=12)
                self.assertAlmostEqual(on_mix(results, name, mix), float(exact_on_mix(results, name, mix)), places=12)

    def test_the_overall_accuracy_is_always_the_accuracy_on_the_prompts_own_mix(self):
        rng = random.Random(29)
        for _ in range(300):
            results, parts = random_results(rng)
            for name in ("A", "B"):
                run_on = {part: sum(count for prompt, where, _, count in results if prompt == name and where == part) for part in parts}
                total = sum(run_on.values())
                own_mix = {part: count / total for part, count in run_on.items()}
                self.assertAlmostEqual(on_mix(results, name, own_mix), overall(results, name), places=12)

    def test_a_prompt_ahead_in_every_slice_is_ahead_on_every_random_mix(self):
        rng = random.Random(41)
        checked = 0
        for _ in range(300):
            results, parts = random_results(rng)
            a, b = by_slice(results, "A"), by_slice(results, "B")
            if not all(a[part] > b[part] for part in parts):
                continue
            checked += 1
            for _ in range(5):
                mix = random_mix(rng, parts)
                self.assertGreater(on_mix(results, "A", mix), on_mix(results, "B", mix))
        self.assertGreater(checked, 20, "enough random tables have one prompt ahead everywhere")

    def test_the_pooled_mix_matches_a_recount_and_does_not_depend_on_the_order_of_the_rows(self):
        rng = random.Random(53)
        for _ in range(300):
            results, parts = random_results(rng)
            mix = practice_answer.pooled_mix(results)
            wanted = exact_pooled_mix(results)
            self.assertEqual(sorted(mix), sorted(wanted))
            for part in mix:
                self.assertAlmostEqual(mix[part], float(wanted[part]), places=12)
            self.assertAlmostEqual(sum(mix.values()), 1.0, places=12)
            shuffled = list(results)
            rng.shuffle(shuffled)
            again = practice_answer.pooled_mix(shuffled)
            for part in mix:
                self.assertAlmostEqual(again[part], mix[part], places=12)
            on_mix(results, "A", mix)       # the pooled mix is one that on_mix accepts


class WhatShipped(unittest.TestCase):
    """The evaluation that separates the two comparisons, on the lesson's own rows."""

    def test_overall_says_b_by_fifteen_points_and_every_slice_says_a_by_ten(self):
        self.assertAlmostEqual(overall(RESULTS, "B") - overall(RESULTS, "A"), 0.15, places=12)
        a, b = by_slice(RESULTS, "A"), by_slice(RESULTS, "B")
        for part in ("billing", "outage"):
            self.assertAlmostEqual(a[part] - b[part], 0.10, places=12)

    def test_the_two_prompts_were_run_on_opposite_mixes(self):
        def share_of_billing(name):
            run_on = {part: count for prompt, part, _, count in RESULTS if prompt == name}
            return run_on["billing"] / sum(run_on.values())

        self.assertEqual((share_of_billing("A"), share_of_billing("B")), (0.25, 0.75))
        easy, hard = by_slice(RESULTS, "A")["billing"], by_slice(RESULTS, "A")["outage"]
        self.assertGreater(easy - hard, 0.4, "billing tickets are far easier than outage tickets, for either prompt")

    def test_on_the_same_mix_a_is_ahead_whatever_the_mix(self):
        self.assertAlmostEqual(on_mix(RESULTS, "A", MIX), 0.70, places=12)
        self.assertAlmostEqual(on_mix(RESULTS, "B", MIX), 0.60, places=12)
        for tenths in range(0, 11):
            mix = {"billing": tenths / 10, "outage": 1 - tenths / 10}
            self.assertAlmostEqual(on_mix(RESULTS, "A", mix) - on_mix(RESULTS, "B", mix), 0.10, places=9)

    def test_run_on_the_same_tickets_the_overall_comparison_agrees_with_the_slices(self):
        same = [("A", "billing", 18, 20), ("A", "outage", 8, 20), ("B", "billing", 16, 20), ("B", "outage", 6, 20)]
        self.assertEqual(by_slice(same, "A"), by_slice(RESULTS, "A"))
        self.assertEqual(by_slice(same, "B"), by_slice(RESULTS, "B"))
        self.assertAlmostEqual(overall(same, "A") - overall(same, "B"), 0.10, places=12)

    def test_how_often_different_samples_reverse_a_prompt_that_is_better_everywhere(self):
        rng = random.Random(101)
        pairs = reversed_pairs = 0
        for _ in range(300):
            easy, hard = rng.randint(70, 95), rng.randint(25, 50)
            rows = []
            for name, shift in (("A", 0), ("B", 10)):
                easy_count = rng.choice([20, 40, 60, 80])
                hard_count = 100 - easy_count
                rows.append((name, "easy", round((easy - shift) / 100 * easy_count), easy_count))
                rows.append((name, "hard", round((hard - shift) / 100 * hard_count), hard_count))
            a, b = by_slice(rows, "A"), by_slice(rows, "B")
            if all(a[part] > b[part] for part in a):
                pairs += 1
                reversed_pairs += overall(rows, "B") > overall(rows, "A")
        self.assertEqual((pairs, reversed_pairs), (300, 71), "A is better in both slices 300 times, and the totals say B in 71 of them")


if __name__ == "__main__":
    unittest.main()
