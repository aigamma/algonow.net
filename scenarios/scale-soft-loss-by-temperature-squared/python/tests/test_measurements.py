"""Property checks and measurements behind the lesson page.

Seeded random logits check what must always hold: the measured slopes agree
with the textbook formulas, the soft loss is never negative and is zero only
for a student that matches its teacher, and with the factor the soft loss
settles at a fixed value as the temperature grows. The last group measures
what shipped: how the teacher's share of the pull changes with the
temperature, with and without the factor. Everything is seeded, so every
expectation here is stable."""
import random
import unittest

from lesson_support import divergence, hard_slopes, high_temperature_limit, near_pair, random_logits, soft_slopes
from soft_loss_scale import practice_answer
from soft_loss_scale.solution import ALPHA, LABEL, STUDENT, TEACHER, hard_loss, pull, pulls, slopes, soft_loss


def mean(values):
    return sum(values) / len(values)


class Properties(unittest.TestCase):
    def test_the_measured_slopes_match_the_formulas_on_seeded_random_logits(self):
        rng = random.Random(401)
        worst = 0.0
        for _ in range(300):
            classes = rng.randint(3, 8)
            student, teacher = random_logits(rng, classes), random_logits(rng, classes)
            temperature, label = rng.choice([1, 2, 4, 8]), rng.randrange(classes)
            for measured, formula in zip(slopes(lambda logits: soft_loss(logits, teacher, temperature), student), soft_slopes(student, teacher, temperature)):
                worst = max(worst, abs(measured - formula))
            for measured, formula in zip(slopes(lambda logits: hard_loss(logits, label), student), hard_slopes(student, label)):
                worst = max(worst, abs(measured - formula))
        self.assertLess(worst, 1e-7, "nudging by a millionth measures every slope to better than a ten millionth")

    def test_the_soft_loss_is_never_negative_and_zero_only_for_a_matching_student(self):
        rng = random.Random(403)
        for _ in range(300):
            classes = rng.randint(3, 8)
            student, teacher = random_logits(rng, classes), random_logits(rng, classes)
            temperature = rng.choice([1, 2, 4, 8])
            loss = soft_loss(student, teacher, temperature)
            self.assertAlmostEqual(loss, divergence(student, teacher, temperature), places=11)
            self.assertGreaterEqual(loss, 0.0)
            self.assertEqual(soft_loss(teacher, teacher, temperature), 0.0)
            shift = rng.uniform(-5, 5)
            self.assertAlmostEqual(soft_loss([value + shift for value in student], teacher, temperature), loss, places=11)
            if student != teacher:
                self.assertGreater(loss, 0.0)

    def test_with_the_factor_the_soft_loss_settles_as_the_temperature_grows(self):
        rng = random.Random(409)
        for _ in range(300):
            classes = rng.randint(3, 8)
            student, teacher = random_logits(rng, classes), random_logits(rng, classes)
            limit = high_temperature_limit(student, teacher)
            self.assertAlmostEqual(1000 * 1000 * soft_loss(student, teacher, 1000) / limit, 1.0, delta=0.02)
            self.assertLess(soft_loss(student, teacher, 1000), 1e-4, "without the factor it goes to nothing")

    def test_the_batch_loss_is_the_mean_of_its_examples_on_seeded_random_batches(self):
        rng = random.Random(411)
        for _ in range(300):
            classes, size, temperature = rng.randint(3, 8), rng.randint(1, 6), rng.choice([1, 2, 4, 8])
            students = [random_logits(rng, classes) for _ in range(size)]
            teachers = [random_logits(rng, classes) for _ in range(size)]
            each = [temperature * temperature * divergence(student, teacher, temperature) for student, teacher in zip(students, teachers)]
            batch = practice_answer.batch_soft_loss(students, teachers, temperature)
            self.assertAlmostEqual(batch, mean(each), places=9)
            self.assertTrue(min(each) - 1e-9 <= batch <= max(each) + 1e-9, "a mean lies between its smallest and largest example")


class WhatShipped(unittest.TestCase):
    """The evaluation that separates the two losses, on the lesson's own ticket and beyond."""

    def share(self, student, teacher, label, temperature, squared):
        from_label, from_teacher = pulls(student, teacher, label, temperature, ALPHA, temperature * temperature if squared else 1)
        return from_teacher / (from_label + from_teacher)

    def test_as_shipped_the_teacher_supplies_under_five_percent_of_the_pull_at_temperature_four(self):
        shares = [100 * self.share(STUDENT, TEACHER, LABEL, temperature, False) for temperature in (1, 2, 4, 8)]
        self.assertEqual([round(value, 1) for value in shares], [41.9, 17.0, 4.8, 1.2])

    def test_with_the_factor_the_teacher_keeps_its_share(self):
        shares = [100 * self.share(STUDENT, TEACHER, LABEL, temperature, True) for temperature in (1, 2, 4, 8)]
        self.assertEqual([round(value, 1) for value in shares], [41.9, 44.9, 44.7, 43.6])
        self.assertLess(max(shares) - min(shares), 3.1, "within three points over temperatures 1 to 8")

    def test_the_pull_of_the_soft_loss_falls_about_as_one_over_the_temperature_squared(self):
        at_one = pull(lambda logits: soft_loss(logits, TEACHER, 1), STUDENT)
        weaker = [at_one / pull(lambda logits: soft_loss(logits, TEACHER, temperature), STUDENT) for temperature in (2, 4, 8)]
        self.assertEqual([round(value, 1) for value in weaker], [3.5, 14.3, 59.9], "against 4, 16, and 64")

    def test_on_seeded_noisy_copies_the_teacher_fades_without_the_factor(self):
        rng = random.Random(419)
        at_one, shipped, scaled = [], {2: [], 4: [], 8: []}, {2: [], 4: [], 8: []}
        for _ in range(300):
            student, teacher, label = near_pair(rng, 4)
            at_one.append(self.share(student, teacher, label, 1, False))
            for temperature in (2, 4, 8):
                shipped[temperature].append(self.share(student, teacher, label, temperature, False))
                scaled[temperature].append(self.share(student, teacher, label, temperature, True))
        self.assertEqual(round(100 * mean(at_one), 1), 36.2)
        self.assertEqual([round(100 * mean(shipped[temperature]), 1) for temperature in (2, 4, 8)], [23.3, 11.3, 4.5])
        self.assertEqual([round(100 * mean(scaled[temperature]), 1) for temperature in (2, 4, 8)], [48.3, 52.6, 54.1],
                         "with the factor the share does not fall; it rises, because a softened teacher shows more of what the student gets wrong")

    def test_a_mean_over_every_entry_is_too_small_by_the_number_of_classes(self):
        students, teachers = practice_answer.STUDENTS, practice_answer.TEACHERS
        batch = practice_answer.batch_soft_loss(students, teachers, 4)
        entries = sum(len(student) for student in students)
        per_entry = 16 * sum(divergence(student, teacher, 4) for student, teacher in zip(students, teachers)) / entries
        self.assertEqual((round(batch, 4), round(per_entry, 4), entries), (0.6185, 0.1546, 12))
        self.assertAlmostEqual(batch / per_entry, 4.0, places=9)


if __name__ == "__main__":
    unittest.main()
