"""Seeded checks and the measurement of what shipped.

4,000 seeded replies of two made-up models (lesson_support.py): a terse one
that is right in 7 of 10 replies, and a wordy one that is right in 6 of 10 and
shows its working. The generator knows whether the answer that a reply ends on
is the gold answer. The shares of each kind of reply are made up, so the
counts describe these replies; what carries over is which kinds of replies
each grader gets wrong. Every number below was produced by running the
lesson's own functions."""
import unittest
from decimal import Decimal

from lesson_support import MODELS, RUN, after_marker, graded_another_way, last_number_another_way, number_another_way, replies, rounded
from last_number import practice_answer, starter
from last_number.solution import CASES, by_last_number, contains, last_number


def tally(cases, grade):
    """How often a grader agrees with the truth, marks a wrong reply right,
    and marks a right reply wrong."""
    out = {"agree": 0, "false right": 0, "false wrong": 0}
    for gold, reply, right, model in cases:
        got = grade(gold, reply)
        out["agree"] += got == right
        out["false right"] += got and not right
        out["false wrong"] += right and not got
    return out


class Measurements(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.cases = replies()

    def test_the_replies_are_4000_seeded_cases_of_two_models(self):
        by_model = {model: [sum(1 for case in self.cases if case[3] == model), sum(1 for case in self.cases if case[3] == model and case[2])] for model in MODELS}
        self.assertEqual([RUN, len(self.cases), sum(1 for case in self.cases if case[2]), by_model], [{"seed": 9701, "cases": 4000}, 4000, 2674, {"terse": [2000, 1429], "wordy": [2000, 1245]}])
        self.assertTrue(replies() == self.cases and replies(seed=9702) != self.cases, "the same seed gives the same replies")

    def test_the_numbers_and_the_grades_are_the_ones_made_another_way(self):
        for gold, reply, right, model in self.cases + replies(markers=True):
            self.assertEqual(last_number(reply), last_number_another_way(reply), reply)
            self.assertIs(by_last_number(gold, reply), graded_another_way(gold, reply), reply)

    def test_as_shipped_one_grade_in_four_is_not_the_true_one(self):
        self.assertEqual(tally(self.cases, contains), {"agree": 3023, "false right": 712, "false wrong": 265}, "3,023 of 4,000 grades are true; 712 wrong replies are marked right, and 265 right ones wrong")
        marked_right = [(gold, reply) for gold, reply, right, model in self.cases if contains(gold, reply) and not right]
        own = [(gold, reply) for gold, reply in marked_right if any(number_another_way(word) is not None and Decimal(str(number_another_way(word))) == Decimal(gold) for word in reply.split())]
        marked_wrong = [reply for gold, reply, right, model in self.cases if right and not contains(gold, reply)]
        self.assertEqual([len(own), len(marked_right) - len(own), sum(1 for gold, reply in own if graded_another_way(gold, reply)), sum(1 for reply in marked_wrong if any("," in word[:-1] for word in reply.split()))], [422, 290, 187, 265],
                         "of the 712, the gold answer is a number of its own in 422 replies, as a step on the way or after the word not, and only a part of another number in 290; all 265 right replies that are marked wrong write their number with a comma")

    def test_by_the_last_number_one_grade_in_eight_is_not_the_true_one(self):
        self.assertEqual(tally(self.cases, by_last_number), {"agree": 3526, "false right": 187, "false wrong": 287}, "3,526 of 4,000 grades are true; 187 wrong replies are marked right, and 287 right ones wrong")
        self.assertEqual([all("and not" in reply for gold, reply, right, model in self.cases if by_last_number(gold, reply) and not right), all("which is" in reply for gold, reply, right, model in self.cases if right and not by_last_number(gold, reply))], [True, True],
                         "the 187 end on the words and not, with the gold answer after them, and the 287 give their working after the answer")

    def test_as_shipped_the_wordy_model_looks_better_than_the_terse_one(self):
        rows = {}
        for model in MODELS:
            mine = [case for case in self.cases if case[3] == model]
            rows[model] = [sum(1 for case in mine if case[2]), sum(1 for gold, reply, right, name in mine if contains(gold, reply)), sum(1 for gold, reply, right, name in mine if by_last_number(gold, reply))]
        self.assertEqual(rows, {"terse": [1429, 1500, 1379], "wordy": [1245, 1621, 1195]},
                         "of 2,000 replies each, the terse model is right in 1,429 and the wordy one in 1,245; as shipped they score 1,500 and 1,621, so the order is turned around; by the last number they score 1,379 and 1,195")

    def test_an_answer_marker_is_exact_where_it_is_there_and_blind_where_it_is_not(self):
        marked = replies(markers=True)
        grades = [after_marker(gold, reply) for gold, reply, right, model in marked]
        with_marker = [(grade, case) for grade, case in zip(grades, marked) if grade is not None]
        without = [case for grade, case in zip(grades, marked) if grade is None]
        self.assertEqual([len(with_marker), sum(1 for grade, case in with_marker if grade == case[2]), len(without), sum(1 for case in without if case[2]), sum(1 for grade, case in zip(grades, marked) if bool(grade) == case[2]), tally(marked, by_last_number)["agree"], tally(marked, contains)["agree"]],
                         [2995, 2995, 1005, 630, 3370, 3567, 2996],
                         "where the prompt asks for a last line with a marker, 2,995 replies have one and all their grades are true; 1,005 have none, 630 of them right; with those counted as wrong 3,370 grades are true, where the last number gives 3,567")

    def test_asking_that_the_whole_reply_be_the_answer_fails_every_reply_with_words(self):
        whole = lambda gold, reply: reply.strip().rstrip(".") == gold
        self.assertEqual(tally(self.cases, whole), {"agree": 1515, "false right": 0, "false wrong": 2485}, "no wrong reply is marked right, and 2,485 of the 2,674 right replies are marked wrong")

    def test_a_tolerance_takes_rounded_replies_and_some_near_misses_with_them(self):
        cases = rounded(9702)
        exact = [starter.by_last_number(gold, reply) for gold, reply, right, off in cases]
        close = [practice_answer.by_last_number(gold, reply) for gold, reply, right, off in cases]
        self.assertEqual([len(cases), sum(1 for case in cases if case[2]), sum(1 for case in cases if not case[2] and case[3] < 0.01), sum(1 for grade, case in zip(exact, cases) if grade == case[2]), sum(1 for grade, case in zip(exact, cases) if case[2] and not grade),
                          sum(1 for grade, case in zip(close, cases) if grade == case[2]), sum(1 for grade, case in zip(close, cases) if case[2] and not grade), sum(1 for grade, case in zip(close, cases) if grade and not case[2])],
                         [1000, 669, 78, 331, 669, 922, 0, 78],
                         "of 1,000 replies 669 state the gold answer rounded to three digits, and the exact rule marks every one of them wrong; with a tolerance of one in a hundred all 669 are right, and so are the 78 wrong replies that miss by less than that")
        self.assertEqual([sum(1 for gold, reply, right in CASES if contains(gold, reply) == right), sum(1 for gold, reply, right in CASES if by_last_number(gold, reply) == right)], [3, 7], "and the eight replies of the lesson: 3 and 7")


if __name__ == "__main__":
    unittest.main()
