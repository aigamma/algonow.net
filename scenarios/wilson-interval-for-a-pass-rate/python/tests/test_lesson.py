"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every Wilson interval is
compared with the two roots of the equation it solves, found by bisection
(lesson_support.py). The property checks, the exact coverage of both
intervals, and the seeded simulation live beside this file in
test_measurements.py."""
import json
import math
import statistics
import unittest

from lesson_support import FIXTURES, PACKAGE, SIMULATION, expected, holds, roots, run_alone, run_source_alone, simulate
from pass_rate_interval import practice_answer
from pass_rate_interval.solution import CASES, PASSED, Z95, overlap, show, textbook_interval, wilson_interval


def four(pair):
    return tuple(f"{value:.4f}" for value in pair)


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twenty_cases_and_three_counts(self):
        self.assertEqual((CASES, PASSED), (20, [17, 19, 20]))
        self.assertEqual(Z95, 1.96)
        self.assertEqual(round(statistics.NormalDist().inv_cdf(0.975), 2), Z95, "1.96 standard errors on each side leave 2.5% in each tail")

    def test_the_three_wilson_intervals_of_the_lesson(self):
        self.assertEqual([four(wilson_interval(passed, CASES)) for passed in PASSED],
                         [("0.6396", "0.9476"), ("0.7639", "0.9911"), ("0.8389", "1.0000")])

    def test_the_wilson_interval_is_the_range_between_the_two_roots_of_its_equation(self):
        for passed in range(CASES + 1):
            low, high = wilson_interval(passed, CASES)
            root_low, root_high = roots(passed, CASES)
            self.assertAlmostEqual(low, root_low, places=12)
            self.assertAlmostEqual(high, root_high, places=12)

    def test_the_middle_of_the_interval_is_the_rate_with_two_passes_and_two_failures_added(self):
        low, high = wilson_interval(17, 20, z=2.0)
        self.assertAlmostEqual((low + high) / 2, (17 + 2) / (20 + 4), places=12)
        low, high = wilson_interval(17, 20)
        self.assertAlmostEqual((low + high) / 2, (17 + Z95 * Z95 / 2) / (20 + Z95 * Z95), places=12)
        self.assertLess((low + high) / 2, 17 / 20, "the middle is pulled from the rate toward one half")

    def test_no_failure_ends_at_exactly_one_and_no_pass_starts_at_exactly_zero(self):
        for z in (Z95, 1.645, 2.576):
            for total in range(1, 2001):
                self.assertEqual(wilson_interval(total, total, z)[1], 1.0, "the function sets this end, which the arithmetic misses by a hair for some evals")
                self.assertEqual(wilson_interval(0, total, z)[0], 0.0, "the arithmetic gives this end exactly, with no help")
        low, high = wilson_interval(20, 20)
        self.assertAlmostEqual(low, 20 / (20 + Z95 * Z95), places=12, msg="with no failure the low end is total / (total + z squared)")

    def test_what_the_dashboard_showed(self):
        self.assertEqual([four(textbook_interval(passed, CASES)) for passed in PASSED],
                         [("0.6935", "1.0065"), ("0.8545", "1.0455"), ("1.0000", "1.0000")])
        self.assertEqual(textbook_interval(0, CASES), (0.0, 0.0))
        low, high = textbook_interval(10, 100)
        self.assertAlmostEqual(high - 0.1, 0.1 - low, places=12, msg="the same distance on both sides of the rate")
        self.assertAlmostEqual(high - 0.1, 1.96 * math.sqrt(0.1 * 0.9 / 100), places=12)

    def test_impossible_counts_are_refused(self):
        for passed, total, message in ((0, 0, "there are no cases to count"), (3, -5, "there are no cases to count"),
                                       (21, 20, "passed must be between 0 and 20, got 21"), (-1, 20, "passed must be between 0 and 20, got -1")):
            with self.assertRaises(ValueError) as caught:
                wilson_interval(passed, total)
            self.assertEqual(str(caught.exception), message)

    def test_another_confidence_level_changes_the_width(self):
        self.assertEqual(wilson_interval(19, 20), wilson_interval(19, 20, z=1.96))
        low90, high90 = wilson_interval(19, 20, z=1.645)
        low95, high95 = wilson_interval(19, 20)
        low99, high99 = wilson_interval(19, 20, 2.576)
        self.assertTrue(low99 < low95 < low90 < high90 < high95 < high99)
        self.assertEqual(four((low99, high99)), ("0.6817", "0.9941"))
        self.assertEqual(four((low99, high99)), four(roots(19, 20, 2.576)), "the bisection agrees at this level too")

    def test_overlap_is_the_shared_part_or_none(self):
        self.assertEqual(overlap((0.1, 0.5), (0.3, 0.9)), (0.3, 0.5))
        self.assertEqual(overlap((0.3, 0.9), (0.1, 0.5)), (0.3, 0.5), "in either order")
        self.assertEqual(overlap((0.1, 0.9), (0.3, 0.5)), (0.3, 0.5), "one inside the other")
        self.assertEqual(overlap((0.1, 0.5), (0.5, 0.9)), (0.5, 0.5), "two that touch share one point")
        self.assertIsNone(overlap((0.1, 0.3), (0.5, 0.9)))
        self.assertIsNone(overlap((0.5, 0.9), (0.1, 0.3)))

    def test_show_writes_an_interval_in_percent(self):
        self.assertEqual(show((0.8389, 1.0)), "83.9% to 100.0%")
        self.assertEqual(show(textbook_interval(19, 20)), "85.4% to 104.6%")

    def test_twenty_cases_cannot_tell_the_two_prompts_apart_and_two_hundred_can(self):
        shared = overlap(wilson_interval(17, 20), wilson_interval(20, 20))
        self.assertEqual(four(shared), ("0.8389", "0.9476"))
        self.assertIsNone(overlap(wilson_interval(170, 200), wilson_interval(200, 200)))
        self.assertEqual([four(wilson_interval(170, 200)), four(wilson_interval(200, 200))], [("0.7939", "0.8929"), ("0.9812", "1.0000")])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its cases_needed replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def cases_needed(rate, width, limit=100_000):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def answer_body(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        return answer[answer.index("def cases_needed(rate, width, limit=100_000):"):answer.index("# --- answer ends ---")].rstrip()

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: a perfect score shows a true rate above 95% from 73 cases on; got 20\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_measures_half_the_interval(self):
        body = self.answer_body()
        self.assertEqual(body.count("if high - low <= width:"), 1)
        self.assertEqual(self.first_line_of(body.replace("if high - low <= width:", "if (high - low) / 2 <= width:")),
                         "NOT OK: a perfect score shows a true rate above 95% from 73 cases on; got 35")

    def test_starter_check_catches_a_version_that_rounds_the_passes_to_a_whole_number(self):
        body = self.answer_body()
        self.assertEqual(body.count("wilson_interval(rate * total, total)"), 1)
        self.assertEqual(self.first_line_of(body.replace("wilson_interval(rate * total, total)", "wilson_interval(round(rate * total), total)")),
                         "NOT OK: the interval around a rate of 95% is no wider than 10 points from 83 cases on; got 82")

    def test_starter_check_catches_a_version_that_searches_without_a_limit(self):
        endless = '''def cases_needed(rate, width, limit=100_000):
    total = 1
    while True:
        low, high = wilson_interval(rate * total, total)
        if high - low <= width:
            return total
        total += 1'''
        self.assertEqual(self.first_line_of(endless),
                         "NOT OK: an interval of 1 point around 50% needs more than 1000 cases, and that is a ValueError to raise; got 38413")

    def test_a_version_with_a_while_loop_and_its_own_message_also_prints_the_expected_output(self):
        other = '''def cases_needed(rate, width, limit=100_000):
    total = 1
    while total <= limit:
        low, high = wilson_interval(rate * total, total)
        if high - low <= width:
            return total
        total += 1
    raise ValueError("the limit is too low for that width")'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_finds_the_smallest_eval_that_is_precise_enough(self):
        needed = practice_answer.cases_needed
        self.assertEqual([needed(1.0, 0.05), needed(0.95, 0.10), needed(0.85, 0.10), needed(0.5, 0.10), needed(1.0, 0.10), needed(0.95, 0.05)], [73, 83, 196, 381, 35, 304])
        for rate, width in ((1.0, 0.05), (0.95, 0.10), (0.85, 0.10), (0.5, 0.10)):
            total = needed(rate, width)
            low, high = wilson_interval(rate * total, total)
            self.assertLessEqual(high - low, width)
            low, high = wilson_interval(rate * (total - 1), total - 1)
            self.assertGreater(high - low, width, "one case fewer is not enough")
        for width in (0.2, 0.1, 0.05, 0.02, 0.01):
            self.assertEqual(needed(1.0, width), math.ceil(Z95 * Z95 * (1 - width) / width), "with no failure the width is z squared / (total + z squared)")
        low, high = wilson_interval(0.5 * 40, 40)
        self.assertEqual(needed(0.5, high - low), 40, "an interval exactly as wide as asked is narrow enough")
        self.assertEqual(needed(1.0, 0.8), 1, "one case is tried first, and a perfect score on it is 79 points wide")

    def test_answer_raises_when_no_eval_up_to_the_limit_is_precise_enough(self):
        with self.assertRaises(ValueError) as caught:
            practice_answer.cases_needed(0.5, 0.01, limit=1000)
        self.assertEqual(str(caught.exception), "no eval of up to 1000 cases is that precise")
        self.assertEqual(practice_answer.cases_needed(1.0, 0.05, limit=73), 73, "the limit itself is still tried")
        with self.assertRaises(ValueError):
            practice_answer.cases_needed(1.0, 0.05, limit=72)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import math"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def cases_needed"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        function = "def wilson_interval"
        self.assertEqual(segment(starter, function, "def cases_needed"), segment(text, function, "def overlap("), "the practice has the wilson_interval of the worked example")
        self.assertIn("Z95 = 1.96 ", starter)
        self.assertIn("CASES = 20\n", starter)


def derive_trace():
    """Everything the animation needs, from the real functions: the three
    counts with both intervals, the range the old and the new prompt share,
    the same rates on ten times the cases, the seeded simulation with how
    often each interval holds the true rate, and the practice answer. The
    animation's JavaScript port must reproduce this exactly."""
    rows = []
    for passed in PASSED:
        rows.append({"passed": passed, "rate": f"{passed / CASES:.4f}",
                     "textbook": list(four(textbook_interval(passed, CASES))), "wilson": list(four(wilson_interval(passed, CASES)))})
    old, new = wilson_interval(PASSED[0], CASES), wilson_interval(CASES, CASES)
    more = 10 * CASES
    old_more, new_more = wilson_interval(10 * PASSED[0], more), wilson_interval(more, more)
    histogram = simulate(CASES)
    return {
        "cases": CASES,
        "rows": rows,
        "shared": list(four(overlap(old, new))),
        "failureIn": round(1 / (1 - new[0])),
        "luck": f"{SIMULATION['trueRate'] ** CASES:.4f}",
        "more": {"cases": more, "old": list(four(old_more)), "new": list(four(new_more)), "apart": overlap(old_more, new_more) is None},
        "simulation": {"runs": SIMULATION["runs"], "trueRate": f"{SIMULATION['trueRate']:.4f}",
                       "histogram": {str(passed): count for passed, count in histogram.items()}, "allPass": histogram[CASES],
                       "textbookHolds": holds(textbook_interval, histogram, CASES), "wilsonHolds": holds(wilson_interval, histogram, CASES)},
        "practice": {"perfect": practice_answer.cases_needed(1.0, 0.05), "usual": practice_answer.cases_needed(0.95, 0.10),
                     "points": f"{100 * (new[1] - new[0]):.1f}"},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on evals.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift."""

    def test_evals_fixture_is_the_lesson_input_and_the_seeded_simulation(self):
        fixture = json.loads((FIXTURES / "evals.json").read_text(encoding="utf-8"))
        histogram = simulate(CASES)
        self.assertEqual(fixture, {"cases": CASES, "passed": PASSED, "z": Z95,
                                   "simulation": {**SIMULATION, "histogram": {str(passed): count for passed, count in histogram.items()}}})
        self.assertEqual(sum(histogram.values()), SIMULATION["runs"])

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual(trace["rows"][2], {"passed": 20, "rate": "1.0000", "textbook": ["1.0000", "1.0000"], "wilson": ["0.8389", "1.0000"]})
        self.assertEqual((trace["shared"], trace["failureIn"], trace["luck"]), (["0.8389", "0.9476"], 6, "0.3585"))
        self.assertEqual(trace["more"], {"cases": 200, "old": ["0.7939", "0.8929"], "new": ["0.9812", "1.0000"], "apart": True})
        self.assertEqual((trace["simulation"]["allPass"], trace["simulation"]["textbookHolds"], trace["simulation"]["wilsonHolds"]), (3585, 6396, 9226))
        self.assertEqual(trace["practice"], {"perfect": 73, "usual": 83, "points": "16.1"})


if __name__ == "__main__":
    unittest.main()
