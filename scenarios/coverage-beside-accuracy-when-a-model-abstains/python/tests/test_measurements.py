"""Seeded property checks, and the measurement of what shipped.

The properties compare the functions with counts taken another way, on
random answers. The measurements use one simulated model that answers with a
confidence (lesson_support.simulated_answers) and is told to abstain below a
threshold: the numbers on the lesson page are the ones pinned here."""
import random
import unittest

from abstain_scores import practice_answer
from abstain_scores.solution import GOLD, MODEL_A, MODEL_B, accuracy_shipped, scored
from lesson_support import RUN, THRESHOLDS, at_threshold, counted, random_answers, simulated_answers


class Properties(unittest.TestCase):
    def test_random_answers_are_counted_as_each_count_taken_by_itself(self):
        rng = random.Random(4911)
        silent = 0
        for _ in range(3000):
            answers, gold = random_answers(rng)
            result = scored(answers, gold)
            self.assertEqual({key: result[key] for key in ("answered", "correct", "wrong", "abstained")}, counted(answers, gold))
            self.assertEqual(result["correct"] + result["wrong"] + result["abstained"], len(gold))
            self.assertEqual(result["coverage"], result["answered"] / len(gold))
            self.assertEqual(result["of_all"], result["correct"] / len(gold))
            if result["answered"]:
                self.assertEqual(result["when_answering"], result["correct"] / result["answered"])
                self.assertAlmostEqual(result["of_all"], result["coverage"] * result["when_answering"], places=12)
            else:
                self.assertIsNone(result["when_answering"])
                silent += 1
        self.assertEqual(silent, 291, "the runs in which the model answered nothing at all")

    def test_what_shipped_is_the_accuracy_when_answering_or_no_number_at_all(self):
        rng = random.Random(4912)
        failed, ahead = 0, 0
        for _ in range(3000):
            answers, gold = random_answers(rng)
            result = scored(answers, gold)
            if result["answered"]:
                self.assertEqual(accuracy_shipped(answers, gold), result["when_answering"])
                self.assertGreaterEqual(accuracy_shipped(answers, gold), result["of_all"])
                ahead += 1 if accuracy_shipped(answers, gold) > result["of_all"] else 0
            else:
                with self.assertRaises(ZeroDivisionError):
                    accuracy_shipped(answers, gold)
                failed += 1
        self.assertEqual((failed, ahead), (342, 1931), "runs in which what shipped fails, and runs in which it is above the share of all questions answered correctly")

    def test_the_practice_answer_is_the_correct_answers_minus_the_penalty_for_each_wrong_one(self):
        rng = random.Random(4913)
        negative = 0
        for _ in range(3000):
            answers, gold = random_answers(rng)
            penalty = rng.choice([0, 0.5, 1, 2, 3, 9])
            counts = counted(answers, gold)
            got = practice_answer.utility(answers, gold, penalty)
            self.assertEqual(got, counts["correct"] - penalty * counts["wrong"])
            self.assertLessEqual(got, counts["correct"])
            negative += 1 if got < 0 else 0
        self.assertEqual(negative, 1319, "runs in which the wrong answers cost more than the correct ones earn")


