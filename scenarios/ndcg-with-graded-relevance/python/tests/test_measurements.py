"""Property checks and measurements behind the lesson page.

Seeded random pools of judged pages and rankings check what must always
hold: the score lies between 0 and 1, it equals a score whose best possible
ranking was found by trying every order, moving a better page above a worse
one never lowers it, and the practice answer is the score of the ranking
without the pages nobody judged. The last group measures what shipped: what
MRR cannot see, and the choices that change what nDCG says. Everything is
seeded, so every expectation here is stable."""
import math
import random
import unittest

from lesson_support import random_case, score_by_trying
from graded_ranking import practice_answer
from graded_ranking.solution import K, QUERIES, dcg, mean, ndcg, reciprocal_rank


def means(score):
    return (round(mean([score(old, judged) for _, judged, old, _ in QUERIES]), 4), round(mean([score(new, judged) for _, judged, _, new in QUERIES]), 4))


class Properties(unittest.TestCase):
    def test_the_score_is_between_zero_and_one_and_equals_the_one_found_by_trying_every_order(self):
        rng = random.Random(1801)
        perfect = 0
        for _ in range(300):
            pool, ranking = random_case(rng)
            k = rng.randint(1, 6)
            score = ndcg(ranking, pool, k)
            self.assertTrue(-1e-12 <= score <= 1 + 1e-12)
            self.assertTrue(math.isclose(score, score_by_trying(ranking, pool, k), rel_tol=1e-9, abs_tol=1e-12), (pool, ranking, k))
            perfect += math.isclose(score, 1.0)
        self.assertEqual(perfect, 32)

    def test_moving_a_better_page_above_a_worse_one_never_lowers_the_score(self):
        rng = random.Random(1811)
        raised = 0
        for _ in range(300):
            pool, ranking = random_case(rng)
            k = rng.randint(2, 6)
            first, second = sorted(rng.sample(range(len(ranking)), 2))
            if pool.get(ranking[first], 0) >= pool.get(ranking[second], 0):
                continue
            swapped = list(ranking)
            swapped[first], swapped[second] = swapped[second], swapped[first]
            self.assertGreaterEqual(ndcg(swapped, pool, k), ndcg(ranking, pool, k) - 1e-12)
            raised += ndcg(swapped, pool, k) > ndcg(ranking, pool, k) + 1e-12
        self.assertGreater(raised, 40)

    def test_what_shipped_is_one_over_the_rank_of_the_first_page_with_a_grade(self):
        rng = random.Random(1823)
        for _ in range(300):
            pool, ranking = random_case(rng)
            ranks = [rank for rank, page in enumerate(ranking, start=1) if pool.get(page, 0) >= 1]
            self.assertEqual(reciprocal_rank(ranking, pool), 1 / ranks[0] if ranks else 0.0)

    def test_the_practice_answer_is_the_score_of_the_ranking_without_the_pages_nobody_judged(self):
        rng = random.Random(1831)
        changed = 0
        for _ in range(300):
            pool, ranking = random_case(rng)
            k = rng.randint(1, 6)
            score = practice_answer.ndcg_judged_only(ranking, pool, k)
            self.assertTrue(math.isclose(score, score_by_trying([page for page in ranking if page in pool], pool, k), rel_tol=1e-9, abs_tol=1e-12))
            self.assertGreaterEqual(score, ndcg(ranking, pool, k) - 1e-12)
            changed += score > ndcg(ranking, pool, k) + 1e-12
        self.assertGreater(changed, 50, "the pages nobody judged do cost the worked example something")


class WhatShipped(unittest.TestCase):
    """The evaluation that separates the first result with any grade from all results weighed by grade and rank."""

    def test_the_two_metrics_point_in_opposite_directions(self):
        self.assertEqual(means(reciprocal_rank), (0.8125, 1.0))
        self.assertEqual(means(lambda ranking, judged: ndcg(ranking, judged, K)), (0.8171, 0.6765))

    def test_what_shipped_cannot_tell_a_page_that_answers_from_one_that_relates(self):
        _, judged, _, new = QUERIES[0]
        answer_first = ["a", "c", "d", "b", "e"]
        self.assertEqual((reciprocal_rank(new, judged), reciprocal_rank(answer_first, judged)), (1.0, 1.0), "the same for both rankings")
        self.assertEqual((round(ndcg(new, judged, K), 4), round(ndcg(answer_first, judged, K), 4)), (0.7076, 0.9832))

    def test_what_shipped_does_not_look_past_the_first_page_with_a_grade(self):
        _, judged, _, _ = QUERIES[2]
        self.assertEqual(reciprocal_rank(["c", "d", "e", "f", "x"], judged), reciprocal_rank(["c", "a", "b", "d", "e"], judged))
        self.assertLess(ndcg(["c", "d", "e", "f", "x"], judged, K), ndcg(["c", "a", "b", "d", "e"], judged, K))

    def test_the_gap_is_widest_at_the_top_of_the_ranking(self):
        self.assertEqual([means(lambda ranking, judged, k=k: ndcg(ranking, judged, k)) for k in (1, 3, 5)], [(0.75, 0.3333), (0.6875, 0.4556), (0.8171, 0.6765)])

    def test_three_results_of_the_new_ranker_were_never_judged_and_it_is_behind_even_without_them(self):
        self.assertEqual(sum(1 for _, judged, _, new in QUERIES for page in new if page not in judged), 3)
        self.assertEqual(means(lambda ranking, judged: practice_answer.ndcg_judged_only(ranking, judged, K)), (0.8171, 0.7422))

    def test_a_best_ranking_made_from_the_results_alone_flatters_a_ranker_that_finds_little(self):
        def from_own_results(ranking, judged):
            grades = [judged.get(page, 0) for page in ranking[:K]]
            return dcg(grades) / dcg(sorted(grades, reverse=True))

        self.assertEqual(means(from_own_results), (0.8473, 0.6765))
        _, judged, _, _ = QUERIES[0]
        only_related = ["b", "d", "e"]
        self.assertEqual((from_own_results(only_related, judged), round(ndcg(only_related, judged, K), 4)), (1.0, 0.2421), "one related page and nothing else looks perfect against itself")

    def test_gains_that_grow_in_a_straight_line_halve_the_gap(self):
        def linear(ranking, judged):
            def total(grades):
                return sum(grade / math.log2(rank + 1) for rank, grade in enumerate(grades, start=1))
            return total([judged.get(page, 0) for page in ranking[:K]]) / total(sorted(judged.values(), reverse=True)[:K])

        self.assertEqual(means(linear), (0.8075, 0.7503))


if __name__ == "__main__":
    unittest.main()
