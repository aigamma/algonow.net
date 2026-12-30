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
import math
import unittest
from fractions import Fraction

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


def derive_trace(requests=REQUESTS, shipped=0.50, targets=(0.90, 0.99), budgets=(6.0, 8.0)):
    """Everything the animation needs, from the real functions: the requests
    in order of confidence, the student and the teacher alone, one record per
    threshold, the cascade at the threshold that shipped, the thresholds chosen
    for the two targets, and the practice answer's choices for two budgets.
    The animation's JavaScript port must reproduce this exactly. The defaults
    are the lesson's own; a further input passes its requests, the threshold
    that shipped, its targets and its budgets."""
    total = len(requests)
    ordered = sorted(requests, key=lambda request: request["confidence"])
    return {
        "requests": [{"id": r["id"], "confidence": r["confidence"], "studentRight": r["student_right"], "teacherRight": r["teacher_right"]} for r in ordered],
        "student": {"accuracy": sum(1 for r in requests if r["student_right"]) / total, "cost": 1.0},
        "teacher": {"accuracy": sum(1 for r in requests if r["teacher_right"]) / total, "cost": 10.0},
        "rows": [run_cascade(requests, threshold) for threshold in thresholds_to_try(requests)],
        "shipped": run_cascade(requests, shipped),
        "chosen": [{"target": target, "result": choose_threshold(requests, target)} for target in targets],
        "practice": [{"budget": budget, "result": practice_answer.choose_within_budget(requests, budget)} for budget in budgets],
    }


# The canvas the animation draws on (visuals/cascadeModel.js): the confidence axis, the chart, and one character of
# its 10.5 px labels with room for a monospace wider than the layout's 0.6 em.
ZERO_X, X0, X1, C0, C1, MARK, LINE_OFFSET = 96, 150, 846, 0.35, 1.0, 18, 14
CHART_TOP, CHART_BOTTOM, CLOSE_IN, LEFT, WIDTH, EM = 262, 372, 10, 28, 900, 0.62 * 10.5


def x_of(confidence):
    return ZERO_X if confidence <= 0 else X0 + (confidence - C0) / (C1 - C0) * (X1 - X0)


def y_of(accuracy):
    return CHART_BOTTOM - (accuracy - 0.5) / 0.5 * (CHART_BOTTOM - CHART_TOP)


def cost_label(cost):
    """String(Math.round(cost * 100) / 100), the cost the chart writes under a dot."""
    value = math.floor(cost * 100 + 0.5) / 100
    return str(int(value)) if value.is_integer() else repr(value)


def hundredths(value):
    return abs(value * 100 - round(value * 100)) < 1e-9


def on_a_tie(value):
    """A value whose two-decimal rounding is a tie on the exact double, where JavaScript and Python can part."""
    return Fraction(value) * 100 % 1 == Fraction(1, 2)


def stretches(trace):
    """The sweep's steps as the animation cuts them: up to the first row that reaches the target, the rows at that
    accuracy, the rows at the best accuracy, and the rows after it."""
    rows, target = trace["rows"], trace["chosen"][0]["target"]
    first = next(i for i, r in enumerate(rows) if r["accuracy"] >= target)
    best = max(r["accuracy"] for r in rows)
    peak_start = next(i for i, r in enumerate(rows) if r["accuracy"] == best)
    peak_end = peak_start
    while peak_end + 1 < len(rows) and rows[peak_end + 1]["accuracy"] == best:
        peak_end += 1
    cuts = sorted({0, first, peak_start, peak_end + 1, len(rows)})
    return list(zip(cuts, cuts[1:]))


def bottom_lines(trace):
    def say(result):
        return f"{result['threshold']:.2f} (accuracy {result['accuracy']:.2f}, cost {result['cost']:.2f})" if result else "none reaches it"
    return ("cheapest threshold for a target of " + "; of ".join(f"{e['target']:.2f}: {say(e['result'])}" for e in trace["chosen"]),
            "practice, most accurate within a budget of " + "; of ".join(f"{e['budget']:.2f}: {say(e['result'])}" for e in trace["practice"]))


