"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every Wilson interval is
compared with the two roots of the equation it solves, found by bisection
(lesson_support.py). The property checks, the exact coverage of both
intervals, and the seeded simulation live beside this file in
test_measurements.py."""
import copy
import json
import math
import statistics
import unittest
from decimal import Decimal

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


def histogram_of(data):
    """An eval's histogram with whole numbers of passes, in the order JavaScript keeps them: ascending."""
    return {int(key): count for key, count in sorted(data["simulation"]["histogram"].items(), key=lambda item: int(item[0]))}


def derive_trace(data=None):
    """Everything the animation needs, from the real functions: the three
    counts with both intervals, the range the old and the new prompt share,
    the same rates on ten times the cases, the seeded simulation with how
    often each interval holds the true rate, and the practice answer. The
    animation's JavaScript port must reproduce this exactly. Given `data`, an
    eval in the shape of evals.json, it traces that eval from its histogram,
    which the tests below pin to the seeded simulation."""
    if data is None:
        cases, passed, rate, runs = CASES, PASSED, SIMULATION["trueRate"], SIMULATION["runs"]
        histogram = simulate(CASES)
    else:
        cases, passed, rate, runs = data["cases"], data["passed"], data["simulation"]["trueRate"], data["simulation"]["runs"]
        histogram = histogram_of(data)
    rows = []
    for count in passed:
        rows.append({"passed": count, "rate": f"{count / cases:.4f}",
                     "textbook": list(four(textbook_interval(count, cases))), "wilson": list(four(wilson_interval(count, cases)))})
    old, new = wilson_interval(passed[0], cases), wilson_interval(cases, cases)
    more = 10 * cases
    old_more, new_more = wilson_interval(10 * passed[0], more), wilson_interval(more, more)
    return {
        "cases": cases,
        "rows": rows,
        "shared": list(four(overlap(old, new))),
        "failureIn": round(1 / (1 - new[0])),
        "luck": f"{rate ** cases:.4f}",
        "more": {"cases": more, "old": list(four(old_more)), "new": list(four(new_more)), "apart": overlap(old_more, new_more) is None},
        "simulation": {"runs": runs, "trueRate": f"{rate:.4f}",
                       "histogram": {str(count): evals for count, evals in histogram.items()}, "allPass": histogram[cases],
                       "textbookHolds": holds(textbook_interval, histogram, cases, rate), "wilsonHolds": holds(wilson_interval, histogram, cases, rate)},
        "practice": {"perfect": practice_answer.cases_needed(1.0, 0.05), "usual": practice_answer.cases_needed(0.95, 0.10),
                     "points": f"{100 * (new[1] - new[0]):.1f}"},
    }


# ----------------------------------------------------- the figure's captions and limits

# After each rest the figure replays two further evals (alternate-inputs.json). What follows mirrors the model's
# captions and its limits (passRateIntervalModel.js), so that this suite states what the figure says of an eval and
# which evals it turns away. The node suite holds the model to the same captions, and to the same evals at the edges.
DURATIONS = {"intro": 4.0, "shipped": 4.4, "luck": 4.6, "wilson": 4.6, "shared": 4.2, "coverage": 4.6, "more": 4.2, "practice": 4.0}
ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen",
        "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"]
TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]
LEFT, W, CHAR = 28, 900, 6.3
AXIS_X, AXIS_END, AXIS_FROM, AXIS_TO = 250, 860, 0.6, 1.05
CASES_MAX, RUNS_MAX, BARS_MAX, SWEEP_MIN = 99, 999999, 7, 8
LIMITS = ["fields", "cases", "passed", "z", "runs", "rate", "histogram", "bars", "consecutive", "sum",
          "shared", "past 100%", "scale", "apart", "place", "sweep", "rounding", "shared label", "captions pace"]
