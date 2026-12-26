"""Seeded property checks, and the measurement of what shipped.

The properties compare the functions with the same selection written another
way, on random scores with many ties. The measurements use simulated
questions against an index of 200 chunks (lesson_support.simulated_questions),
of which it is known whether the index covers a question and which chunks are
about it: the numbers on the lesson page are the ones pinned here."""
import random
import unittest

from lesson_support import RUN, best_first, random_scores, reaching_the_floor, simulated_questions
from relevance_floor import practice_answer
from relevance_floor.solution import FLOOR, K, QUESTIONS, ranked, top_k, top_k_shipped


def names(hits):
    return [chunk for chunk, score in hits]


class Properties(unittest.TestCase):
    def test_random_scores_are_ranked_highest_first_with_ties_in_the_order_of_names(self):
        rng = random.Random(4811)
        with_ties = 0
        for _ in range(2000):
            scores = random_scores(rng)
            order = ranked(scores)
            self.assertEqual(order, best_first(scores))
            self.assertEqual(sorted(names(order)), sorted(scores))
            for (one, high), (other, low) in zip(order, order[1:]):
                self.assertTrue(high > low or (high == low and one < other))
            with_ties += 1 if len(set(scores.values())) < len(scores) else 0
        self.assertEqual(with_ties, 1258, "the runs in which at least two chunks had the same score")

    def test_random_selections_equal_the_one_that_filters_first_and_sorts_afterwards(self):
        rng = random.Random(4812)
        empty, full = 0, 0
        for _ in range(3000):
            scores, k, floor = random_scores(rng), rng.randint(0, 8), rng.choice([0.0, 0.2, 0.35, 0.5, 0.8, 1.0, 1.1])
            hits = top_k(scores, k, floor)
            self.assertEqual(hits, reaching_the_floor(scores, k, floor))
            self.assertLessEqual(len(hits), k)
            self.assertTrue(all(score >= floor for chunk, score in hits))
            self.assertEqual(hits, top_k_shipped(scores, k)[:len(hits)], "the start of what shipped")
            if len(hits) < k:
                self.assertEqual(len(hits), sum(score >= floor for score in scores.values()), "fewer than k only when no more chunks reach the floor")
            empty += 1 if not hits else 0
            full += 1 if k and len(hits) == k else 0
        self.assertEqual((empty, full), (1277, 887), "selections with no chunk, and selections with all k")

    def test_random_selections_as_shipped_are_the_first_k_of_the_ranking(self):
        rng = random.Random(4813)
        below = 0
        for _ in range(2000):
            scores, k = random_scores(rng), rng.randint(0, 8)
            old = top_k_shipped(scores, k)
            self.assertEqual(old, best_first(scores)[:k])
            self.assertEqual(len(old), min(k, len(scores)), "as shipped a question gets k chunks whenever the index has that many")
            self.assertEqual(old, top_k(scores, k, 0.0))
            below += sum(score < FLOOR for chunk, score in old)
        self.assertEqual(below, 1080, "chunks below the floor that the shipped version handed over")

    def test_the_practice_answer_equals_the_selection_with_both_bars(self):
        rng = random.Random(4814)
        cut = 0
        for _ in range(3000):
            scores, k = random_scores(rng), rng.randint(0, 8)
            floor, ratio = rng.choice([0.0, 0.2, 0.35, 0.5]), rng.choice([0.0, 0.5, 0.8, 0.9, 1.0])
            hits = practice_answer.top_k_close(scores, k, floor, ratio)
            self.assertEqual(hits, reaching_the_floor(scores, k, floor, ratio))
            before = top_k(scores, k, floor)
            self.assertEqual(hits, before[:len(hits)])
            cut += len(before) - len(hits)
        self.assertEqual(cut, 2676, "chunks that reached the floor and were cut for being far below the best one")