def limits_broken(trace, data):
    """What refuse() in the animation turns away, as a list of what this input breaks (empty when it keeps them all)."""
    out = []
    reqs, rows, teacher = trace["requests"], trace["rows"], trace["teacher"]
    if (data["studentCost"], data["teacherCost"]) != run_cascade.__defaults__:
        out.append("costs other than run_cascade's")
    if len(data["targets"]) != 2 or len(data["budgets"]) != 2:
        out.append("not two targets and two budgets")
    for r in reqs:
        if not hundredths(r["confidence"]) or x_of(r["confidence"]) - MARK / 2 <= ZERO_X + LINE_OFFSET or r["confidence"] > 0.99:
            out.append(f"the confidence {r['confidence']} is off the axis or its label")
    for a, b in zip(reqs, reqs[1:]):
        if a["confidence"] == b["confidence"] or x_of(b["confidence"]) - x_of(a["confidence"]) < 3 * EM + 1:
            out.append(f"the labels of {a['confidence']} and {b['confidence']} meet")
    for a, b in zip(rows, rows[1:]):
        if x_of(b["threshold"]) - x_of(a["threshold"]) < (len(cost_label(a["cost"])) + len(cost_label(b["cost"]))) / 2 * EM + 1:
            out.append(f"the costs under {a['threshold']} and {b['threshold']} meet")
    if not hundredths(data["shipped"]) or not 0 < data["shipped"] < 1 or not all(hundredths(v) for v in data["targets"] + data["budgets"]):
        out.append("a threshold, target or budget the captions cannot write")
    chosen = trace["chosen"][0]["result"]
    if not 0.5 < data["targets"][0] <= 1 or chosen is None:
        out.append("the first target is off the chart or never reached")
    if any(r["accuracy"] <= 0.5 for r in rows):
        out.append("a dot on the bottom edge of the chart")
    if chosen and y_of(chosen["accuracy"]) - 9 - CLOSE_IN < CHART_TOP - 16 + 0.22 * 10.5 + 1:
        out.append("the ring would run into the chart's heading")
    if not any(r["confidence"] > trace["shipped"]["threshold"] and not r["studentRight"] for r in reqs):
        out.append("no wrong answer goes out with what shipped")
    if chosen is None:
        return out
    first = next(i for i, r in enumerate(rows) if r["accuracy"] >= data["targets"][0])
    best = max(r["accuracy"] for r in rows)
    peak_start = next(i for i, r in enumerate(rows) if r["accuracy"] == best)
    if first == 0 or first >= peak_start:
        out.append("the target is reached by the student alone or only at the best")
        return out
    if any(not 2 <= b - a <= 4 for a, b in stretches(trace)):
        out.append("a step of the sweep with fewer than two or more than four candidates")
    if len({r["accuracy"] for r in rows[first:peak_start]}) > 1:
        out.append("the accuracy changes between the target and the best")
    opening = rows[:first]
    if len({r["accuracy"] for r in opening}) == 1 and any(not next(q for q in reqs if q["confidence"] == r["threshold"])["studentRight"] for r in opening[1:]):
        out.append("a flat start with a request both models get wrong")
    mine = [q for q in reqs if q["studentRight"] and not q["teacherRight"]]
    if best > teacher["accuracy"]:
        kept = [q for q in reqs if q["confidence"] > rows[peak_start]["threshold"]]
        if sum(1 for q in kept if q in mine) != 1:
            out.append(f"at {rows[peak_start]['threshold']} the student does not keep exactly one request it alone gets right")
    elif mine:
        out.append("the best is the teacher's own though the student is right where the teacher is not")
    if any(e["result"] is None for e in trace["practice"]):
        out.append("a budget that buys nothing")
    if any(len(line) * EM > WIDTH - LEFT - 8 for line in bottom_lines(trace)):
        out.append("a line at the bottom too long for the canvas")
    return out


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on requests.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift. After
    each rest it replays two further audits (alternate-inputs.json), whose
    traces (alternate-traces.json) are derived here from the same functions."""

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

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual((len(inputs), len(traces)), (2, 2))
        own = json.loads((FIXTURES / "requests.json").read_text(encoding="utf-8"))
        self.assertEqual(limits_broken(derive_trace(), own), [], "the lesson's own audit keeps every limit")
        for data, stored in zip(inputs, traces):
            requests = data["requests"]
            trace = derive_trace(requests, data["shipped"], tuple(data["targets"]), tuple(data["budgets"]))
            self.assertEqual(stored, trace)
            for result in trace["rows"]:
                self.assertEqual(result, oracle_cascade(requests, result["threshold"]))
            self.assertEqual([entry["result"] for entry in trace["chosen"]], [cheapest_reaching(requests, target) for target in data["targets"]])
            self.assertEqual([entry["result"] for entry in trace["practice"]], [best_within(requests, budget) for budget in data["budgets"]])
            self.assertEqual(limits_broken(trace, data), [])
            printed = [trace["student"]["accuracy"], trace["teacher"]["accuracy"], data["shipped"], *data["targets"], *data["budgets"],
                       *[r["confidence"] for r in requests],
                       *[value for entry in [*trace["rows"], trace["shipped"], *[e["result"] for e in trace["chosen"] + trace["practice"] if e["result"]]]
                         for value in (entry["threshold"], entry["accuracy"], entry["cost"])]]
            self.assertFalse([value for value in printed if on_a_tie(value)], "no printed value sits on a rounding tie")
        second, third = traces
        # What the lesson's own audit cannot show. The second: nothing below the 0.50 that shipped, three escalations
        # that buy nothing because both models are right on them, the teacher right wherever the student is, so the
        # best is the teacher's own 0.90, a request both get wrong at 0.93, so 0.99 is out of reach, and a budget whose
        # best is to escalate nothing.
        self.assertEqual(second["shipped"]["escalated"], 0)
        self.assertEqual([r["accuracy"] for r in second["rows"]], [0.7] * 4 + [0.8] * 3 + [0.9] * 4)
        self.assertEqual(max(r["accuracy"] for r in second["rows"]), second["teacher"]["accuracy"])
        self.assertFalse([r for r in second["requests"] if r["studentRight"] and not r["teacherRight"]])
        self.assertEqual([r["confidence"] for r in second["requests"] if not r["studentRight"] and not r["teacherRight"]], [0.93])
        self.assertEqual([e["result"] and e["result"]["threshold"] for e in second["chosen"]], [0.71, None])
        self.assertEqual([e["result"]["threshold"] for e in second["practice"]], [0.0, 0.84])
        # The third: what shipped hands the teacher two, one it gets wrong, for no gain over the student alone; the
        # accuracy falls at 0.49; the cascade reaches 0.92 against the teacher's 0.83 while the student still answers
        # 0.90, right where the teacher is wrong; the first target is reached past its value.
        shipped = third["shipped"]
        self.assertEqual((shipped["escalated"], shipped["accuracy"]), (2, third["student"]["accuracy"]))
        accuracies = [r["accuracy"] for r in third["rows"]]
        self.assertEqual([third["rows"][i]["threshold"] for i in range(1, len(accuracies)) if accuracies[i] < accuracies[i - 1]], [0.49, 0.9])
        self.assertEqual((max(accuracies), third["teacher"]["accuracy"]), (11 / 12, 10 / 12))
        self.assertEqual([r["confidence"] for r in third["requests"] if r["studentRight"] and not r["teacherRight"]], [0.49, 0.9])
        self.assertGreater(third["chosen"][0]["result"]["accuracy"], third["chosen"][0]["target"])
        self.assertEqual([e["result"]["threshold"] for e in third["chosen"]], [0.63, 0.77])
        self.assertEqual([e["result"]["threshold"] for e in third["practice"]], [0.42, 0.77])
        # Three audits of different sizes, cut into steps of different lengths.
        self.assertEqual([len(t["requests"]) for t in (derive_trace(), second, third)], [10, 10, 12])
        self.assertEqual([stretches(t) for t in (derive_trace(), second, third)],
                         [[(0, 4), (4, 6), (6, 9), (9, 11)], [(0, 4), (4, 7), (7, 11)], [(0, 4), (4, 7), (7, 10), (10, 13)]])


if __name__ == "__main__":
    unittest.main()
