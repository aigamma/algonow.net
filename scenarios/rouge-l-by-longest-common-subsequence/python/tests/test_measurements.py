"""Seeded property checks of the worked example, and the measurement of what
shipped: the words of the reference in a thousand random orders, scored by
word overlap and by ROUGE-L. Every number the lesson page quotes about them is
pinned here."""
import random
import unittest

from lesson_support import SHUFFLES, in_order, longest_by_recursion, longest_by_trying, random_words, shuffled_texts
from rouge_l import practice_answer
from rouge_l.solution import CANDIDATES, REFERENCE, f1, lcs_table, overlap, rouge_l, words

TEXTS = dict(CANDIDATES)


class Properties(unittest.TestCase):
    def test_the_last_entry_of_random_tables_is_found_by_trying_every_subsequence(self):
        rng = random.Random(4301)
        nonzero = 0
        for _ in range(400):
            first, second = random_words(rng), random_words(rng)
            longest = lcs_table(first, second)[-1][-1]
            self.assertEqual(longest, longest_by_trying(first, second), (first, second))
            self.assertEqual(longest, lcs_table(second, first)[-1][-1])
            nonzero += longest > 0
        self.assertGreater(nonzero, 250, "most of these pairs have something in common")

    def test_longer_random_lists_agree_with_the_recursion(self):
        rng = random.Random(4303)
        for _ in range(200):
            first = tuple(random_words(rng, most=40, letters="abcdefgh"))
            second = tuple(random_words(rng, most=40, letters="abcdefgh"))
            self.assertEqual(lcs_table(list(first), list(second))[-1][-1], longest_by_recursion(first, second))

    def test_an_entry_never_falls_along_a_row_or_down_a_column_and_rises_by_one_at_most(self):
        rng = random.Random(4304)
        for _ in range(200):
            first, second = random_words(rng, most=12), random_words(rng, most=12)
            table = lcs_table(first, second)
            self.assertEqual((len(table), {len(row) for row in table}), (len(first) + 1, {len(second) + 1}))
            self.assertTrue(all(value == 0 for value in table[0]) and all(row[0] == 0 for row in table))
            for i in range(1, len(first) + 1):
                for j in range(1, len(second) + 1):
                    self.assertIn(table[i][j] - table[i - 1][j], (0, 1))
                    self.assertIn(table[i][j] - table[i][j - 1], (0, 1))
                    self.assertLessEqual(table[i][j], min(i, j))

    def test_the_practice_answer_names_a_common_subsequence_of_the_full_length(self):
        rng = random.Random(4305)
        for _ in range(400):
            first, second = random_words(rng, most=14), random_words(rng, most=14)
            found = practice_answer.lcs_words(first, second)
            self.assertEqual(len(found), lcs_table(first, second)[-1][-1], (first, second))
            self.assertTrue(in_order(found, first) and in_order(found, second), (first, second, found))

    def test_words_in_the_same_order_are_never_more_than_words_in_any_order(self):
        rng = random.Random(4306)
        lower = 0
        for _ in range(500):
            ours = " ".join(random_words(rng, most=12))
            theirs = " ".join(random_words(rng, most=12))
            self.assertLessEqual(rouge_l(ours, theirs), overlap(ours, theirs) + 1e-12, (ours, theirs))
            lower += rouge_l(ours, theirs) < overlap(ours, theirs) - 1e-12
            if words(ours) and rouge_l(ours, theirs) == 1.0:
                self.assertEqual(words(ours), words(theirs), "full marks only for the same words in the same order")
        self.assertGreater(lower, 150, "and in many of these pairs they are fewer")


class WhatShipped(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.reference = words(REFERENCE)
        cls.texts = shuffled_texts(cls.reference)
        cls.scores = [rouge_l(text, REFERENCE) for text in cls.texts]

    def test_word_overlap_ranks_the_jumbled_summary_above_the_close_one(self):
        self.assertEqual((f"{overlap(TEXTS['jumbled'], REFERENCE):.2f}", f"{overlap(TEXTS['close'], REFERENCE):.2f}"), ("1.00", "0.80"))
        self.assertEqual((f"{rouge_l(TEXTS['jumbled'], REFERENCE):.2f}", f"{rouge_l(TEXTS['close'], REFERENCE):.2f}"), ("0.40", "0.80"))
        by_overlap = sorted(TEXTS, key=lambda name: -overlap(TEXTS[name], REFERENCE))
        by_rouge = sorted(TEXTS, key=lambda name: -rouge_l(TEXTS[name], REFERENCE))
        self.assertEqual((by_overlap[:2], by_rouge[-1]), (["jumbled", "swapped"], "jumbled"), "first by overlap, last by ROUGE-L")

    def test_a_thousand_shuffles_of_the_reference_all_get_full_marks_for_overlap(self):
        self.assertEqual((SHUFFLES, len(self.texts)), ({"seed": 4302, "count": 1000}, 1000))
        self.assertTrue(all(overlap(text, REFERENCE) == 1.0 for text in self.texts))
        self.assertEqual(sum(words(text) == self.reference for text in self.texts), 0, "none of them happens to be in the order of the reference")
        self.assertTrue(all(sorted(words(text)) == sorted(self.reference) for text in self.texts))

    def test_the_same_shuffles_average_047_on_rouge_l(self):
        self.assertEqual(f"{sum(self.scores) / len(self.scores):.2f}", "0.47")
        self.assertEqual((f"{min(self.scores):.2f}", f"{max(self.scores):.2f}"), ("0.30", "0.80"))
        self.assertEqual(sum(score < 0.6 for score in self.scores), 850)
        for text, score in zip(self.texts, self.scores):
            self.assertAlmostEqual(score, longest_by_trying(words(text), self.reference) / 10)

    def test_the_reference_read_backwards_scores_030(self):
        backwards = " ".join(reversed(self.reference))
        self.assertEqual((f"{overlap(backwards, REFERENCE):.2f}", f"{rouge_l(backwards, REFERENCE):.2f}"), ("1.00", "0.30"))
        self.assertEqual(practice_answer.lcs_words(words(backwards), self.reference), ["the", "of", "the"], "the word that is there twice keeps it from 0.10")

    def test_two_swapped_nouns_change_the_meaning_and_cost_no_more_than_two_other_words(self):
        self.assertEqual((f"{rouge_l(TEXTS['swapped'], REFERENCE):.2f}", f"{rouge_l(TEXTS['close'], REFERENCE):.2f}"), ("0.80", "0.80"))
        self.assertEqual(sorted(words(TEXTS["swapped"])), sorted(self.reference))
        self.assertNotEqual(words(TEXTS["swapped"]), self.reference)

    def test_a_short_summary_has_every_word_right_and_half_of_the_reference(self):
        ours = words(TEXTS["short"])
        matched = lcs_table(ours, self.reference)[-1][-1]
        self.assertEqual((matched / len(ours), matched / len(self.reference)), (1.0, 0.5), "precision 1, recall one half")
        self.assertAlmostEqual(rouge_l(TEXTS["short"], REFERENCE), f1(5, 5, 10))
        self.assertEqual(f"{f1(5, 5, 10):.2f}", "0.67")


if __name__ == "__main__":
    unittest.main()
