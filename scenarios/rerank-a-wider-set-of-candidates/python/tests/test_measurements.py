"""Seeded property checks, and the measurement of what shipped.

The properties compare the lesson's rerank with a rerank written another way
(lesson_support.py) on seeded scores for 200 queries and 1,000 chunks. The
measurement counts, for seven widths, the answers that the first stage passes
on and the answers that are among the five after the rerank, against the
chunks that the slow scorer reads, and pins what the lesson page reports."""
import statistics
import unittest

from lesson_support import RUN, WIDTHS, best_another_way, rerank_another_way, scores
from wide_rerank.solution import KEEP, best, rerank


class Measurement(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.answers, cls.fast_scores, cls.slow_scores = scores()
        cls.ids = list(range(RUN["chunks"]))
        cls.fast = staticmethod(lambda query, chunk: cls.fast_scores[query][chunk])
        cls.slow = staticmethod(lambda query, chunk: cls.slow_scores[query][chunk])
        cls.kept = {wide: [rerank(query, cls.ids, wide, KEEP, cls.fast, cls.slow) for query in range(RUN["queries"])] for wide in WIDTHS}

    def test_the_scores_are_for_200_queries_and_1000_chunks(self):
        self.assertEqual(RUN, {"seed": 7801, "chunks": 1000, "queries": 200, "related": 12, "noise_fast": 0.55, "noise_slow": 0.12})
        self.assertEqual([len(self.answers), len(self.fast_scores[0]), len(self.slow_scores[0]), WIDTHS], [200, 1_000, 1_000, [5, 10, 20, 50, 100, 200, 1000]])
        self.assertEqual(scores()[0][:5], self.answers[:5], "the same seed gives the same scores")

    def test_every_rerank_is_the_one_that_taking_the_best_again_and_again_gives(self):
        for query in range(0, RUN["queries"], 5):
            for wide in (5, 20, 200):
                self.assertEqual(self.kept[wide][query], rerank_another_way(query, self.ids, wide, KEEP, self.fast, self.slow), (query, wide))
            self.assertEqual(best(query, self.ids, self.fast, 50), best_another_way(query, self.ids, self.fast, 50))

    def test_as_shipped_41_of_200_answers_are_among_the_five(self):
        shipped = [best(query, self.ids, self.fast, KEEP) for query in range(RUN["queries"])]
        places = sorted(best(query, self.ids, self.fast, RUN["chunks"]).index(answer) + 1 for query, answer in enumerate(self.answers))
        self.assertEqual([sum(1 for query, answer in enumerate(self.answers) if answer in shipped[query]), sum(1 for query, answer in enumerate(self.answers) if shipped[query][0] == answer)], [41, 19])
        self.assertEqual([statistics.median(places), places[-1], round(100 * 41 / 200, 1)], [29.0, 810, 20.5], "with the fast scorer the answer stands in place 29 for the middle query")

    def test_the_wider_the_first_stage_the_more_answers_are_among_the_five(self):
        found = [sum(1 for query, answer in enumerate(self.answers) if answer in self.kept[wide][query][0]) for wide in WIDTHS]
        first = [sum(1 for query, answer in enumerate(self.answers) if self.kept[wide][query][0][0] == answer) for wide in WIDTHS]
        self.assertEqual([found, first], [[41, 61, 78, 124, 150, 175, 200], [41, 61, 78, 124, 149, 174, 196]])
        self.assertEqual([round(100 * count / 200, 1) for count in found], [20.5, 30.5, 39.0, 62.0, 75.0, 87.5, 100.0])

    def test_the_rerank_keeps_every_answer_that_the_first_stage_passes_on(self):
        for wide in WIDTHS:
            passed = [answer in best(query, self.ids, self.fast, wide) for query, answer in enumerate(self.answers)]
            kept = [answer in self.kept[wide][query][0] for query, answer in enumerate(self.answers)]
            self.assertEqual(kept, passed, f"at a width of {wide}")

    def test_the_slow_scorer_reads_as_many_chunks_as_the_width(self):
        self.assertEqual([sum(reads for kept, reads in self.kept[wide]) for wide in WIDTHS], [1_000, 2_000, 4_000, 10_000, 20_000, 40_000, 200_000])
        self.assertEqual([round(150 / 100, 2), round(200 / 1000, 2)], [1.5, 0.2], "a hundred reads for each query find 150 answers; a thousand find 200")

    def test_the_four_queries_of_the_lesson_in_numbers(self):
        from wide_rerank.solution import CHUNKS, QUERIES, cheap, slow
        ids = [chunk for chunk, text in CHUNKS]
        self.assertEqual([[sum(1 for query, answer in QUERIES if answer in rerank(query, ids, wide, KEEP, cheap, slow)[0]) for wide in (5, 10, 16)], [4 * wide for wide in (5, 10, 16)]], [[2, 3, 4], [20, 40, 64]])


if __name__ == "__main__":
    unittest.main()
