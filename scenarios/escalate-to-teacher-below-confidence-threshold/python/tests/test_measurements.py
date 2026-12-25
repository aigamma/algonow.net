"""Property checks and measurements behind the lesson page.

Seeded random sets of audited requests compare the cascade with a second
implementation and the two choices with brute-force searches; the last group
measures the threshold that shipped, the threshold the lesson chooses, and the
teacher alone on the lesson's own ten requests. The random sets are
reproducible, so every expectation here is stable."""
import random
import unittest

from lesson_support import best_within, cheapest_reaching, oracle_cascade, random_requests
from teacher_cascade import practice_answer
from teacher_cascade.solution import REQUESTS, choose_threshold, run_cascade, thresholds_to_try


class Properties(unittest.TestCase):
    def test_the_cascade_matches_a_second_implementation_and_costs_only_grow(self):
        rng = random.Random(3)
        for _ in range(300):
            requests = random_requests(rng)
            previous = None
            for threshold in thresholds_to_try(requests) + [rng.random(), 1.0]:
                self.assertEqual(run_cascade(requests, threshold), oracle_cascade(requests, threshold))
            for threshold in thresholds_to_try(requests):
                result = run_cascade(requests, threshold)
                if previous is not None:
                    self.assertGreater(result["escalated"], previous["escalated"], "each candidate escalates at least one more request")
                    self.assertGreater(result["cost"], previous["cost"])
                previous = result
            total = len(requests)
            self.assertEqual(run_cascade(requests, 0.0)["accuracy"], sum(1 for r in requests if r["student_right"]) / total)
            self.assertEqual(previous["accuracy"], sum(1 for r in requests if r["teacher_right"]) / total, "the last candidate is the teacher on everything")
            self.assertEqual(previous["escalated"], total)

    def test_choose_threshold_matches_a_brute_force_search(self):
        rng = random.Random(19)
        none = 0
        for _ in range(300):
            requests = random_requests(rng)
            target = rng.choice([0.5, 0.7, 0.8, 0.9, 1.0])
            chosen = choose_threshold(requests, target)
            self.assertEqual(chosen, cheapest_reaching(requests, target))
            none += chosen is None
        self.assertGreater(none, 20, "the seeded sets include targets no threshold reaches")

    def test_the_practice_answer_matches_a_brute_force_search(self):
        rng = random.Random(37)
        for _ in range(300):
            requests = random_requests(rng)
            budget = rng.choice([0.5, 1.0, 2.0, 3.5, 6.0, 11.0])
            self.assertEqual(practice_answer.choose_within_budget(requests, budget), best_within(requests, budget))


class TheThresholdThatShipped(unittest.TestCase):
    """The evaluation that separates the thresholds, on the lesson's own ten requests."""

    def test_at_one_half_the_cascade_escalates_one_request_and_misses_three(self):
        shipped = run_cascade(REQUESTS, 0.50)
        self.assertEqual((shipped["escalated"], shipped["accuracy"], shipped["cost"]), (1, 0.7, 2.0))
        kept_wrong = [r["id"] for r in REQUESTS if r["confidence"] > 0.50 and not r["student_right"]]
        self.assertEqual(kept_wrong, ["q5", "q7", "q8"], "three wrong answers were confident enough to go out")

    def test_the_chosen_threshold_matches_the_teacher_at_half_its_cost(self):
        chosen = choose_threshold(REQUESTS, 0.90)
        self.assertEqual((chosen["threshold"], chosen["escalated"], chosen["accuracy"], chosen["cost"]), (0.70, 4, 0.9, 5.0))
        teacher_accuracy = sum(1 for r in REQUESTS if r["teacher_right"]) / len(REQUESTS)
        self.assertEqual(chosen["accuracy"], teacher_accuracy)
        self.assertEqual(chosen["cost"] / 10.0, 0.5)

    def test_the_cascade_can_beat_the_teacher_because_the_student_is_right_where_it_is_wrong(self):
        for threshold in (0.80, 0.85, 0.90):
            self.assertEqual(run_cascade(REQUESTS, threshold)["accuracy"], 1.0)
        self.assertEqual(run_cascade(REQUESTS, 0.92)["accuracy"], 0.9, "escalating q2 replaces a right answer with a wrong one")
        self.assertEqual([r["confidence"] for r in REQUESTS if r["student_right"] and not r["teacher_right"]], [0.92])

    def test_escalating_everything_costs_more_than_the_teacher_alone_and_is_no_better(self):
        everything = run_cascade(REQUESTS, 0.95)
        self.assertEqual((everything["escalated"], everything["accuracy"], everything["cost"]), (10, 0.9, 11.0))
        self.assertGreater(everything["cost"], 10.0)

    def test_accuracy_does_not_only_rise_with_the_threshold(self):
        accuracies = [run_cascade(REQUESTS, threshold)["accuracy"] for threshold in thresholds_to_try(REQUESTS)]
        self.assertEqual(accuracies, [0.6, 0.7, 0.7, 0.8, 0.9, 0.9, 1.0, 1.0, 1.0, 0.9, 0.9])
        self.assertNotEqual(accuracies, sorted(accuracies))


if __name__ == "__main__":
    unittest.main()
