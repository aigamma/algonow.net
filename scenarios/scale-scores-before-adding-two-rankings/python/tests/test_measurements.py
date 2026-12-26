"""Seeded property checks, and the measurement of what shipped.

The properties compare the sums of random lists with sums worked out another
way, in exact fractions. The measurements use simulated queries of two kinds
(lesson_support.simulated_queries): in the words of the documents, where the
keyword search is sure and the vector search guesses, and in other words,
where it is the other way round. They count how many of the three chunks that
answer a query are among the first five. The numbers on the lesson page are
the ones pinned here."""
import random
import unittest

from lesson_support import answers_found, order_of, random_lists, reciprocal_ranks, simulated_queries, sum_another_way
from score_fusion import practice_answer
from score_fusion.solution import ANSWERS, KEYWORD, TOP, VECTOR, WEIGHT, found, fused, fused_shipped, ranked


class Properties(unittest.TestCase):
    def test_random_lists_are_added_as_exact_fractions_add_them(self):
        rng = random.Random(5411)
        keyword_order = differing = with_equal_sums = 0
        for _ in range(2000):
            keyword, vector = random_lists(rng)
            weight = rng.choice([0.2, 0.3, 0.5, 0.7, 0.8])
            new, old = fused(keyword, vector, weight), fused_shipped(keyword, vector, weight)
            exact_new = sum_another_way([keyword, vector], [weight, 1 - weight])
            exact_old = sum_another_way([keyword, vector], [weight, 1 - weight], scale=False)
            self.assertEqual((sorted(new), sorted(old)), (sorted(exact_new), sorted(exact_old)))
            for name in new:
                self.assertAlmostEqual(new[name], float(exact_new[name]), places=12)
                self.assertAlmostEqual(old[name], float(exact_old[name]), places=9)
                self.assertTrue(0.0 <= new[name] <= 1.0, "a sum of scaled scores with weights that add up to 1 stays between 0 and 1")
            sums = sorted(exact_new.values())
            if all(later - earlier > 1e-9 for earlier, later in zip(sums, sums[1:])):
                self.assertEqual(ranked(new), order_of(exact_new))
            else:
                with_equal_sums += 1
            keyword_order += 1 if ranked(old)[:3] == ranked(keyword)[:3] else 0
            differing += 1 if ranked(old)[:3] != ranked(new)[:3] else 0
        self.assertEqual((keyword_order, differing, with_equal_sums), (1394, 1604, 620),
                         "runs in which the first three as shipped are the first three of the keyword list, runs in which the rule has other first three, and runs with two equal sums")

    def test_the_practice_answer_adds_one_to_four_random_lists_as_exact_fractions_do(self):
        rng = random.Random(5412)
        lists_in_all = 0
        for _ in range(1000):
            lists = [random_lists(rng)[0] if rng.random() < 0.5 else random_lists(rng)[1] for _ in range(rng.randint(1, 4))]
            weights = [round(rng.uniform(0.1, 1.0), 2) for _ in lists]
            got = practice_answer.fused_all(lists, weights)
            exact_sum = sum_another_way(lists, weights)
            self.assertEqual(sorted(got), sorted(exact_sum))
            for name in got:
                self.assertAlmostEqual(got[name], float(exact_sum[name]), places=12)
            lists_in_all += len(lists)
        self.assertEqual(lists_in_all, 2501)


class WhatShipped(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.queries = simulated_queries()

    def found(self, scores_of):
        return answers_found(self.queries, scores_of)

    def test_the_simulated_queries_are_600_of_two_kinds_with_twenty_chunks_from_each_search(self):
        self.assertEqual((len(self.queries), sum(1 for query in self.queries if query["in_the_words"])), (600, 300))
        self.assertEqual({(len(query["keyword"]), len(query["vector"]), len(query["answers"])) for query in self.queries}, {(20, 20, 3)})
        self.assertTrue(all(min(query["keyword"].values()) > 0.5 and max(query["vector"].values()) < 1 for query in self.queries))

    def test_each_search_alone_finds_the_answers_of_its_own_kind_of_query(self):
        self.assertEqual(self.found(lambda query: query["keyword"]), (961, 859), "the keyword search: 859 of 900 in the words of the documents, and 102 of 900 in other words")
        self.assertEqual(self.found(lambda query: query["vector"]), (1142, 242), "the vector search: 242 of 900, and all 900")

    def test_as_shipped_the_sum_finds_1004_of_1800_like_the_keyword_search(self):
        self.assertEqual(self.found(lambda query: fused_shipped(query["keyword"], query["vector"], 0.5)), (1004, 866))
        same = from_the_vector_list_only = 0
        for query in self.queries:
            top = ranked(fused_shipped(query["keyword"], query["vector"], 0.5))[:5]
            same += sum(1 for name in top if name in ranked(query["keyword"])[:5])
            from_the_vector_list_only += sum(1 for name in top if name not in query["keyword"])
        self.assertEqual((same, from_the_vector_list_only), (2775, 0), "2,775 of its 3,000 first-five chunks are the keyword search's own first five, and not one is a chunk that only the vector search found")

    def test_with_the_rule_it_finds_1483(self):
        self.assertEqual(self.found(lambda query: fused(query["keyword"], query["vector"], 0.5)), (1483, 726), "726 of 900 in the words of the documents, and 757 of 900 in other words")
        self.assertEqual([self.found(lambda query, weight=weight: fused(query["keyword"], query["vector"], weight))[0] for weight in (0.3, 0.4, 0.6, 0.7)], [1317, 1457, 1318, 1104])

    def test_a_small_weight_hides_the_scale_until_the_scale_changes(self):
        self.assertEqual(self.found(lambda query: fused_shipped(query["keyword"], query["vector"], 0.02))[0], 1453, "a weight of 0.02 on the scores as they come does nearly as well as the rule")
        double = lambda query: {name: score * 2 for name, score in query["keyword"].items()}
        self.assertEqual(self.found(lambda query: fused_shipped(double(query), query["vector"], 0.02))[0], 1289, "until every keyword score doubles, as it does when queries get longer")
        self.assertEqual(self.found(lambda query: fused(double(query), query["vector"], 0.5))[0], 1483, "the rule does not notice")

    def test_adding_the_places_in_the_two_lists_finds_944(self):
        self.assertEqual(self.found(lambda query: reciprocal_ranks(query["keyword"], query["vector"])), (944, 564),
                         "reciprocal rank fusion: a place says nothing of how far ahead a chunk is, and here one of the two lists is always guessing")

    def test_the_seven_chunks_of_the_lesson_in_numbers(self):
        old, new = fused_shipped(KEYWORD, VECTOR, WEIGHT), fused(KEYWORD, VECTOR, WEIGHT)
        self.assertEqual((found(ranked(old)[:TOP], ANSWERS), found(ranked(new)[:TOP], ANSWERS)), (1, 2))
        self.assertEqual((ranked(old)[:TOP], ranked(new)[:TOP]), (["c1", "c2", "c3"], ["c2", "c1", "c6"]))
        self.assertEqual(round(max(VECTOR.values()) * (1 - WEIGHT), 3), 0.415, "the most that the similarity can add as shipped, where two neighbors of the keyword list are more than a point apart")


if __name__ == "__main__":
    unittest.main()