class WhatShipped(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = simulated_answers()
        cls.results = {}
        cls.shipped = {}
        for threshold in THRESHOLDS:
            answers, gold = at_threshold(cls.rows, threshold)
            cls.results[threshold] = scored(answers, gold)
            cls.shipped[threshold] = accuracy_shipped(answers, gold)

    def test_the_simulated_model_answers_2000_questions_and_is_right_on_1431(self):
        self.assertEqual((len(self.rows), RUN["questions"]), (2000, 2000))
        always = self.results[0.0]
        self.assertEqual((always["answered"], always["correct"], always["wrong"], f"{always['of_all']:.1%}"), (2000, 1431, 569, "71.5%"))
        self.assertEqual(f"{sum(confidence for confidence, right in self.rows) / 2000:.3f}", "0.712", "it is right about as often as it says")

    def test_the_counts_at_every_threshold(self):
        table = [(threshold, self.results[threshold]["answered"], self.results[threshold]["correct"], self.results[threshold]["wrong"]) for threshold in THRESHOLDS]
        self.assertEqual(table, [(0.0, 2000, 1431, 569), (0.5, 1769, 1343, 426), (0.6, 1519, 1197, 322), (0.7, 1151, 951, 200),
                                 (0.8, 686, 600, 86), (0.9, 216, 198, 18), (0.95, 53, 51, 2), (0.99, 4, 4, 0)])

    def test_the_number_that_shipped_rises_with_every_threshold_up_to_100_percent_for_four_answers(self):
        shown = [f"{self.shipped[threshold]:.1%}" for threshold in THRESHOLDS]
        self.assertEqual(shown, ["71.5%", "75.9%", "78.8%", "82.6%", "87.5%", "91.7%", "96.2%", "100.0%"])
        values = [self.shipped[threshold] for threshold in THRESHOLDS]
        self.assertEqual(values, sorted(values), "every step towards silence looks like progress")
        best = max(THRESHOLDS, key=lambda threshold: self.shipped[threshold])
        self.assertEqual((best, self.results[best]["answered"], f"{self.results[best]['coverage']:.1%}"), (0.99, 4, "0.2%"), "the setting that tops the table answers 4 questions of 2,000")

    def test_of_all_the_questions_fewer_are_answered_correctly_with_every_threshold(self):
        shown = [f"{self.results[threshold]['of_all']:.1%}" for threshold in THRESHOLDS]
        self.assertEqual(shown, ["71.5%", "67.2%", "59.9%", "47.5%", "30.0%", "9.9%", "2.5%", "0.2%"])
        self.assertEqual([f"{self.results[threshold]['coverage']:.1%}" for threshold in THRESHOLDS], ["100.0%", "88.4%", "75.9%", "57.6%", "34.3%", "10.8%", "2.6%", "0.2%"])

    def test_the_best_threshold_depends_on_what_a_wrong_answer_costs(self):
        def best_at(penalty):
            points = {threshold: self.results[threshold]["correct"] - penalty * self.results[threshold]["wrong"] for threshold in THRESHOLDS}
            best = max(THRESHOLDS, key=lambda threshold: points[threshold])
            return best, points[best]
        self.assertEqual([best_at(penalty) for penalty in (0, 1, 3, 9)], [(0.0, 1431), (0.5, 917), (0.7, 351), (0.9, 36)])
        answers, gold = at_threshold(self.rows, 0.7)
        self.assertEqual(practice_answer.utility(answers, gold, 3), 351)

    def test_above_every_confidence_what_shipped_has_no_number_and_the_rule_says_so(self):
        answers, gold = at_threshold(self.rows, 1.01)
        result = scored(answers, gold)
        self.assertEqual((result["answered"], result["coverage"], result["when_answering"], result["of_all"]), (0, 0.0, None, 0.0))
        with self.assertRaises(ZeroDivisionError):
            accuracy_shipped(answers, gold)

    def test_the_twelve_questions_of_the_lesson_in_numbers(self):
        a, b = scored(MODEL_A, GOLD), scored(MODEL_B, GOLD)
        self.assertEqual((f"{accuracy_shipped(MODEL_A, GOLD):.0%}", f"{accuracy_shipped(MODEL_B, GOLD):.0%}"), ("75%", "100%"))
        self.assertEqual((a["correct"], b["correct"], a["wrong"], b["wrong"], a["abstained"], b["abstained"]), (9, 5, 3, 0, 0, 7))
        self.assertEqual((f"{b['coverage']:.0%}", f"{b['of_all']:.0%}"), ("42%", "42%"))


if __name__ == "__main__":
    unittest.main()
