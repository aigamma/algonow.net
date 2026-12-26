"""Seeded property checks, and the measurement of what shipped.

The properties compare the lesson's functions with the same lists found
another way (lesson_support.py) on thousands of seeded random lists of
chunks. The measurement runs both ways on 500 simulated queries in which one
long document matches the words of every question, and pins what the lesson
page reports."""
import random
import unittest

from lesson_support import QUERIES, capped_another_way, filled_another_way, ids_of, random_scored, simulated_queries
from document_cap import practice_answer
from document_cap.solution import ANSWERS, CAP, K, SCORED, answering, count, top_capped, top_shipped


class Properties(unittest.TestCase):
    def test_random_lists_have_the_capped_list_that_the_pool_gives(self):
        rng = random.Random(6002)
        changed = short = 0
        for _ in range(4_000):
            scored = random_scored(rng)
            k, cap = rng.randint(0, 8), rng.randint(1, 4)
            chosen = top_capped(scored, k, cap)
            self.assertEqual(ids_of(chosen), capped_another_way(scored, k, cap), (scored, k, cap))
            self.assertLessEqual(len(chosen), k)
            for document in "abcd":
                self.assertLessEqual(count(chosen, document), cap)
            scores = [chunk["score"] for chunk in chosen]
            self.assertEqual(scores, sorted(scores, reverse=True), "the capped list is in order of score")
            shipped = top_shipped(scored, k)
            if all(count(shipped, document) <= cap for document in "abcd"):
                self.assertEqual(ids_of(chosen), ids_of(shipped), "when no document has more than its share of the best k, the rule changes nothing")
            else:
                changed += 1
            short += len(chosen) < min(k, len(scored))
        self.assertEqual([changed, short], [1_076, 682])

    def test_the_practice_answer_fills_every_place_there_are_chunks_for(self):
        rng = random.Random(6003)
        filled_in = 0
        for _ in range(4_000):
            scored = random_scored(rng)
            k, cap = rng.randint(0, 8), rng.randint(1, 4)
            chosen = practice_answer.top_capped(scored, k, cap)
            self.assertEqual(ids_of(chosen), filled_another_way(scored, k, cap), (scored, k, cap))
            self.assertEqual(len(chosen), min(k, len(scored)))
            strict = ids_of(top_capped(scored, k, cap))
            self.assertTrue(set(strict) <= set(ids_of(chosen)), "every chunk that the cap chose is still there")
            filled_in += len(chosen) > len(strict)
        self.assertEqual(filled_in, 611)


class Measurement(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.queries = simulated_queries()

    def measure(self, pick):
        """For one way of choosing: the answering chunks found and the queries whose whole answer is in the context, for each kind of query, and the places that the long document takes."""
        out = {"spread": [0, 0], "one document": [0, 0], "long": 0}
        for scored, answers, kind in self.queries:
            chosen = pick(scored)
            found = answering(chosen, answers)
            out[kind][0] += found
            out[kind][1] += found == len(answers)
            out["long"] += count(chosen, "long")
        return out

    def test_the_simulated_queries_are_500_and_seven_in_ten_have_an_answer_that_is_spread(self):
        self.assertEqual(QUERIES, {"seed": 6001, "queries": 500, "k": 5})
        kinds = [kind for scored, answers, kind in self.queries]
        self.assertEqual([len(self.queries), kinds.count("spread"), kinds.count("one document")], [500, 362, 138])
        self.assertEqual({len(scored) for scored, answers, kind in self.queries}, {25})
        self.assertEqual(sum(len(answers) for scored, answers, kind in self.queries if kind == "spread"), 724)
        self.assertEqual(sum(len(answers) for scored, answers, kind in self.queries if kind == "one document"), 414)
        self.assertEqual(self.queries, simulated_queries(), "the same seed gives the same queries")

    def test_as_shipped_the_long_document_takes_seven_places_in_ten(self):
        got = self.measure(lambda scored: top_shipped(scored, K))
        self.assertEqual(got, {"spread": [326, 72], "one document": [331, 68], "long": 1_818})
        self.assertEqual([round(100 * 1_818 / 2_500), round(100 * 326 / 724), round(100 * 331 / 414)], [73, 45, 80])

    def test_with_a_cap_of_two_an_answer_that_is_spread_is_found_more_often(self):
        got = self.measure(lambda scored: top_capped(scored, K, 2))
        self.assertEqual(got, {"spread": [494, 163], "one document": [177, 0], "long": 991})
        self.assertEqual([round(100 * 494 / 724), round(100 * 177 / 414)], [68, 43], "68 percent of the chunks of a spread answer, up from 45; 43 percent of a procedure in one document, down from 80")

    def test_a_procedure_of_three_chunks_in_one_document_never_fits_under_a_cap_of_two(self):
        table = []
        for cap in (1, 2, 3, 4):
            got = self.measure(lambda scored: top_capped(scored, K, cap))
            table.append((cap, got["spread"][0], got["spread"][1], got["one document"][0], got["one document"][1]))
        self.assertEqual(table, [(1, 565, 216, 105, 0), (2, 494, 163, 177, 0), (3, 408, 104, 243, 17), (4, 344, 72, 302, 47)])

    def test_in_all_the_two_ways_find_about_as_many_answering_chunks(self):
        shipped = self.measure(lambda scored: top_shipped(scored, K))
        capped = self.measure(lambda scored: top_capped(scored, K, 2))
        self.assertEqual([shipped["spread"][0] + shipped["one document"][0], capped["spread"][0] + capped["one document"][0]], [657, 671], "of 1,138 answering chunks: the cap moves the finds from one kind of question to the other")
        self.assertEqual([shipped["spread"][1] + shipped["one document"][1], capped["spread"][1] + capped["one document"][1]], [140, 163], "queries whose whole answer is in the context")

    def test_the_twelve_chunks_of_the_lesson_in_numbers(self):
        old, new = top_shipped(SCORED, K), top_capped(SCORED, K, CAP)
        self.assertEqual([count(old, "handbook"), answering(old, ANSWERS), count(new, "handbook"), answering(new, ANSWERS)], [4, 1, 2, 2])
        self.assertEqual([round(sum(chunk["score"] for chunk in old), 2), round(sum(chunk["score"] for chunk in new), 2)], [3.94, 3.78])
        self.assertEqual(len({chunk["document"] for chunk in old}), 2)


if __name__ == "__main__":
    unittest.main()