FURTHER_CAPTIONS = [
    [
        "An eval of 25 cases. The old prompt passed 22 of them, and the new one passes all 25. How much does 25 of 25 say about the true pass rate?",
        "What shipped is the rate plus or minus 1.96 standard errors. For 22 and 24 of 25 it runs past 100%, and for 25 of 25 it has no width at all: 100.0% to 100.0%.",
        "Is a perfect score proof? Suppose the true rate is 96%. Of 10,000 simulated evals of 25 cases, 3,558 pass every case. That is the second most likely result.",
        "The Wilson interval is the range of true rates that fit a count. For 25 of 25 it runs from 86.7% to 100.0%: there may be as much as 1 failure in 8.",
        "The intervals for 22 of 25 and 25 of 25 share the range from 86.7% to 95.8%. Twenty-five cases cannot tell the old prompt from the new one.",
        "How often does each interval hold the true rate? In the same 10,000 evals, what the dashboard showed holds it 6,418 times, and the Wilson interval 9,164 times.",
        "Ten times the cases narrow the intervals. 220 of 250 gives 83.4% to 91.5%, and 250 of 250 gives 98.5% to 100.0%. Now the two are apart.",
        "Practice variation: turn the question around. How many cases does a perfect score need before it shows a true rate above 95%? The answer is 73.",
    ],
    [
        "An eval of 40 cases. The old prompt passed 37 of them, and the new one passes all 40. How much does 40 of 40 say about the true pass rate?",
        "What shipped is the rate plus or minus 1.96 standard errors. For 37 and 39 of 40 it runs past 100%, and for 40 of 40 it has no width at all: 100.0% to 100.0%.",
        "Is a perfect score proof? Suppose the true rate is 98%. Of 20,000 simulated evals of 40 cases, 8,787 pass every case. That is the most likely result.",
        "The Wilson interval is the range of true rates that fit a count. For 40 of 40 it runs from 91.2% to 100.0%: there may be as much as 1 failure in 11.",
        "The intervals for 37 of 40 and 40 of 40 share the range from 91.2% to 97.4%. Forty cases cannot tell the old prompt from the new one.",
        "How often does each interval hold the true rate? In the same 20,000 evals, what the dashboard showed holds it 11,199 times, and the Wilson interval 19,081 times.",
        "Ten times the cases narrow the intervals. 370 of 400 gives 89.5% to 94.7%, and 400 of 400 gives 99.0% to 100.0%. Now the two are apart.",
        "Practice variation: turn the question around. How many cases does a perfect score need before it shows a true rate above 95%? The answer is 73.",
    ],
]


