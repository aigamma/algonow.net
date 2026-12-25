"""Property checks and measurements behind the lesson page.

Seeded random score tables compare the pairs with an independent builder
that works in exact fractions and check what must always hold: every pair
exactly once at a margin of zero, a larger margin keeps a subset, and the
order of the passages in the input changes nothing. The last group measures
what shipped by scoring the lesson's passages again a thousand times with the
teacher's wobble. Everything is seeded, so every expectation here is stable."""
import random
import unittest

from lesson_support import exact_pairs, random_scores, reversals
from pair_mining import practice_answer
from pair_mining.solution import MIN_MARGIN, SCORES, WOBBLE, ranking_pairs


class Properties(unittest.TestCase):
    def test_the_pairs_match_an_independent_builder_on_seeded_random_scores(self):
        rng = random.Random(9)
        total = 0
        for _ in range(300):
            scores = random_scores(rng)
            for margin in (0.0, 0.05, 0.1, 0.25):
                pairs = ranking_pairs(scores, margin)
                self.assertEqual(len(set(pairs)), len(pairs), "no pair twice")
                self.assertEqual(set(pairs), exact_pairs(scores, margin))
            every = ranking_pairs(scores, 0.0)
            self.assertEqual(len(every), sum(len(passages) * (len(passages) - 1) // 2 for passages in scores.values()), "n times n minus one over two pairs for each query")
            total += len(every)
        self.assertEqual(total, 5455)

    def test_a_larger_margin_keeps_a_subset_in_the_same_order(self):
        rng = random.Random(21)
        for _ in range(300):
            scores = random_scores(rng)
            wide = ranking_pairs(scores, 0.0)
            for margin in (0.05, 0.1, 0.3, 0.7):
                narrow = ranking_pairs(scores, margin)
                self.assertEqual(narrow, [pair for pair in wide if pair in narrow], "the same pairs in the same order, fewer of them")
                self.assertTrue(all(pair[3] >= margin for pair in narrow))
                self.assertTrue(all(pair[3] < margin for pair in wide if pair not in narrow))
                wide = narrow

    def test_the_order_of_the_passages_in_the_input_changes_nothing(self):
        rng = random.Random(33)
        for _ in range(300):
            scores = random_scores(rng)
            shuffled = {}
            for query, passages in scores.items():
                copy = list(passages)
                rng.shuffle(copy)
                shuffled[query] = copy
            self.assertEqual(ranking_pairs(shuffled, MIN_MARGIN), ranking_pairs(scores, MIN_MARGIN))

    def test_the_hardest_pairs_are_the_smallest_kept_margins_of_each_query(self):
        rng = random.Random(45)
        for _ in range(300):
            scores = random_scores(rng)
            per_query = rng.randint(1, 4)
            chosen = practice_answer.hardest_pairs(scores, MIN_MARGIN, per_query)
            kept = ranking_pairs(scores, MIN_MARGIN)
            self.assertTrue(set(chosen) <= set(kept))
            for query in scores:
                mine = [pair for pair in chosen if pair[0] == query]
                available = sorted(pair[3] for pair in kept if pair[0] == query)
                self.assertEqual(len(mine), min(per_query, len(available)))
                self.assertEqual([pair[3] for pair in mine], available[:len(mine)], "the smallest margins, smallest first")


class WhatShipped(unittest.TestCase):
    """The evaluation that separates the two sets of pairs, on the lesson's own scores."""

    def test_three_of_the_thirteen_pairs_lie_inside_two_wobbles_and_no_kept_pair_does(self):
        every = ranking_pairs(SCORES, 0.0)
        kept = ranking_pairs(SCORES, MIN_MARGIN)
        shaky = [pair for pair in every if pair[3] < 2 * WOBBLE]
        self.assertEqual((len(every), len(kept), len(shaky)), (13, 10, 3))
        self.assertEqual([pair for pair in every if pair not in kept], shaky)
        self.assertGreaterEqual(min(pair[3] for pair in kept), 0.35, "the closest kept pair is 0.35 apart")

    def test_scoring_again_reverses_only_the_pairs_that_were_left_out(self):
        every = ranking_pairs(SCORES, 0.0)
        counts = reversals(SCORES, every, WOBBLE, random.Random(71), 1000)
        reversed_pairs = {(better, worse): count for (_, better, worse, _), count in zip(every, counts) if count}
        self.assertEqual(reversed_pairs, {("p2", "p4"): 208, ("p1", "p5"): 99, ("p6", "p8"): 209})
        kept = ranking_pairs(SCORES, MIN_MARGIN)
        self.assertEqual(sum(reversals(SCORES, kept, WOBBLE, random.Random(71), 1000)), 0, "in a thousand runs no kept pair comes out the other way")

    def test_what_shipped_holds_a_reversed_pair_in_four_runs_of_ten(self):
        every = ranking_pairs(SCORES, 0.0)
        rng = random.Random(71)
        rounds_hit = 0
        reversed_in_all = 0
        for _ in range(1000):
            counts = reversals(SCORES, every, WOBBLE, rng, 1)
            rounds_hit += any(counts)
            reversed_in_all += sum(counts)
        self.assertEqual((rounds_hit, reversed_in_all), (436, 516))

    def test_the_longer_list_supplies_most_pairs_until_they_are_limited(self):
        def share(pairs):
            return [len([pair for pair in pairs if pair[0] == query]) for query in SCORES]

        self.assertEqual(share(ranking_pairs(SCORES, 0.0)), [10, 3])
        self.assertEqual(share(ranking_pairs(SCORES, MIN_MARGIN)), [8, 2], "the margin does not change who supplies the pairs")
        self.assertEqual(share(practice_answer.hardest_pairs(SCORES, MIN_MARGIN, 3)), [3, 2])

    def test_about_a_tenth_of_random_pairs_lie_inside_two_wobbles(self):
        rng = random.Random(9)
        pairs = shaky = 0
        for _ in range(300):
            every = ranking_pairs(random_scores(rng), 0.0)
            pairs += len(every)
            shaky += sum(1 for pair in every if pair[3] < 2 * WOBBLE)
        self.assertEqual((pairs, shaky), (5455, 574))


if __name__ == "__main__":
    unittest.main()