class WhatShipped(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.questions = simulated_questions()
        cls.covered = [question for question in cls.questions if question["relevant"]]
        cls.uncovered = [question for question in cls.questions if not question["relevant"]]

    def measured(self, pick):
        """For one way of picking chunks: the uncovered questions that get
        context all the same, the covered questions that get no chunk that
        is about them, how many of those get no chunk at all, the relevant
        chunks found, and the chunks of noise handed over."""
        context_anyway = sum(1 for question in self.uncovered if pick(question["scores"]))
        missed, to_person, found, noise = 0, 0, 0, 0
        for question in self.questions:
            hits = names(pick(question["scores"]))
            about = sum(chunk in question["relevant"] for chunk in hits)
            found += about
            noise += len(hits) - about
            if question["relevant"] and not about:
                missed += 1
                to_person += 1 if not hits else 0
        return context_anyway, missed, to_person, found, noise

    def test_the_simulated_index_has_200_chunks_and_5000_questions_of_which_1505_are_not_covered(self):
        self.assertEqual((len(self.questions), len(self.covered), len(self.uncovered), RUN["index"]), (5000, 3495, 1505, 200))
        self.assertTrue(all(len(question["scores"]) == 200 for question in self.questions))
        self.assertEqual(sum(len(question["relevant"]) for question in self.covered), 7021, "chunks that are about a question, one to three for each covered question")

    def test_as_shipped_every_question_that_is_not_covered_gets_three_chunks_of_noise(self):
        context_anyway, missed, to_person, found, noise = self.measured(lambda scores: top_k_shipped(scores, K))
        self.assertEqual((context_anyway, to_person), (1505, 0), "all of them, and no question ever goes to a person")
        self.assertEqual((found, noise, missed), (6854, 8146, 17))
        self.assertEqual(f"{noise / 5000:.2f}", "1.63", "chunks of noise for a question, on average")

    def test_a_floor_of_045_stops_all_but_13_and_sends_104_covered_questions_to_a_person(self):
        context_anyway, missed, to_person, found, noise = self.measured(lambda scores: top_k(scores, K, 0.45))
        self.assertEqual((context_anyway, missed, to_person, found, noise), (13, 106, 104, 6351, 39))
        self.assertEqual((f"{context_anyway / 1505:.1%}", f"{to_person / 3495:.1%}"), ("0.9%", "3.0%"))

    def test_the_floor_that_suits_six_chunks_stops_one_question_in_five_among_200(self):
        context_anyway, missed, to_person, found, noise = self.measured(lambda scores: top_k(scores, K, FLOOR))
        self.assertEqual((context_anyway, f"{1 - context_anyway / 1505:.1%}", noise), (1196, "20.5%", 4631))
        best = [max(score for chunk, score in question["scores"].items() if chunk not in question["relevant"]) for question in self.questions]
        self.assertEqual((f"{sum(best) / len(best):.2f}", f"{sum(score >= FLOOR for score in best) / len(best):.1%}"), ("0.37", "79.3%"),
                         "the best of about 200 chunks of noise, on average, and how often it reaches 0.35")

    def test_every_floor_trades_questions_answered_from_noise_against_questions_sent_away(self):
        rows = []
        for floor in (0.30, 0.35, 0.40, 0.45, 0.50, 0.55):
            context_anyway, missed, to_person, found, noise = self.measured(lambda scores, floor=floor: top_k(scores, K, floor))
            rows.append((floor, context_anyway, to_person))
        self.assertEqual(rows, [(0.30, 1505, 0), (0.35, 1196, 3), (0.40, 233, 40), (0.45, 13, 104), (0.50, 3, 232), (0.55, 0, 455)],
                         "the floor, the uncovered questions that still get context, and the covered questions that go to a person")

    def test_a_cut_relative_to_the_best_chunk_alone_cannot_say_no(self):
        context_anyway, missed, to_person, found, noise = self.measured(lambda scores: practice_answer.top_k_close(scores, K, 0.0, 0.8))
        self.assertEqual((context_anyway, to_person), (1505, 0), "the best chunk always passes, so every uncovered question still gets context")
        both, _, sent, _, _ = self.measured(lambda scores: practice_answer.top_k_close(scores, K, 0.45, 0.8))
        self.assertEqual((both, sent), (13, 104), "with the floor as well, it is the floor that says no")

    def test_the_four_questions_of_the_lesson_in_numbers(self):
        old = [top_k_shipped(question["scores"], K) for question in QUESTIONS]
        hits = [top_k(question["scores"], K, FLOOR) for question in QUESTIONS]
        self.assertEqual((sum(len(result) for result in old), sum(len(result) for result in hits), sum(score < FLOOR for result in old for chunk, score in result),
                          sum(1 for result in hits if not result)), (12, 7, 5, 1))


if __name__ == "__main__":
    unittest.main()
