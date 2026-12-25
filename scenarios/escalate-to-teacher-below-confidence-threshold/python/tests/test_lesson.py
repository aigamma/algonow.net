"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: counts are exact, and every
row of the sweep is compared with a second implementation and the choices with
a brute-force search (lesson_support.py). The seeded property checks and the
comparison with the threshold that shipped live beside this file in
test_measurements.py."""
import copy
import json
import unittest

from lesson_support import (FIXTURES, PACKAGE, best_within, candidates, cheapest_reaching, expected, oracle_cascade,
                            run_alone, run_source_alone)
from teacher_cascade import practice_answer
from teacher_cascade.solution import REQUESTS, choose_threshold, row, run_cascade, thresholds_to_try

TABLE = [(0.0, 0, 0.6, 1.0), (0.40, 1, 0.7, 2.0), (0.55, 2, 0.7, 3.0), (0.60, 3, 0.8, 4.0), (0.70, 4, 0.9, 5.0), (0.75, 5, 0.9, 6.0),
         (0.80, 6, 1.0, 7.0), (0.85, 7, 1.0, 8.0), (0.90, 8, 1.0, 9.0), (0.92, 9, 0.9, 10.0), (0.95, 10, 0.9, 11.0)]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_ten_audited_requests(self):
        self.assertEqual(len(REQUESTS), 10)
        self.assertEqual(sum(1 for request in REQUESTS if request["student_right"]), 6)
        self.assertEqual(sum(1 for request in REQUESTS if request["teacher_right"]), 9)
        self.assertEqual(len({request["confidence"] for request in REQUESTS}), 10, "no two requests share a confidence")
        self.assertEqual([request["id"] for request in REQUESTS if request["student_right"] and not request["teacher_right"]], ["q2"])
        self.assertEqual([request["id"] for request in REQUESTS if not request["student_right"]], ["q5", "q7", "q8", "q10"])

    def test_every_row_of_the_sweep(self):
        self.assertEqual(thresholds_to_try(REQUESTS), [row[0] for row in TABLE])
        for threshold, escalated, accuracy, cost in TABLE:
            result = run_cascade(REQUESTS, threshold)
            self.assertEqual(result, {"threshold": threshold, "escalated": escalated, "accuracy": accuracy, "cost": cost})
            self.assertEqual(result, oracle_cascade(REQUESTS, threshold))
        self.assertEqual(run_cascade(REQUESTS, 0.50), {"threshold": 0.50, "escalated": 1, "accuracy": 0.7, "cost": 2.0})
        self.assertEqual(run_cascade(REQUESTS, 1.0)["escalated"], 10)

    def test_a_confidence_equal_to_the_threshold_is_escalated(self):
        one = [{"id": "x", "confidence": 0.7, "student_right": False, "teacher_right": True}]
        self.assertEqual(run_cascade(one, 0.7)["escalated"], 1)
        self.assertEqual(run_cascade(one, 0.69)["escalated"], 0)
        self.assertEqual((run_cascade(one, 0.7)["accuracy"], run_cascade(one, 0.69)["accuracy"]), (1.0, 0.0))

    def test_thresholds_to_try_are_zero_and_each_distinct_confidence_in_order(self):
        requests = [{"confidence": c, "student_right": True, "teacher_right": True} for c in (0.9, 0.5, 0.9, 0.7, 0.5)]
        self.assertEqual(thresholds_to_try(requests), [0.0, 0.5, 0.7, 0.9])
        self.assertEqual(thresholds_to_try(REQUESTS), candidates(REQUESTS))
        self.assertEqual(thresholds_to_try([]), [0.0])

    def test_choose_threshold_returns_the_cheapest_that_reaches_the_target(self):
        self.assertEqual(choose_threshold(REQUESTS, 0.90), {"threshold": 0.70, "escalated": 4, "accuracy": 0.9, "cost": 5.0})
        self.assertEqual(choose_threshold(REQUESTS, 0.99), {"threshold": 0.80, "escalated": 6, "accuracy": 1.0, "cost": 7.0})
        self.assertEqual(choose_threshold(REQUESTS, 0.60)["threshold"], 0.0, "the student alone already reaches 0.60")
        self.assertEqual(choose_threshold(REQUESTS, 0.65)["threshold"], 0.40)
        self.assertIsNone(choose_threshold(REQUESTS, 1.01))
        for target in (0.0, 0.5, 0.6, 0.7, 0.75, 0.8, 0.9, 0.95, 1.0, 1.2):
            self.assertEqual(choose_threshold(REQUESTS, target), cheapest_reaching(REQUESTS, target), f"target {target}")

    def test_the_two_costs_are_default_arguments(self):
        self.assertEqual(run_cascade.__defaults__, (1.0, 10.0))
        result = run_cascade(REQUESTS, 0.70, student_cost=0.5, teacher_cost=4.0)
        self.assertAlmostEqual(result["cost"], 0.5 + 4.0 * 4 / 10, places=12)
        self.assertEqual(run_cascade(REQUESTS, 0.70, teacher_cost=0.0)["cost"], 1.0)

    def test_invalid_inputs_are_rejected_and_inputs_are_not_modified(self):
        with self.assertRaises(ValueError) as caught:
            run_cascade([], 0.5)
        self.assertEqual(str(caught.exception), "no requests to run")
        before = copy.deepcopy(REQUESTS)
        run_cascade(REQUESTS, 0.7)
        choose_threshold(REQUESTS, 0.9)
        thresholds_to_try(REQUESTS)
        self.assertEqual(REQUESTS, before)

    def test_the_printed_row(self):
        self.assertEqual(row({"threshold": 0.7, "escalated": 4, "accuracy": 0.9, "cost": 5.0}), "             0.70          4      0.90   5.00")
        self.assertEqual(len(row(run_cascade(REQUESTS, 0.95))), 45)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its choose_within_budget replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def choose_within_budget(requests, budget):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: with a budget of 6.00, expected the threshold 0.70; got None"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_the_most_expensive_affordable_threshold(self):
        greedy = '''def choose_within_budget(requests, budget):
    best = None
    for threshold in thresholds_to_try(requests):
        result = run_cascade(requests, threshold)
        if result["cost"] <= budget:
            best = result
    return best'''
        result = run_source_alone(self.edited_starter(greedy))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: with a budget of 6.00, expected the threshold 0.70; got {'threshold': 0.75"), result.stdout)
        self.assertEqual(result.stderr, "")

    def test_a_version_without_break_also_prints_the_expected_output(self):
        plain = '''def choose_within_budget(requests, budget):
    best = None
    for threshold in thresholds_to_try(requests):
        result = run_cascade(requests, threshold)
        if result["cost"] <= budget:
            if best is None or result["accuracy"] > best["accuracy"]:
                best = result
    return best'''
        result = run_source_alone(self.edited_starter(plain))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_is_the_most_accurate_within_the_budget_and_the_cheapest_among_equals(self):
        choose = practice_answer.choose_within_budget
        self.assertEqual(choose(REQUESTS, 6.0), {"threshold": 0.70, "escalated": 4, "accuracy": 0.9, "cost": 5.0})
        self.assertEqual(choose(REQUESTS, 8.0), {"threshold": 0.80, "escalated": 6, "accuracy": 1.0, "cost": 7.0})
        self.assertEqual(choose(REQUESTS, 11.0)["threshold"], 0.80, "more budget is not spent when it buys nothing")
        self.assertEqual(choose(REQUESTS, 2.5)["threshold"], 0.40)
        self.assertEqual(choose(REQUESTS, 1.0)["threshold"], 0.0, "exactly the student's cost: the student alone")
        self.assertIsNone(choose(REQUESTS, 0.5))
        for budget in (0.0, 0.99, 1.0, 1.5, 2.0, 3.3, 5.0, 6.0, 7.0, 9.5, 10.0, 11.0, 50.0):
            self.assertEqual(choose(REQUESTS, budget), best_within(REQUESTS, budget), f"budget {budget}")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        self.assertEqual(segment(answer, "REQUESTS = [", "# --- answer begins ---"), segment(starter, "REQUESTS = [", "def choose_within_budget"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "REQUESTS = [", "def choose_within_budget"), segment(solution, "REQUESTS = [", "def row(result)"),
                         "the practice runs on the same requests with the same run_cascade, thresholds_to_try, and choose_threshold")


def derive_trace():
    """Everything the animation needs, from the real functions: the requests
    in order of confidence, the student and the teacher alone, one record per
    threshold, the cascade at the threshold that shipped, the thresholds chosen
    for the two targets, and the practice answer's choices for two budgets.
    The animation's JavaScript port must reproduce this exactly."""
    total = len(REQUESTS)
    ordered = sorted(REQUESTS, key=lambda request: request["confidence"])
    return {
        "requests": [{"id": r["id"], "confidence": r["confidence"], "studentRight": r["student_right"], "teacherRight": r["teacher_right"]} for r in ordered],
        "student": {"accuracy": sum(1 for r in REQUESTS if r["student_right"]) / total, "cost": 1.0},
        "teacher": {"accuracy": sum(1 for r in REQUESTS if r["teacher_right"]) / total, "cost": 10.0},
        "rows": [run_cascade(REQUESTS, threshold) for threshold in thresholds_to_try(REQUESTS)],
        "shipped": run_cascade(REQUESTS, 0.50),
        "chosen": [{"target": target, "result": choose_threshold(REQUESTS, target)} for target in (0.90, 0.99)],
        "practice": [{"budget": budget, "result": practice_answer.choose_within_budget(REQUESTS, budget)} for budget in (6.0, 8.0)],
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on requests.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift."""

    def test_requests_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "requests.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"requests": REQUESTS, "studentCost": 1.0, "teacherCost": 10.0, "shipped": 0.50, "targets": [0.90, 0.99], "budgets": [6.0, 8.0]})
        self.assertEqual((fixture["studentCost"], fixture["teacherCost"]), run_cascade.__defaults__)

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual([(r["threshold"], r["escalated"], r["accuracy"], r["cost"]) for r in trace["rows"]], TABLE)
        self.assertEqual([request["id"] for request in trace["requests"]], ["q10", "q9", "q8", "q7", "q6", "q5", "q4", "q3", "q2", "q1"])
        self.assertEqual(trace["shipped"], {"threshold": 0.5, "escalated": 1, "accuracy": 0.7, "cost": 2.0})
        self.assertEqual([entry["result"]["threshold"] for entry in trace["chosen"]], [0.70, 0.80])
        self.assertEqual([entry["result"]["threshold"] for entry in trace["practice"]], [0.70, 0.80])
        self.assertEqual((trace["student"], trace["teacher"]), ({"accuracy": 0.6, "cost": 1.0}, {"accuracy": 0.9, "cost": 10.0}))


if __name__ == "__main__":
    unittest.main()
