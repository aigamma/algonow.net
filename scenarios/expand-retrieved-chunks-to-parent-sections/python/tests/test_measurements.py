"""Property checks and measurements behind the lesson page.

Seeded random help centers check what must always hold: every section of the
best hits is named once and in the order of its best hit, the sections hold
every hit and at least as much of the answer as the hits alone, and the order
in which the retriever returns its hits changes nothing. The last group
measures what shipped. Everything is seeded, so every expectation here is
stable."""
import random
import unittest

from lesson_support import by_total, grouped, held_share, random_case
from parent_retrieval import practice_answer
from parent_retrieval.solution import ANSWER, HITS, SECTIONS, TOP_K, best_hits, measure, parent_sections, sentences_only, whole_sections


class Properties(unittest.TestCase):
    def test_the_sections_match_an_independent_grouping_on_seeded_random_help_centers(self):
        rng = random.Random(503)
        for _ in range(300):
            sections, hits, _ = random_case(rng)
            k = rng.randint(1, 6)
            found = parent_sections(hits, k)
            self.assertEqual(list(found.items()), grouped(hits, k))
            ranks = sorted(rank for section in found.values() for rank in section)
            self.assertEqual(ranks, list(range(1, min(k, len(hits)) + 1)), "every one of the best hits points at exactly one section")
            firsts = [section[0] for section in found.values()]
            self.assertEqual(firsts, sorted(firsts), "in the order of their best hit")

    def test_the_sections_hold_every_hit_and_never_less_of_the_answer(self):
        rng = random.Random(509)
        for _ in range(300):
            sections, hits, answer = random_case(rng)
            k = rng.randint(1, 6)
            alone = sentences_only(hits, sections, k)
            whole = whole_sections(hits, sections, k)
            self.assertEqual(len(whole), len(set(whole)), "no sentence twice")
            self.assertTrue(all(sentence in whole for sentence in alone))
            self.assertGreaterEqual(held_share(whole, sections, answer), held_share(alone, sections, answer))
            self.assertGreaterEqual(measure(whole, sections, answer)[0], measure(alone, sections, answer)[0])
            self.assertEqual(whole, [sentence for name in parent_sections(hits, k) for sentence in sections[name]])

    def test_the_order_in_which_the_hits_arrive_changes_nothing(self):
        rng = random.Random(521)
        for _ in range(300):
            sections, hits, _ = random_case(rng)
            k = rng.randint(1, 6)
            moved = hits[:]
            rng.shuffle(moved)
            self.assertEqual(best_hits(moved, k), best_hits(hits, k))
            self.assertEqual(list(parent_sections(moved, k).items()), list(parent_sections(hits, k).items()))
            self.assertEqual(practice_answer.sections_by_total(moved, k), practice_answer.sections_by_total(hits, k))

    def test_the_order_by_total_matches_an_independent_one_on_seeded_random_help_centers(self):
        rng = random.Random(523)
        for _ in range(300):
            _, hits, _ = random_case(rng)
            k = rng.randint(1, 6)
            order = practice_answer.sections_by_total(hits, k)
            self.assertEqual(order, by_total(hits, k))
            self.assertEqual(sorted(order), sorted(parent_sections(hits, k)), "the same sections as by best hit")


class WhatShipped(unittest.TestCase):
    """The evaluation that separates the two contexts, on the lesson's own help center and beyond."""

    def test_the_four_sentences_hold_two_of_the_four_steps_and_the_sections_all_four(self):
        self.assertEqual(measure(sentences_only(HITS, SECTIONS, TOP_K), SECTIONS, ANSWER), (36, 2))
        self.assertEqual(measure(whole_sections(HITS, SECTIONS, TOP_K), SECTIONS, ANSWER), (89, 4))

    def test_the_two_steps_that_what_shipped_left_out(self):
        shipped = sentences_only(HITS, SECTIONS, TOP_K)
        missing = [sentence for sentence in SECTIONS[ANSWER] if sentence not in shipped]
        self.assertEqual(missing, ["Enter the email address of your account.", "Open the link in the email within 15 minutes."])

    def test_on_seeded_random_help_centers_the_sections_hold_most_of_the_answer(self):
        rng = random.Random(503)
        alone, whole = [], []
        for _ in range(300):
            sections, hits, answer = random_case(rng)
            alone.append(held_share(sentences_only(hits, sections, 4), sections, answer))
            whole.append(held_share(whole_sections(hits, sections, 4), sections, answer))
        self.assertEqual((round(100 * sum(alone) / 300, 1), round(100 * sum(whole) / 300, 1)), (48.6, 91.7))
        self.assertEqual((sum(1 for share in alone if share == 1), sum(1 for share in whole if share == 1)), (23, 275), "the whole answer: 23 times against 275")
        self.assertEqual(sum(1 for share in whole if share == 0), 25, "in the other 25 no hit points at the right section")

    def test_the_sections_cost_almost_three_times_the_words(self):
        rng = random.Random(503)
        alone = whole = 0
        for _ in range(300):
            sections, hits, answer = random_case(rng)
            alone += measure(sentences_only(hits, sections, 4), sections, answer)[0]
            whole += measure(whole_sections(hits, sections, 4), sections, answer)[0]
        self.assertEqual((alone, whole, round(whole / alone, 2)), (3600, 10173, 2.83))
        self.assertEqual(round(89 / 36, 2), 2.47, "and two and a half times on the lesson's own help center")

    def test_ordering_by_total_is_not_always_the_better_rule(self):
        self.assertEqual((list(parent_sections(HITS, TOP_K)).index(ANSWER), practice_answer.sections_by_total(HITS, TOP_K).index(ANSWER)), (1, 0), "on the lesson it moves the answer to the front")
        rng = random.Random(503)
        by_best = by_sum = 0
        for _ in range(300):
            _, hits, answer = random_case(rng)
            by_best += list(parent_sections(hits, 4))[0] == answer
            by_sum += practice_answer.sections_by_total(hits, 4)[0] == answer
        self.assertEqual((by_best, by_sum), (231, 212), "over three hundred help centers the answer comes first more often by best hit")


if __name__ == "__main__":
    unittest.main()
