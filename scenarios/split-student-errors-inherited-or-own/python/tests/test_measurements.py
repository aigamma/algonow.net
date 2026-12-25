"""Property checks and measurements behind the lesson page.

Seeded random rows check what must always hold: every ticket has exactly one
of the five outcomes, the shares that shipped follow from the breakdown, and
a student that copies its teacher exactly has no errors of its own. The last
group measures what shipped: two students with nearly the same accuracy, one
that copies a teacher and one that never saw it, come apart at once in the
breakdown. Everything is seeded, so every expectation here is stable."""
import random
import unittest
from collections import Counter

from lesson_support import LABELS, copying_rows, independent_rows, named, random_rows
from error_breakdown import practice_answer
from error_breakdown.solution import ROWS, STUDENT, TEACHER, breakdown, share_right


class Properties(unittest.TestCase):
    def test_every_ticket_has_one_outcome_and_the_shares_follow_on_seeded_random_rows(self):
        rng = random.Random(1019)
        for _ in range(300):
            rows = random_rows(rng)
            counts, total = breakdown(rows), len(rows)
            self.assertEqual(counts, Counter(named(*row) for row in rows))
            self.assertEqual(sum(counts.values()), total)
            self.assertEqual((counts["right"] + counts["own"]) / total, share_right(rows, TEACHER))
            self.assertEqual((counts["right"] + counts["fixed"]) / total, share_right(rows, STUDENT))
            self.assertEqual(counts["right"] + counts["inherited"], sum(1 for _, teacher, student in rows if teacher == student))

    def test_a_student_that_copies_its_teacher_exactly_has_only_inherited_errors(self):
        rng = random.Random(1021)
        for _ in range(300):
            rows = [(label, teacher, teacher) for label, teacher, _ in random_rows(rng)]
            counts = breakdown(rows)
            self.assertEqual((counts["own"], counts["fixed"], counts["both wrong"]), (0, 0, 0))
            self.assertEqual(share_right(rows, STUDENT), share_right(rows, TEACHER))

    def test_other_names_for_the_labels_change_nothing(self):
        rng = random.Random(1031)
        other = {"billing": "x", "bug": "y", "access": "z"}
        for _ in range(300):
            rows = random_rows(rng)
            renamed = [(other[label], other[teacher], other[student]) for label, teacher, student in rows]
            self.assertEqual(breakdown(renamed), breakdown(rows))

    def test_the_breakdowns_of_the_labels_add_up_to_the_whole_on_seeded_random_rows(self):
        rng = random.Random(1033)
        for _ in range(300):
            rows = random_rows(rng)
            by_label = practice_answer.breakdown_by_label(rows)
            self.assertEqual({label: sum(counts.values()) for label, counts in by_label.items()}, dict(Counter(label for label, _, _ in rows)))
            together = Counter()
            for counts in by_label.values():
                together.update(counts)
            self.assertEqual(together, breakdown(rows))
            self.assertTrue(set(by_label) <= set(LABELS))


class WhatShipped(unittest.TestCase):
    """The evaluation that separates two numbers from a breakdown, on the lesson's rows and beyond."""

    def test_the_report_that_shipped_had_two_numbers(self):
        self.assertEqual((share_right(ROWS, TEACHER), share_right(ROWS, STUDENT)), (0.75, 0.7))
        self.assertEqual(round(100 * (share_right(ROWS, TEACHER) - share_right(ROWS, STUDENT))), 5)

    def test_half_of_the_errors_are_inherited_and_copying_better_can_cure_two(self):
        counts = breakdown(ROWS)
        self.assertEqual((counts["inherited"], counts["own"], counts["both wrong"], counts["fixed"]), (3, 2, 1, 1))
        self.assertEqual(counts["right"] + counts["own"], 15, "a perfect copy of the teacher gets 15 of 20 right: one more than the student")
        self.assertEqual(counts["inherited"] + counts["both wrong"], 4, "four errors sit where the teacher is wrong as well")

    def test_another_student_with_the_same_accuracy_and_no_inherited_error(self):
        other = []
        left = 6
        for label, teacher, _ in ROWS:
            if teacher != label:
                other.append((label, teacher, label))
            elif left:
                left -= 1
                other.append((label, teacher, "bug" if label == "access" else "access"))
            else:
                other.append((label, teacher, label))
        self.assertEqual((share_right(other, STUDENT), share_right(other, TEACHER)), (0.7, 0.75), "the report would have shown the same two numbers")
        self.assertEqual(dict(breakdown(other)), {"own": 6, "fixed": 5, "right": 9}, "and the breakdown gives the opposite advice")

    def test_a_student_that_copies_a_teacher_with_a_weak_spot(self):
        rows = copying_rows(random.Random(1009), 2000)
        counts = breakdown(rows)
        self.assertEqual(dict(counts), {"own": 84, "inherited": 490, "right": 1389, "fixed": 21, "both wrong": 16})
        self.assertEqual((round(100 * share_right(rows, TEACHER), 1), round(100 * share_right(rows, STUDENT), 1)), (73.7, 70.5))
        errors = counts["inherited"] + counts["own"] + counts["both wrong"]
        self.assertEqual((errors, round(100 * counts["inherited"] / errors, 1)), (590, 83.1), "83.1% of its errors are inherited")

    def test_a_student_that_never_saw_the_teacher(self):
        rows = independent_rows(random.Random(1013), 2000)
        counts = breakdown(rows)
        self.assertEqual(dict(counts), {"right": 1006, "own": 461, "fixed": 357, "inherited": 88, "both wrong": 88})
        self.assertEqual((round(100 * share_right(rows, TEACHER), 1), round(100 * share_right(rows, STUDENT), 1)), (73.4, 68.2))
        errors = counts["inherited"] + counts["own"] + counts["both wrong"]
        self.assertEqual((errors, round(100 * counts["inherited"] / errors, 1)), (637, 13.8), "13.8% of its errors coincide with the teacher's")

    def test_the_weak_spot_of_the_teacher_shows_in_one_label(self):
        by_label = practice_answer.breakdown_by_label(ROWS)
        self.assertEqual({label: counts["inherited"] for label, counts in by_label.items()}, {"billing": 0, "bug": 0, "access": 3})
        self.assertEqual(by_label["access"]["right"] + by_label["access"]["own"], 1, "the teacher gets one of the five access tickets right")


if __name__ == "__main__":
    unittest.main()