def in_words(count):
    """A whole number from 1 to 99 in words, as a caption says it: twenty, twenty-five, forty."""
    return ONES[count] if count < 20 else TENS[count // 10] + (f"-{ONES[count % 10]}" if count % 10 else "")


def percent(value):
    return f"{100 * value:.1f}%"


def span(pair):
    return f"{percent(pair[0])} to {percent(pair[1])}"


def thousands(count):
    return f"{count:,}"


def evals_of(count, kind=""):
    return f"{thousands(count)} {kind}{'eval' if count == 1 else 'evals'}"


def times(count):
    return f"{thousands(count)} {'time' if count == 1 else 'times'}"


def measure(data):
    """The numbers the figure is drawn from, at full precision, as the model's measure() finds them."""
    cases, passed = data["cases"], data["passed"]
    rate = data["simulation"]["trueRate"]
    histogram = histogram_of(data)
    rows = [{"passed": count, "rate": count / cases, "textbook": textbook_interval(count, cases), "wilson": wilson_interval(count, cases)} for count in passed]
    old, fresh = rows[0]["wilson"], wilson_interval(cases, cases)
    more = 10 * cases
    old_more, new_more = wilson_interval(10 * passed[0], more), wilson_interval(more, more)
    return {"cases": cases, "rows": rows, "shared": overlap(old, fresh), "fresh": fresh,
            "more": {"cases": more, "passed": 10 * passed[0], "old": old_more, "new": new_more, "apart": overlap(old_more, new_more) is None},
            "textbookHolds": holds(textbook_interval, histogram, cases, rate), "wilsonHolds": holds(wilson_interval, histogram, cases, rate),
            "perfect": practice_answer.cases_needed(1.0, 0.05)}


def caption_texts(v):
    """The eight captions, from the values they state, each already written as the captions write it."""
    return [
        ("intro", f"An eval of {v['cases']} cases. The old prompt passed {v['old']} of them, and the new one passes all {v['cases']}. How much does {v['cases']} of {v['cases']} say about the true pass rate?"),
        ("shipped", f"What shipped is the rate plus or minus 1.96 standard errors. For {v['old']} and {v['middle']} of {v['cases']} it runs past 100%, and for {v['cases']} of {v['cases']} it has no width at all: {v['fresh textbook']}."),
        ("luck", f"Is a perfect score proof? Suppose the true rate is {v['rate']}%. Of {v['simulated']} of {v['cases']} cases, {v['all pass']} {v['passes']} every case. That is the {v['place']} likely result."),
        ("wilson", f"The Wilson interval is the range of true rates that fit a count. For {v['cases']} of {v['cases']} it runs from {v['fresh low']} to {v['fresh high']}: there may be as much as 1 failure in {v['failure in']}."),
        ("shared", f"The intervals for {v['old']} of {v['cases']} and {v['cases']} of {v['cases']} share the range from {v['shared low']} to {v['shared high']}. {v['words']} cases cannot tell the old prompt from the new one."),
        ("coverage", f"How often does each interval hold the true rate? In the same {v['evals']}, what the dashboard showed holds it {v['textbook times']}, and the Wilson interval {v['wilson times']}."),
        ("more", f"Ten times the cases narrow the intervals. {v['more passed']} of {v['more cases']} gives {v['more old']}, and {v['more cases']} of {v['more cases']} gives {v['more new']}. Now the two are apart."),
        ("practice", f"Practice variation: turn the question around. How many cases does a perfect score need before it shows a true rate above 95%? The answer is {v['perfect']}."),
    ]


def captions(data):
    """The captions the figure gives an eval, as (step, caption) pairs."""
    found = measure(data)
    cases, rows, more = found["cases"], found["rows"], found["more"]
    histogram = histogram_of(data)
    runs, rate = data["simulation"]["runs"], data["simulation"]["trueRate"]
    counts = sorted(histogram, key=lambda count: -histogram[count])
    return caption_texts({
        "cases": cases, "old": rows[0]["passed"], "middle": rows[1]["passed"], "fresh textbook": span(rows[2]["textbook"]),
        "rate": f"{100 * rate:.0f}", "simulated": evals_of(runs, "simulated "), "all pass": thousands(histogram[cases]),
        "passes": "passes" if histogram[cases] == 1 else "pass", "place": ["most", "second most", "third most"][counts.index(cases)],
        "fresh low": percent(found["fresh"][0]), "fresh high": percent(found["fresh"][1]), "failure in": round(1 / (1 - found["fresh"][0])),
        "shared low": percent(found["shared"][0]), "shared high": percent(found["shared"][1]), "words": in_words(cases).capitalize(),
        "evals": evals_of(runs), "textbook times": times(found["textbookHolds"]), "wilson times": times(found["wilsonHolds"]),
        "more passed": more["passed"], "more cases": more["cases"], "more old": span(more["old"]), "more new": span(more["new"]), "perfect": found["perfect"],
    })


def x_of(rate):
    return AXIS_X + (rate - AXIS_FROM) / (AXIS_TO - AXIS_FROM) * (AXIS_END - AXIS_X)


def is_int(value):
    """A whole number as JavaScript's Number.isInteger sees it: JSON's 20.0 is the number 20 there."""
    return not isinstance(value, bool) and isinstance(value, (int, float)) and math.isfinite(value) and float(value).is_integer()


def is_count(value):
    return is_int(value) and value >= 0


def prints_apart(value, digits):
    """True when JavaScript's toFixed and Python's format print `value` apart at `digits` decimals: exactly halfway,
    after an even digit, where toFixed rounds up and Python rounds to the even digit."""
    whole, _, fraction = format(Decimal(value), "f").partition(".")
    fraction = fraction.ljust(digits + 1, "0")
    before = fraction[digits - 1] if digits else whole[-1]
    return fraction[digits:].rstrip("0") == "5" and int(before) % 2 == 0


def normalized(data):
    """The eval as JavaScript reads it: whole numbers written as 20.0 are 20."""
    simulation = data["simulation"]
    return {**data, "cases": int(data["cases"]), "passed": [int(count) for count in data["passed"]],
            "simulation": {**simulation, "runs": int(simulation["runs"]), "histogram": {key: int(count) for key, count in simulation["histogram"].items()}}}


def limits_broken(data):
    """Every limit the eval breaks, in the model's order: the model refuses the eval at the first, with its reason. A
    fault that leaves nothing to measure ends the list where the model could not go on."""
    if not (isinstance(data, dict) and sorted(data) == sorted(["cases", "passed", "z", "simulation"]) and isinstance(data["simulation"], dict)
            and sorted(data["simulation"]) == sorted(["seed", "runs", "trueRate", "histogram"])):
        return ["fields"]
    cases = data["cases"]
    if not (is_int(cases) and 1 <= cases <= CASES_MAX):
        return ["cases"]
    broken = []
    passed = data["passed"]
    if not (isinstance(passed, list) and len(passed) == 3 and all(is_count(count) for count in passed) and passed[0] < passed[1] < passed[2] == cases):
        broken.append("passed")
    if isinstance(data["z"], bool) or data["z"] != 1.96:
        broken.append("z")
    simulation = data["simulation"]
    runs, rate, histogram = simulation["runs"], simulation["trueRate"], simulation["histogram"]
    if not (is_int(runs) and 1 <= runs <= RUNS_MAX):
        broken.append("runs")
    if not (not isinstance(rate, bool) and isinstance(rate, (int, float)) and math.isfinite(rate) and abs(100 * rate - round(100 * rate)) < 1e-9
            and 1 <= round(100 * rate) <= 99):
        broken.append("rate")

    def plain(key):
        return key == "0" or (key[:1] in "123456789" and key.isascii() and key.isdigit())

    if not (isinstance(histogram, dict) and histogram and all(plain(key) and int(key) <= cases and is_int(count) and count >= 1 for key, count in histogram.items())):
        return broken + ["histogram"]
    keys = sorted(int(key) for key in histogram)
    if len(keys) > BARS_MAX:
        broken.append("bars")
    if not (keys[-1] == cases and all(key == keys[index - 1] + 1 for index, key in enumerate(keys) if index)):
        broken.append("consecutive")
    if is_int(runs) and sum(histogram.values()) != runs:
        broken.append("sum")
    if broken:
        return broken
    return run_broken(normalized(data))


def run_broken(data):
    """The limits on what the eval measures, in the model's order."""
    found = measure(data)
    cases, rows, shared, fresh, more = found["cases"], found["rows"], found["shared"], found["fresh"], found["more"]
    rate = data["simulation"]["trueRate"]
    histogram = histogram_of(data)
    if shared is None:
        return ["shared"]
    broken = []
    if not (rows[0]["textbook"][1] > 1 and rows[1]["textbook"][1] > 1):
        broken.append("past 100%")
    if any(low < AXIS_FROM or high > AXIS_TO for row in rows for low, high in (row["textbook"], row["wilson"])):
        broken.append("scale")
    if not more["apart"]:
        broken.append("apart")
    counts = sorted(histogram, key=lambda count: -histogram[count])
    alike = sum(1 for count in histogram.values() if count == histogram[cases]) - 1
    if counts.index(cases) > 2 or alike:
        broken.append("place")
    if found["perfect"] - cases < SWEEP_MIN - 1:
        broken.append("sweep")
    printed = [value for row in rows for value in (row["rate"], *row["textbook"], *row["wilson"])] + [*shared, *more["old"], *more["new"]]
    ties = [(value, 4) for value in printed] + [(100 * value, 1) for value in printed] + [
        (rate ** cases, 4), (rate, 4), (100 * (fresh[1] - fresh[0]), 1), (1 / (1 - fresh[0]), 0)]
    if any(prints_apart(value, digits) for value, digits in ties):
        broken.append("rounding")
    label = f"both prompts fit a true rate from {percent(shared[0])} to {percent(shared[1])}"
    middle = (x_of(shared[0]) + x_of(shared[1])) / 2
    if middle - len(label) * CHAR / 2 < LEFT or middle + len(label) * CHAR / 2 > W - LEFT:
        broken.append("shared label")
    if broken:
        return broken
    if max(len(caption) / DURATIONS[kind] for kind, caption in captions(data)) > 60:
        broken.append("captions pace")
    return broken


def limit_cases():
    """Evals at the edges of the limits, each with every limit it breaks in the model's order (an empty list: drawn).
    The node suite builds the same evals and expects the model to refuse each at the first, with its reason."""
    own = json.loads((FIXTURES / "evals.json").read_text(encoding="utf-8"))
    quarter, forty = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))

    def but(base, **changes):
        return {**copy.deepcopy(base), **copy.deepcopy(changes)}

    def simulated(base, **changes):
        changed = copy.deepcopy(base)
        changed["simulation"].update(copy.deepcopy(changes))
        return changed

    def counted(base, histogram):
        """`base` with this histogram, and as many runs as it holds."""
        return simulated(base, histogram=histogram, runs=sum(histogram.values()))

    def renamed(base, old, new):
        return {(new if key == old else key): value for key, value in copy.deepcopy(base).items()}

    def without(base, name):
        return {key: value for key, value in copy.deepcopy(base).items() if key != name}

    def eval_of(cases, passed, histogram, rate=0.95):
        return {"cases": cases, "passed": passed, "z": 1.96, "simulation": {"seed": 1, "runs": sum(histogram.values()), "trueRate": rate, "histogram": histogram}}

    def ending(cases):
        """A histogram of three bars whose perfect score is the most common result."""
        return {str(cases - 2): 1500, str(cases - 1): 3800, str(cases): 4700}

    hist = own["simulation"]["histogram"]
    no_seed = copy.deepcopy(own)
    del no_seed["simulation"]["seed"]
    return [
        # Drawn: the lesson's eval, the two further evals, and evals at an edge.
        ("the lesson's eval", own, []),
        ("twenty-five cases at 96%", quarter, []),
        ("forty cases at 98%", forty, []),
        ("nineteen cases, the fewest the scale holds", eval_of(19, [16, 18, 19], ending(19)), []),
        ("forty-three cases, the most the label of the shared range holds", eval_of(43, [40, 42, 43], ending(43)), []),
        ("thirty-eight cases, the most with the old prompt two short", eval_of(38, [36, 37, 38], ending(38)), []),
        ("thirty-two cases, where every rate prints alike", eval_of(32, [30, 31, 32], ending(32)), []),
        ("a middle count two short", but(own, passed=[17, 18, 20]), []),
        ("a perfect score that is the third most common result", counted(own, {"18": 3700, "19": 3800, "20": 2500}), []),
        ("seven bars", counted(own, {"14": 3, **hist}), []),
        ("999,999 runs", counted(own, {"15": 1900, "16": 11800, "17": 63700, "18": 186300, "19": 377800, "20": 358499}), []),
        ("a simulation of one eval", counted(own, {"20": 1}), []),
        ("one eval that passes every case, and one that does not", counted(own, {"19": 2, "20": 1}), []),
        ("a true rate of 1%", simulated(own, trueRate=0.01), []),
        ("a true rate of 99%", simulated(own, trueRate=0.99), []),
        ("an eval written with whole numbers as 20.0", but(own, cases=20.0, passed=[17.0, 19.0, 20.0]), []),
        # Refused, at the first limit each breaks.
        ("an eval without z", without(own, "z"), ["fields"]),
        ("an eval with a field more", but(own, seed=1201), ["fields"]),
        ("an eval whose cases are named total", renamed(own, "cases", "total"), ["fields"]),
        ("a simulation without its seed", no_seed, ["fields"]),
        ("a simulation whose seed is named rngSeed", but(own, simulation=renamed(own["simulation"], "seed", "rngSeed")), ["fields"]),
        ("a simulation that is a list", but(own, simulation=[1201, 10000, 0.95, hist]), ["fields"]),
        ("an eval that is a list", [20, [17, 19, 20], 1.96], ["fields"]),
        ("no eval at all", None, ["fields"]),
        ("no cases", but(own, cases=0), ["cases"]),
        ("a hundred cases", but(own, cases=100), ["cases"]),
        ("twenty and a half cases", but(own, cases=20.5), ["cases"]),
        ("cases written as text", but(own, cases="20"), ["cases"]),
        ("two counts", but(own, passed=[17, 20]), ["passed"]),
        ("four counts", but(own, passed=[17, 19, 20, 21]), ["passed"]),
        ("counts out of order", but(own, passed=[19, 17, 20]), ["passed"]),
        ("a new prompt that fails a case", but(own, passed=[17, 18, 19]), ["passed"]),
        ("an old prompt as good as the middle count", but(own, passed=[19, 19, 20]), ["passed"]),
        ("a middle count that passes every case", but(own, passed=[17, 20, 20]), ["passed"]),
        ("a count that is not whole", but(own, passed=[17, 19.5, 20]), ["passed"]),
        ("a negative count", but(own, passed=[-1, 19, 20]), ["passed"]),
        ("z of 2", but(own, z=2), ["z"]),
        ("z written as text", but(own, z="1.96"), ["z"]),
        ("no runs", simulated(own, runs=0), ["runs", "sum"]),
        ("a million runs", counted(own, {**hist, "20": 993585}), ["runs"]),
        ("runs that are not whole", simulated(own, runs=10000.5), ["runs"]),
        ("a true rate of 95.5%", simulated(own, trueRate=0.955), ["rate"]),
        ("a true rate of 100%", simulated(own, trueRate=1), ["rate"]),
        ("a true rate of 0%", simulated(own, trueRate=0), ["rate"]),
        ("a true rate written as text", simulated(own, trueRate="0.95"), ["rate"]),
        ("a histogram that is a list", simulated(own, histogram=list(hist.values())), ["histogram"]),
        ("a number of passes written 020", counted(own, {**{key: count for key, count in hist.items() if key != "20"}, "020": hist["20"]}), ["histogram"]),
        ("more passes than cases", counted(own, {**hist, "21": 5}), ["histogram"]),
        ("a number of passes that no eval has", simulated(own, histogram={**hist, "14": 0}), ["histogram"]),
        ("a count of evals that is not whole", simulated(own, histogram={**hist, "15": 19.5}), ["histogram"]),
        ("a negative number of passes", counted(own, {"-1": 1, **hist}), ["histogram"]),
        ("a number of passes that is not whole", counted(own, {**hist, "19.5": 2}), ["histogram"]),
        ("eight bars", counted(own, {"13": 1, "14": 1, **hist}), ["bars"]),
        ("a gap in the histogram", counted(own, {key: count for key, count in hist.items() if key != "17"}), ["consecutive"]),
        ("a histogram that stops short of a perfect score", counted(own, {key: count for key, count in hist.items() if key != "20"}), ["consecutive"]),
        ("an empty histogram", simulated(own, histogram={}), ["histogram"]),
        ("a histogram one eval short of the runs", simulated(own, runs=10001), ["sum"]),
        ("an old prompt far behind", but(own, passed=[10, 19, 20]), ["shared"]),
        ("an old prompt four cases short", but(own, passed=[16, 19, 20]), ["past 100%", "scale"]),
        ("eighteen cases, whose middle count ends past 105%", eval_of(18, [15, 17, 18], ending(18)), ["scale"]),
        ("seventeen cases, whose old prompt starts below 60%", eval_of(17, [14, 15, 17], ending(17)), ["scale"]),
        ("a perfect score that is the fourth most common result", counted(own, {**hist, "20": 600}), ["place"]),
        ("a perfect score as common as another result", counted(own, {**hist, "20": 3778}), ["place"]),
        ("sixty-six cases", eval_of(66, [63, 65, 66], ending(66)), ["shared label"]),
        ("sixty-seven cases", eval_of(67, [64, 66, 67], ending(67)), ["sweep", "shared label"]),
        ("thirty-two cases, where 29 of 32 is 0.90625", eval_of(32, [29, 31, 32], ending(32)), ["rounding"]),
        ("forty-four cases", eval_of(44, [41, 43, 44], ending(44)), ["shared label"]),
        ("thirty-nine cases with the old prompt two short", eval_of(39, [37, 38, 39], ending(39)), ["shared label"]),
        ("several limits at once", simulated(but(own, z=2), runs=0, trueRate=1.5), ["z", "runs", "rate", "sum"]),
    ]


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on evals.json and replays expected-trace.json,
    and after each rest on the two evals of alternate-inputs.json, which replay
    alternate-traces.json; all are pinned to the lesson files here, so the
    picture cannot drift."""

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


    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further evals (alternate-inputs.json): twenty-five cases with a true
        rate of 96%, then forty cases with a true rate of 98% in twenty thousand runs. Each histogram is what the
        seeded simulation gives, each trace (alternate-traces.json) is what the real functions give, and the
        captions say what was measured."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        for data in inputs:
            simulation = data["simulation"]
            histogram = simulate(data["cases"], simulation["seed"], simulation["runs"], simulation["trueRate"])
            self.assertEqual(simulation["histogram"], {str(count): evals for count, evals in histogram.items()}, "the histogram is the seeded simulation's")
            self.assertEqual((sum(histogram.values()), data["z"]), (simulation["runs"], Z95))
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = json.loads((FIXTURES / "evals.json").read_text(encoding="utf-8"))
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own eval is traced as before")
        for data in [own, *inputs]:
            self.assertEqual(limits_broken(data), [])
        features = [(data["cases"], data["passed"], data["simulation"]["trueRate"], data["simulation"]["runs"], data["simulation"]["seed"], trace["simulation"]["allPass"],
                     trace["shared"], trace["failureIn"], trace["more"]["old"], trace["simulation"]["textbookHolds"], trace["simulation"]["wilsonHolds"], trace["practice"]["points"])
                    for data, trace in zip(inputs, traces)]
        self.assertEqual(features, [(25, [22, 24, 25], 0.96, 10000, 1301, 3558, ["0.8668", "0.9583"], 8, ["0.8339", "0.9146"], 6418, 9164, "13.3"),
                                    (40, [37, 39, 40], 0.98, 20000, 1401, 8787, ["0.9124", "0.9742"], 11, ["0.8950", "0.9470"], 11199, 19081, "8.8")])
        self.assertEqual([[caption for _, caption in captions(data)] for data in inputs], FURTHER_CAPTIONS)
        self.assertEqual(captions(own)[4][1], "The intervals for 17 of 20 and 20 of 20 share the range from 83.9% to 94.8%. Twenty cases cannot tell the old prompt from the new one.",
                         "the lesson's own caption names its twenty cases as before")
        for data in inputs:
            for kind, caption in captions(data):
                self.assertLessEqual(len(caption) / DURATIONS[kind], 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")
        # The place the captions give a perfect score is its place in the true distribution of passes too: the second
        # most likely result of twenty cases at 95% and of twenty-five at 96%, and the most likely of forty at 98%.
        for data, place in zip([own, *inputs], (1, 1, 0)):
            cases, rate = data["cases"], data["simulation"]["trueRate"]
            chance = {count: math.comb(cases, count) * rate ** count * (1 - rate) ** (cases - count) for count in range(cases + 1)}
            self.assertEqual(sorted(chance, key=lambda count: -chance[count]).index(cases), place)
            self.assertEqual(captions(data)[2][1].endswith(f"That is the {['most', 'second most'][place]} likely result."), True)

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each eval at an edge is drawn, or refused at the limit it breaks: the same evals as the node suite, whose
        model refuses each at the first of these keys, with its reason. Two limits stand behind the others and refuse
        nothing they let through, as the next test shows."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (69, 69))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        drawn = {name: normalized(data) for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 16)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS) - {"apart", "captions pace"}, "every limit but two refuses an eval first")
        # The edges of the scale and of the label of the shared range: nineteen cases is the fewest that the scale
        # holds, and eighteen are refused; forty-three cases the most whose label ends inside 872 px, and forty-four
        # are refused, as are thirty-nine with the old prompt two short.
        def label_ends(data):
            shared = measure(data)["shared"]
            middle = (x_of(shared[0]) + x_of(shared[1])) / 2
            half = len(f"both prompts fit a true rate from {percent(shared[0])} to {percent(shared[1])}") * CHAR / 2
            return round(middle - half, 1), round(middle + half, 1)
        named = {name: data for name, data, _ in cases}
        self.assertEqual([label_ends(named[name]) for name in ("forty-three cases, the most the label of the shared range holds", "forty-four cases",
                                                                "thirty-eight cases, the most with the old prompt two short", "thirty-nine cases with the old prompt two short")],
                         [(569.2, 871.6), (570.7, 873.1), (568.9, 871.3), (570.6, 873.0)])
        self.assertEqual(textbook_interval(17, 18)[1] > 1.05, True)
        self.assertEqual(round(wilson_interval(14, 17)[0], 4), 0.5897)
        self.assertEqual(round(textbook_interval(18, 19)[1], 4), 1.0478)
        # A count of one reads as one, and the trace of an eval written with 20.0 for 20 is the lesson's.
        self.assertEqual([caption for kind, caption in captions(drawn["a simulation of one eval"]) if kind in ("luck", "coverage")],
                         ["Is a perfect score proof? Suppose the true rate is 95%. Of 1 simulated eval of 20 cases, 1 passes every case. That is the most likely result.",
                          "How often does each interval hold the true rate? In the same 1 eval, what the dashboard showed holds it 0 times, and the Wilson interval 1 time."])
        self.assertEqual(captions(drawn["one eval that passes every case, and one that does not"])[2][1],
                         "Is a perfect score proof? Suppose the true rate is 95%. Of 3 simulated evals of 20 cases, 1 passes every case. That is the second most likely result.")
        self.assertTrue(captions(drawn["a perfect score that is the third most common result"])[2][1].endswith(" 2,500 pass every case. That is the third most likely result."))
        self.assertEqual([captions(drawn[name])[4][1].split(". ")[1] for name in ("nineteen cases, the fewest the scale holds", "forty-three cases, the most the label of the shared range holds")],
                         ["Nineteen cases cannot tell the old prompt from the new one.", "Forty-three cases cannot tell the old prompt from the new one."])
        self.assertEqual(derive_trace(drawn["an eval written with whole numbers as 20.0"]), derive_trace())
        self.assertEqual(prints_apart(29 / 32, 4), True)
        self.assertEqual([f"{29 / 32:.4f}", f"{0.90625:.4f}"], ["0.9062", "0.9062"], "Python rounds the tie to the even digit, where toFixed gives 0.9063")
        for name, data in drawn.items():
            with self.subTest(name):
                self.assertLessEqual(max(len(caption) / DURATIONS[kind] for kind, caption in captions(data)), 60)

    def test_the_two_limits_that_stand_behind_the_others_refuse_nothing_they_let_through(self):
        """The model checks that ten times the cases set the two prompts apart, and that no caption is read faster than
        60 characters a second; neither can refuse an eval that the other limits let through. The counts are whole and
        rise, so the old count is at least two short of the new one, and then ten times the cases set them apart in
        every eval of up to 99 cases. No caption, with the widest values the limits allow, is read at 37 characters a
        second. And what the model's comments claim holds: once the old count runs past 100% it is at most three short,
        and its interval shares a range with the new one; the middle count then runs past 100% as well; ten times the
        cases only raise a low end; and one failure in so many cases never falls halfway between two whole numbers."""
        for cases in range(2, CASES_MAX + 1):
            for old in range(cases - 1):
                self.assertIsNone(overlap(wilson_interval(10 * old, 10 * cases), wilson_interval(10 * cases, 10 * cases)), (old, cases))
                if textbook_interval(old, cases)[1] > 1:
                    self.assertGreaterEqual(old, cases - 3)
                    self.assertIsNotNone(overlap(wilson_interval(old, cases), wilson_interval(cases, cases)))
                    for middle in range(old + 1, cases):
                        self.assertGreater(textbook_interval(middle, cases)[1], 1)
            for passed in range(cases + 1):
                self.assertGreaterEqual(wilson_interval(10 * passed, 10 * cases)[0], wilson_interval(passed, cases)[0])
            self.assertFalse(prints_apart(1 / (1 - wilson_interval(cases, cases)[0]), 0))
        longest = max((in_words(count) for count in range(1, CASES_MAX + 1)), key=len)
        self.assertEqual(longest, "seventy-three")
        widest = caption_texts({"cases": 99, "old": 97, "middle": 98, "fresh textbook": "100.0% to 100.0%", "rate": "99", "simulated": "999,999 simulated evals",
                                "all pass": "999,999", "passes": "passes", "place": "second most", "fresh low": "100.0%", "fresh high": "100.0%", "failure in": 99,
                                "shared low": "100.0%", "shared high": "100.0%", "words": longest.capitalize(), "evals": "999,999 evals",
                                "textbook times": "999,999 times", "wilson times": "999,999 times", "more passed": 990, "more cases": 990,
                                "more old": "100.0% to 100.0%", "more new": "100.0% to 100.0%", "perfect": 73})
        self.assertEqual([kind for kind, _ in widest], list(DURATIONS))
        self.assertLess(max(len(caption) / DURATIONS[kind] for kind, caption in widest), 37)


if __name__ == "__main__":
    unittest.main()
