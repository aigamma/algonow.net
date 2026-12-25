"""Property checks and measurements behind the lesson page.

Seeded random batches of score pairs compare both losses with the same
arithmetic over exact fractions and check what must always hold (a shift of
the student's scores never changes the margin loss); the last group measures
what each loss prefers on the lesson's own four pairs. The random batches are
reproducible, so every expectation here is stable."""
import random
import unittest

from lesson_support import exact_margin_errors, exact_margin_mse, exact_score_mse, random_batch
from margin_loss import practice_answer
from margin_loss.solution import STUDENT_A, STUDENT_B, TEACHER, margin_mse, pairs_in_order, score_mse


class Properties(unittest.TestCase):
    def test_both_losses_match_exact_fractions_on_seeded_random_batches(self):
        rng = random.Random(15)
        for _ in range(300):
            teacher, student = random_batch(rng)
            self.assertAlmostEqual(score_mse(teacher, student), float(exact_score_mse(teacher, student)), places=12)
            self.assertAlmostEqual(margin_mse(teacher, student), float(exact_margin_mse(teacher, student)), places=12)
            self.assertAlmostEqual(margin_mse(teacher, teacher), 0.0, places=12)
            self.assertAlmostEqual(score_mse(student, student), 0.0, places=12)

    def test_a_shift_of_every_student_score_leaves_the_margin_loss_alone(self):
        rng = random.Random(27)
        for _ in range(300):
            teacher, student = random_batch(rng)
            shift = rng.choice([-3.0, 0.5, 5.0, 100.0])
            shifted = [(pos + shift, neg + shift) for pos, neg in student]
            self.assertAlmostEqual(margin_mse(teacher, shifted), margin_mse(teacher, student), places=9)
            self.assertEqual(pairs_in_order(shifted), pairs_in_order(student), "a shift cannot change an order")
            copy = [(pos + shift, neg + shift) for pos, neg in teacher]
            self.assertAlmostEqual(score_mse(teacher, copy), shift * shift, places=6, msg="a shifted copy of the teacher costs the shift squared")
            self.assertAlmostEqual(margin_mse(teacher, copy), 0.0, places=9)
            self.assertEqual(pairs_in_order(copy), pairs_in_order(teacher))

    def test_the_worst_pair_is_a_largest_error_on_seeded_random_batches(self):
        """Two errors that are equal on paper can differ in the last bit as
        floats, so the pair named is the first largest as stored, and a largest
        one in exact arithmetic."""
        rng = random.Random(39)
        paper_ties = 0
        for _ in range(300):
            teacher, student = random_batch(rng)
            number, error = practice_answer.worst_pair(teacher, student)
            stored = [((s_pos - s_neg) - (t_pos - t_neg)) ** 2 for (t_pos, t_neg), (s_pos, s_neg) in zip(teacher, student)]
            self.assertEqual(number, stored.index(max(stored)) + 1, "the first largest value as stored")
            exact = exact_margin_errors(teacher, student)
            self.assertEqual(exact[number - 1], max(exact), "and a largest one in exact arithmetic")
            self.assertAlmostEqual(error, float(max(exact)), places=12)
            paper_ties += number != exact.index(max(exact)) + 1
        self.assertGreater(paper_ties, 0, "the seeded batches include a tie on paper that floats break the other way")


class WhatEachLossPrefers(unittest.TestCase):
    """The evaluation that separates the two losses, on the lesson's own four pairs."""

    def test_the_loss_that_shipped_prefers_the_student_that_ranks_two_of_four(self):
        self.assertEqual((pairs_in_order(STUDENT_A), pairs_in_order(STUDENT_B)), (4, 2))
        self.assertLess(score_mse(TEACHER, STUDENT_B), score_mse(TEACHER, STUDENT_A))
        self.assertAlmostEqual(score_mse(TEACHER, STUDENT_A) / score_mse(TEACHER, STUDENT_B), 25 / 0.0375, places=6)

    def test_the_margin_loss_prefers_the_student_that_ranks_all_four(self):
        self.assertLess(margin_mse(TEACHER, STUDENT_A), margin_mse(TEACHER, STUDENT_B))
        self.assertLess(margin_mse(TEACHER, STUDENT_A), 1e-12)
        self.assertAlmostEqual(margin_mse(TEACHER, STUDENT_B), 0.15, places=12)

    def test_student_a_is_the_teacher_five_higher_and_pays_exactly_twenty_five(self):
        for (t_pos, t_neg), (s_pos, s_neg) in zip(TEACHER, STUDENT_A, strict=True):
            self.assertAlmostEqual(s_pos - t_pos, 5.0, places=12)
            self.assertAlmostEqual(s_neg - t_neg, 5.0, places=12)
        self.assertEqual(exact_score_mse(TEACHER, STUDENT_A), 25)
        self.assertEqual(exact_margin_mse(TEACHER, STUDENT_A), 0)

    def test_student_b_stays_close_to_every_score_and_loses_most_of_every_margin(self):
        for (t_pos, t_neg), (s_pos, s_neg) in zip(TEACHER, STUDENT_B, strict=True):
            self.assertLessEqual(abs(s_pos - t_pos), 0.3 + 1e-12)
            self.assertLessEqual(abs(s_neg - t_neg), 0.3 + 1e-12)
            self.assertLessEqual(s_pos - s_neg, (t_pos - t_neg) / 2 + 1e-12, "no margin is more than half the teacher's")
        self.assertEqual([round(pos - neg, 2) for pos, neg in STUDENT_B], [0.0, 0.1, 0.2, 0.0])
        self.assertEqual(exact_score_mse(TEACHER, STUDENT_B) * 10000, 375)
        self.assertEqual(exact_margin_mse(TEACHER, STUDENT_B) * 100, 15)

    def test_the_worst_pair_of_student_b_carries_most_of_its_loss(self):
        number, error = practice_answer.worst_pair(TEACHER, STUDENT_B)
        self.assertEqual(number, 1)
        self.assertAlmostEqual(error / (margin_mse(TEACHER, STUDENT_B) * len(TEACHER)), 0.6, places=12)


if __name__ == "__main__":
    unittest.main()
