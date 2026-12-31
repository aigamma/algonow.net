"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every value of the corrected
curve is compared with a weighted mean written out in full, which has no
running value in it (lesson_support.py). The last pin the page's animation,
its further inputs and the limits of what it can draw. The seeded property
checks and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import json
import math
import unittest
from fractions import Fraction

from lesson_support import FIXTURES, PACKAGE, ends, expected, last_line_of, run_alone, run_source_alone, spikes_in_full, weighted_mean
from loss_average import practice_answer
from loss_average.solution import BETA, LOSSES, smoothed, smoothed_shipped, steps_until_close

STEPS = range(1, len(LOSSES) + 1)


def two(curve):
    """A curve the way the lesson prints it."""
    return [f"{value:.2f}" for value in curve]


def rises(curve):
    """The steps at which a curve is above its value of the step before."""
    return [step for step in range(2, len(curve) + 1) if curve[step - 1] > curve[step - 2]]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_losses_that_fall_with_noise(self):
        self.assertEqual((len(LOSSES), BETA), (12, 0.9))
        self.assertEqual((LOSSES[0], LOSSES[-1], min(LOSSES), max(LOSSES)), (2.31, 1.90, 1.90, 2.35))
        self.assertEqual(rises(LOSSES), [3, 5, 7, 9, 11], "the loss itself goes up at five of the eleven steps, and still falls")
        for loss in LOSSES:
            self.assertEqual(loss, round(loss, 2))

    def test_the_corrected_average_is_a_weighted_mean_written_out_in_full(self):
        for beta in (0.0, 0.5, 0.9, 0.99):
            got, want = smoothed(LOSSES, beta), weighted_mean(LOSSES, beta)
            self.assertEqual(len(got), len(want))
            for one, other in zip(got, want):
                self.assertAlmostEqual(one, other, places=12)
        self.assertEqual(two(smoothed(LOSSES, BETA)), ["2.31", "2.29", "2.31", "2.28", "2.27", "2.23", "2.22", "2.18", "2.16", "2.13", "2.11", "2.08"])
        self.assertEqual(two(smoothed_shipped(LOSSES, BETA)), ["0.23", "0.44", "0.63", "0.78", "0.93", "1.05", "1.16", "1.24", "1.33", "1.39", "1.45", "1.49"])

    def test_after_one_step_the_corrected_average_is_the_first_loss(self):
        self.assertAlmostEqual(smoothed(LOSSES, BETA)[0], 2.31, places=12)
        for beta in (0.0, 0.5, 0.9, 0.99, 0.999):
            for loss in (0.01, 2.51, 9.99, 123.456):
                self.assertAlmostEqual(smoothed([loss], beta)[0], loss, delta=loss * 1e-12)
        # Equal on paper is not always equal in floats, which is why the file compares with a tolerance.
        self.assertNotEqual(smoothed([2.51], 0.9)[0], 2.51)
        self.assertEqual(repr(smoothed([2.51], 0.9)[0]), "2.5100000000000002")
        self.assertEqual(sum(smoothed([cents / 100], 0.9)[0] != cents / 100 for cents in range(1, 1000)), 150,
                         "of the 999 losses with two decimals below 10, this many do not come back as the same float")

    def test_a_loss_that_does_not_change_is_its_own_average(self):
        for beta in (0.5, 0.9, 0.99):
            for value in smoothed([2.0] * 50, beta):
                self.assertAlmostEqual(value, 2.0, places=12)
        shipped = smoothed_shipped([2.0] * 50, 0.9)
        self.assertEqual(two(shipped[:3]), ["0.20", "0.38", "0.54"])
        self.assertEqual(rises(shipped), list(range(2, 51)), "as shipped, a loss that does not change looks like one that rises")
        self.assertLess(shipped[-1], 2.0)

    def test_the_corrected_average_stays_between_the_smallest_and_the_largest_loss_so_far(self):
        right = smoothed(LOSSES, BETA)
        for count in STEPS:
            self.assertTrue(min(LOSSES[:count]) - 1e-12 <= right[count - 1] <= max(LOSSES[:count]) + 1e-12, count)
        shipped = smoothed_shipped(LOSSES, BETA)
        self.assertLess(max(shipped), min(LOSSES), "as shipped, every value of the curve is below every loss of the run")
        self.assertEqual((f"{max(shipped):.2f}", f"{min(LOSSES):.2f}"), ("1.49", "1.90"))

    def test_as_shipped_the_curve_is_the_corrected_one_times_the_share_that_is_filled(self):
        shipped, right = smoothed_shipped(LOSSES, BETA), smoothed(LOSSES, BETA)
        for step in STEPS:
            self.assertAlmostEqual(shipped[step - 1], right[step - 1] * (1 - BETA ** step), places=12)
        self.assertEqual([f"{1 - BETA ** step:.0%}" for step in STEPS], ["10%", "19%", "27%", "34%", "41%", "47%", "52%", "57%", "61%", "65%", "69%", "72%"])
        # The division that the figure shows in three decimals gives the value it shows in two.
        for step in STEPS:
            shown = float(f"{shipped[step - 1]:.3f}") / float(f"{1 - BETA ** step:.3f}")
            self.assertEqual(f"{shown:.2f}", f"{right[step - 1]:.2f}", step)

    def test_as_shipped_the_curve_rises_at_every_step_while_the_loss_falls(self):
        shipped, right = smoothed_shipped(LOSSES, BETA), smoothed(LOSSES, BETA)
        self.assertEqual(rises(shipped), list(range(2, 13)), "11 of 11 steps")
        self.assertEqual(rises(right), [3], "the corrected curve goes up once, after the loss of 2.35")
        self.assertEqual((two(shipped)[0], two(shipped)[-1], two(right)[0], two(right)[-1]), ("0.23", "1.49", "2.31", "2.08"))

        def jump(curve):
            return max(abs(curve[step] - curve[step - 1]) for step in range(1, len(curve)))
        self.assertEqual((f"{jump(LOSSES):.2f}", f"{jump(right):.2f}"), ("0.16", "0.04"), "the largest change from one step to the next")

    def test_a_beta_of_zero_is_no_smoothing_at_all(self):
        self.assertEqual(smoothed(LOSSES, 0.0), LOSSES)
        self.assertEqual(smoothed_shipped(LOSSES, 0.0), LOSSES)
        self.assertEqual(smoothed(LOSSES, 0), LOSSES, "a whole number works as well")

    def test_a_beta_outside_its_range_is_refused(self):
        for beta in (1.0, 1, 1.5, -0.1):
            with self.assertRaisesRegex(ValueError, r"^beta has to be at least 0 and below 1$"):
                smoothed(LOSSES, beta)
        with self.assertRaises(ValueError):
            smoothed([], 1.0)
        self.assertEqual(1 - 1.0 ** 3, 0.0, "with a beta of 1 the share that is filled is 0, and the division would fail")
        self.assertEqual(smoothed_shipped(LOSSES, 1.0)[-1], 0.0, "as shipped, a beta of 1 keeps the curve at 0 and says nothing")
        self.assertAlmostEqual(smoothed(LOSSES, 0.999)[0], 2.31, places=9)

    def test_steps_until_close_is_the_first_step_within_the_tolerance(self):
        self.assertEqual([ends(steps_until_close, 0.9, 0.05), ends(steps_until_close, 0.99, 0.05), ends(steps_until_close, 0.999, 0.05)], [29, 299, 2995])
        self.assertEqual([ends(steps_until_close, 0.9, 0.01), ends(steps_until_close, 0.5, 0.05), ends(steps_until_close, 0.5, 0.25), ends(steps_until_close, 0.0, 0.05),
                          ends(steps_until_close, 0.9, 0.9), ends(steps_until_close, 0.9, 2)], [44, 5, 2, 1, 1, 1])
        # Read off the two curves themselves, on a loss that does not change.
        for beta, tolerance in ((0.9, 0.05), (0.99, 0.05), (0.9, 0.01), (0.5, 0.05), (0.8, 0.2)):
            shipped, right = smoothed_shipped([2.0] * 400, beta), smoothed([2.0] * 400, beta)
            first = next(step for step in range(1, 401) if (right[step - 1] - shipped[step - 1]) / right[step - 1] <= tolerance)
            self.assertEqual(ends(steps_until_close, beta, tolerance), first, (beta, tolerance))

    def test_what_would_never_end_is_refused_and_does_not_hang(self):
        refusal = "ValueError: beta has to be at least 0 and below 1, and the tolerance above 0"
        for call in ("steps_until_close(1.0, 0.05)", "steps_until_close(1.5, 0.05)", "steps_until_close(0.9, -1)",
                     "steps_until_close(0.9, 0)", "steps_until_close(-0.5, 0.05)"):
            self.assertEqual(last_line_of(call, seconds=6), refusal, call)
        self.assertEqual(last_line_of("print(steps_until_close(0.9, 0.05))"), "29")
        self.assertEqual(last_line_of("while True:\n    pass", seconds=2), "did not end", "which is what a loop that never ends looks like here")

    def test_one_value_for_each_loss_in_a_new_list_and_the_input_is_not_modified(self):
        losses = list(LOSSES)
        first, second = smoothed(LOSSES, BETA), smoothed(LOSSES, BETA)
        self.assertEqual(first, second)
        self.assertIsNot(first, second)
        self.assertEqual((len(first), len(smoothed_shipped(LOSSES, BETA))), (12, 12))
        ends(steps_until_close, BETA, 0.05)
        practice_answer.spikes(LOSSES, first, 2)
        self.assertEqual(LOSSES, losses)
        self.assertEqual((smoothed([], BETA), smoothed_shipped([], BETA)), ([], []))
        self.assertEqual(smoothed((2.0, 4.0), 0.5), [2.0, 10 / 3], "a tuple of losses works as well as a list")


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its spikes replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def spikes(losses, curve, factor):")
        end = starter.index("def numbered(steps):")
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: step 7 has a loss of 5.20, more than 2 times the average of 2.23 before it; got the steps: none\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_compares_with_the_value_at_the_step_itself(self):
        including = '''def spikes(losses, curve, factor):
    found = []
    for index in range(len(losses)):
        if losses[index] > factor * curve[index]:
            found.append(index + 1)
    return found'''
        self.assertEqual(self.first_line_of(including), "NOT OK: step 7 has a loss of 5.20, more than 2 times the average of 2.23 before it; got the steps: none")

    def test_starter_check_catches_a_version_that_counts_the_steps_from_zero(self):
        from_zero = '''def spikes(losses, curve, factor):
    found = []
    for index in range(1, len(losses)):
        if losses[index] > factor * curve[index - 1]:
            found.append(index)
    return found'''
        self.assertEqual(self.first_line_of(from_zero), "NOT OK: step 7 has a loss of 5.20, more than 2 times the average of 2.23 before it; got the steps: 6")

    def test_starter_check_catches_a_version_that_compares_the_first_loss_with_zero(self):
        with_zero = '''def spikes(losses, curve, factor):
    found = []
    before = 0.0
    for index in range(len(losses)):
        if losses[index] > factor * before:
            found.append(index + 1)
        before = curve[index]
    return found'''
        self.assertEqual(self.first_line_of(with_zero), "NOT OK: the first step has no losses before it, and is never a spike; got the steps: 1 7")

    def test_starter_check_catches_a_version_that_leaves_the_factor_out(self):
        no_factor = '''def spikes(losses, curve, factor):
    found = []
    for index in range(1, len(losses)):
        if losses[index] > curve[index - 1]:
            found.append(index + 1)
    return found'''
        self.assertEqual(self.first_line_of(no_factor), "NOT OK: step 7 is the only spike in this run; got the steps: 3 7")

    def test_starter_check_catches_a_version_whose_first_loss_reads_the_last_value_of_the_curve(self):
        wrapped = '''def spikes(losses, curve, factor):
    found = []
    for index in range(len(losses)):
        if losses[index] > factor * curve[index - 1]:
            found.append(index + 1)
    return found'''
        self.assertEqual(self.first_line_of(wrapped), "NOT OK: with a factor of 3 this run has no spike, and in the losses 9.0, 1.0, 1.0, 5.0 with a beta of 0.5 the only spike is step 4; got the steps: none, and: 1 4")

    def test_starter_check_catches_a_version_with_the_factor_written_into_it_or_a_curve_of_its_own(self):
        fixed_factor = '''def spikes(losses, curve, factor):
    found = []
    for index in range(1, len(losses)):
        if losses[index] > 2 * curve[index - 1]:
            found.append(index + 1)
    return found'''
        self.assertTrue(self.first_line_of(fixed_factor).endswith("the only spike is step 4; got the steps: 7, and: 4"))
        own_curve = '''def spikes(losses, curve, factor):
    curve = smoothed(losses, BETA)
    found = []
    for index in range(1, len(losses)):
        if losses[index] > factor * curve[index - 1]:
            found.append(index + 1)
    return found'''
        self.assertTrue(self.first_line_of(own_curve).endswith("the only spike is step 4; got the steps: none, and: none"))

    def test_a_version_that_walks_two_lists_side_by_side_also_prints_the_expected_output(self):
        other = '''def spikes(losses, curve, factor):
    found = []
    step = 2
    for loss, before in zip(losses[1:], curve):
        if loss > factor * before:
            found.append(step)
        step += 1
    return found'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_finds_the_losses_far_above_the_value_of_the_curve_before_them(self):
        spikes, run = practice_answer.spikes, practice_answer.RUN
        curve, old = practice_answer.smoothed(run, BETA), practice_answer.smoothed_shipped(run, BETA)
        self.assertEqual(run[:6] + run[7:], LOSSES[:6] + LOSSES[7:], "the run of the practice is the run of the worked example with one loss changed")
        self.assertEqual((run[6], f"{curve[5]:.2f}", f"{run[6] / curve[5]:.2f}"), (5.20, "2.23", "2.33"))
        self.assertEqual(f"{curve[6]:.2f}", "2.80", "with the spike in it, the average is so high that 5.20 is no longer more than twice it")
        self.assertFalse(run[6] > 2 * curve[6])
        self.assertEqual((spikes(run, curve, 2), spikes(run, curve, 2.3), spikes(run, curve, 2.4), spikes(run, curve, 3)), ([7], [7], [], []))
        self.assertEqual(spikes(run, old, 2), [2, 3, 4, 5, 6, 7], "against the curve that starts at 0, five ordinary steps are spikes as well")
        right = smoothed(LOSSES, BETA)
        self.assertEqual((spikes(LOSSES, right, 2), spikes(LOSSES, right, 1)), ([], [3]), "the run of the worked example has no spike, and one loss above the average before it")
        self.assertEqual((spikes([], [], 2), spikes([3.0], [3.0], 2)), ([], []), "with no losses, or one, there is nothing to compare with")
        self.assertEqual(spikes([9.0, 1.0, 1.0, 5.0], smoothed([9.0, 1.0, 1.0, 5.0], 0.5), 2), [4])
        self.assertEqual(spikes([1.0, 2.0], [1.0, 1.5], 2), [], "a loss of exactly the factor times the value before it is not more than it")
        self.assertEqual(spikes([1.0, 2.5, 9.0, 40.0], [1.0, 2.5, 9.0, 40.0], 2), [2, 3, 4], "against the losses themselves, every loss is compared with the one before it")
        for losses, beta, factor in ((run, BETA, 2), (run, 0.5, 1.2), (LOSSES, 0.99, 1), ([2.0, 2.0, 2.0, 9.0, 2.0, 9.0], 0.9, 2)):
            self.assertEqual(spikes(losses, practice_answer.smoothed(losses, beta), factor), spikes_in_full(losses, beta, factor), (beta, factor))
        self.assertEqual((practice_answer.smoothed(run, 0.7), practice_answer.smoothed_shipped(run, 0.7)), (smoothed(run, 0.7), smoothed_shipped(run, 0.7)), "the practice file has the same two averages")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def spikes(losses, curve, factor):"))
        self.assertEqual(segment(answer, "def numbered(steps):"), segment(starter, "def numbered(steps):"))
        self.assertEqual(segment(starter, "BETA = 0.9", "def spikes(losses, curve, factor):"), segment(text, "BETA = 0.9", "def steps_until_close("),
                         "the practice has the beta and both averages of the worked example, unchanged")


def fixed(value, digits=4):
    return f"{value:.{digits}f}"


def derive_trace(data=None):
    """Everything the animation shows, from the real functions: for every
    step the loss, the curve as shipped, the share that is filled, and the
    corrected curve, then how often each curve rises, how long the curve
    from 0 stays too low, and the practice variation. The lesson's losses by
    default, or any input of the same fields (the beta, the losses, the
    tolerance, the two betas, the practice run and its factor), as the
    figure's further inputs are."""
    if data is None:
        data = {"beta": BETA, "losses": LOSSES, "tolerance": 0.05, "betas": [0.9, 0.99], "run": practice_answer.RUN, "factor": practice_answer.FACTOR}
    beta, losses, run, factor = data["beta"], data["losses"], data["run"], data["factor"]
    shipped, right = smoothed_shipped(losses, beta), smoothed(losses, beta)
    curve, old = practice_answer.smoothed(run, beta), practice_answer.smoothed_shipped(run, beta)
    found = practice_answer.spikes(run, curve, factor)
    spike = found[0]
    return {
        "beta": beta,
        "steps": [{"step": step, "loss": fixed(losses[step - 1], 2), "shipped": fixed(shipped[step - 1]), "filled": fixed(1 - beta ** step),
                   "corrected": fixed(right[step - 1])} for step in range(1, len(losses) + 1)],
        "rises": {"loss": len(rises(losses)), "shipped": len(rises(shipped)), "corrected": len(rises(right)), "of": len(losses) - 1},
        "until": [{"beta": value, "step": ends(steps_until_close, value, data["tolerance"])} for value in data["betas"]],
        "practice": {"factor": factor, "spikes": found, "loss": fixed(run[spike - 1], 2), "before": fixed(curve[spike - 2]),
                     "alarms": practice_answer.spikes(run, old, factor)},
    }


# The limits of the figure (lossAverageModel.js), mirrored in its order: the model refuses, with the first limit an
# input breaks, any run whose captions it cannot state truthfully or whose picture it cannot hold.
PREFIX = "these losses cannot be drawn truthfully: "
FIELDS = ["beta", "losses", "tolerance", "betas", "run", "factor"]
STEP_COUNT = 12
SCALE_TOP = 2.5
TOLERANCE = 0.05
FACTOR = 2
END_APART = 1200
SPIKE_MAX = 100
TIE = 0.0001
PACE = 60
DURATION = {"intro": 4.0, "start": 4.4, "climb": 4.6, "share": 4.6, "divide": 4.4, "corrected": 4.4, "howlong": 4.2, "practice": 4.4}
LIMITS = ["fields", "beta", "losses", "loss", "falls", "rises", "tolerance", "betas", "second beta", "factor", "climbs", "moves", "rounding",
          "corrected falls", "ends", "run", "changed", "spike", "tie", "spikes", "alarms", "captions pace"]
FURTHER_CAPTIONS = [
    [
        "The loss of the first 12 steps of a run. It goes up at 3 of the 11 steps, and still falls, from 1.62 to 1.21.",
        "As shipped, the average starts at 0. Every step keeps 0.9 of it and adds 0.1 of the loss, so after 1 step it is 0.16.",
        "Step by step it climbs toward the loss, and after 12 steps it is 0.98. It rose at 11 of 11 steps, while the loss fell.",
        "Why: the 0 it started from still fills part of the average. Real losses fill 10% of it after 1 step, 47% after 6, and 72% after 12.",
        "So divide by the share that is filled. After 1 step, 0.162 divided by 0.100 is 1.62: the first loss itself.",
        "The corrected curve goes from 1.62 to 1.37. It falls as the loss does, and rises at 0 of 11 steps.",
        "With a beta of 0.9, the curve that starts at 0 is more than 5% too low until step 29. With a beta of 0.95, until step 59.",
        "Practice variation: a loss of 3.40 at step 3, against an average of 1.58 before it, is a spike. Against the curve from 0, steps 2 to 5 would all be spikes.",
    ],
    [
        "The loss of the first 12 steps of a run. It goes up at 4 of the 11 steps, and still falls, from 2.21 to 1.97.",
        "As shipped, the average starts at 0. Every step keeps 0.9 of it and adds 0.1 of the loss, so after 1 step it is 0.22.",
        "Step by step it climbs toward the loss, and after 12 steps it is 1.51. It rose at 11 of 11 steps, while the loss fell.",
        "Why: the 0 it started from still fills part of the average. Real losses fill 10% of it after 1 step, 47% after 6, and 72% after 12.",
        "So divide by the share that is filled. After 1 step, 0.221 divided by 0.100 is 2.21: the first loss itself.",
        "The corrected curve goes from 2.21 to 2.10. It falls as the loss does, and rises at 1 of 11 steps.",
        "With a beta of 0.9, the curve that starts at 0 is more than 5% too low until step 29. With a beta of 0.999, until step 2995.",
        "Practice variation: a loss of 7.85 at step 6, against an average of 2.19 before it, is a spike. Against the curve from 0, steps 2 to 6 would all be spikes.",
    ],
]


def keyed(value, keys):
    return isinstance(value, dict) and len(value) == len(keys) and all(key in value for key in keys)


def number(value):
    """A finite number, as JavaScript reads it from JSON: neither true nor false, and no integer too large for a float."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return False
    try:
        return math.isfinite(float(value))
    except OverflowError:
        return False


def decimals(value, places):
    """A number written with at most `places` decimals: it reads back from its text."""
    return number(value) and float(f"{value:.{places}f}") == value


def js_number(value):
    """A number as a JavaScript template writes it: 0.9, 0.999, 2."""
    return str(int(value)) if float(value).is_integer() else repr(float(value))


def two_of(text):
    return f"{float(text):.2f}"


def three_of(text):
    return f"{float(text):.3f}"


def percent_of(text):
    return f"{math.floor(float(text) * 100 + 0.5)}%"


def captions_of(trace):
    """The eight captions the model writes from a trace, each with its step and the seconds it lasts."""
    steps, counts, until, practice, beta = trace["steps"], trace["rises"], trace["until"], trace["practice"], trace["beta"]
    first, last, middle = steps[0], steps[-1], steps[len(steps) // 2 - 1]
    texts = [
        ("intro", f"The loss of the first {len(steps)} steps of a run. It goes up at {counts['loss']} of the {counts['of']} steps, and still falls, "
                  f"from {first['loss']} to {last['loss']}."),
        ("start", f"As shipped, the average starts at 0. Every step keeps {js_number(beta)} of it and adds {1 - beta:.1f} of the loss, so after 1 step "
                  f"it is {two_of(first['shipped'])}."),
        ("climb", f"Step by step it climbs toward the loss, and after {len(steps)} steps it is {two_of(last['shipped'])}. It rose at {counts['shipped']} "
                  f"of {counts['of']} steps, while the loss fell."),
        ("share", f"Why: the 0 it started from still fills part of the average. Real losses fill {percent_of(first['filled'])} of it after 1 step, "
                  f"{percent_of(middle['filled'])} after {middle['step']}, and {percent_of(last['filled'])} after {last['step']}."),
        ("divide", f"So divide by the share that is filled. After 1 step, {three_of(first['shipped'])} divided by {three_of(first['filled'])} is "
                   f"{two_of(first['corrected'])}: the first loss itself."),
        ("corrected", f"The corrected curve goes from {two_of(first['corrected'])} to {two_of(last['corrected'])}. It falls as the loss does, and rises at "
                      f"{counts['corrected']} of {counts['of']} steps."),
        ("howlong", f"With a beta of {js_number(until[0]['beta'])}, the curve that starts at 0 is more than 5% too low until step {until[0]['step']}. "
                    f"With a beta of {js_number(until[1]['beta'])}, until step {until[1]['step']}."),
        ("practice", f"Practice variation: a loss of {practice['loss']} at step {practice['spikes'][0]}, against an average of {two_of(practice['before'])} "
                     f"before it, is a spike. Against the curve from 0, steps {practice['alarms'][0]} to {practice['alarms'][-1]} would all be spikes."),
    ]
    return [(kind, DURATION[kind], caption) for kind, caption in texts]


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, FIELDS):
        return "fields"
    beta, losses, tolerance, betas, run, factor = (data[key] for key in FIELDS)
    if beta != BETA:
        return "beta"
    if not (isinstance(losses, list) and len(losses) == STEP_COUNT):
        return "losses"
    if not all(decimals(loss, 2) and 0 < loss <= SCALE_TOP for loss in losses):
        return "loss"
    if not losses[-1] < losses[0]:
        return "falls"
    if not rises(losses):
        return "rises"
    if tolerance != TOLERANCE:
        return "tolerance"
    if not (isinstance(betas, list) and len(betas) == 2 and betas[0] == BETA):
        return "betas"
    if not (decimals(betas[1], 3) and BETA < betas[1] < 1):
        return "second beta"
    if factor != FACTOR:
        return "factor"
    old = [fixed(value) for value in smoothed_shipped(losses, beta)]
    if not all(float(old[index]) > float(old[index - 1]) for index in range(1, STEP_COUNT)):
        return "climbs"
    corrected = [fixed(value) for value in smoothed(losses, beta)]
    if any(corrected[index] == corrected[index - 1] for index in range(1, STEP_COUNT)):
        return "moves"
    if any(value.endswith("50") for value in old + corrected):
        return "rounding"
    if not float(two_of(corrected[-1])) < float(two_of(corrected[0])):
        return "corrected falls"
    ends_at = sorted([round(losses[-1] * 10000), round(float(old[-1]) * 10000), round(float(corrected[-1]) * 10000)])
    if ends_at[1] - ends_at[0] < END_APART or ends_at[2] - ends_at[1] < END_APART:
        return "ends"
    if not (isinstance(run, list) and len(run) == STEP_COUNT and all(number(value) for value in run)):
        return "run"
    changed = [step for step in range(1, STEP_COUNT + 1) if run[step - 1] != losses[step - 1]]
    if len(changed) != 1 or changed[0] == 1:
        return "changed"
    spike = changed[0]
    if not (decimals(run[spike - 1], 2) and SCALE_TOP < run[spike - 1] < SPIKE_MAX):
        return "spike"
    curve = practice_answer.smoothed(run, beta)
    if any(abs(run[index] - factor * curve[index - 1]) < TIE for index in range(1, STEP_COUNT)):
        return "tie"
    if practice_answer.spikes(run, curve, factor) != [spike]:
        return "spikes"
    alarms = practice_answer.spikes(run, practice_answer.smoothed_shipped(run, beta), factor)
    if not (len(alarms) >= 2 and alarms == list(range(alarms[0], alarms[0] + len(alarms)))):
        return "alarms"
    if any(len(caption) / seconds > PACE for _, seconds, caption in captions_of(derive_trace(data))):
        return "captions pace"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


GONE = "@gone@"
# Inputs at the edges of the limits: the same list, under the same names, as the node suite's. Each is the lesson's
# losses, the fine-tune's or the pretraining run's with changes, a path and a value each (GONE takes the name away), or a
# whole input. Each is drawn (key None), or refused at the first limit it breaks.
LIMIT_CASES = json.loads(r"""[
  {"name": "the lesson's losses", "base": "lesson", "changes": [], "key": null},
  {"name": "the losses of a fine-tune", "base": "finetune", "changes": [], "key": null},
  {"name": "the losses of a pretraining run", "base": "pretrain", "changes": [], "key": null},
  {"name": "an input without its factor", "base": "lesson", "changes": [[["factor"], "@gone@"]], "key": "fields"},
  {"name": "an input with a note besides", "base": "lesson", "changes": [[["note"], "noisy"]], "key": "fields"},
  {"name": "an input with a note in place of its tolerance", "base": "lesson", "changes": [[["tolerance"], "@gone@"], [["note"], 0.05]], "key": "fields"},
  {"name": "an input that is a list", "base": null, "input": [[2.31, 2.28, 2.35, 2.19, 2.24, 2.1, 2.15, 2.02, 2.07, 1.96, 1.99, 1.9]], "key": "fields"},
  {"name": "an input that is a text", "base": null, "input": "2.31 2.28 2.35", "key": "fields"},
  {"name": "an input that is a number", "base": null, "input": 0.9, "key": "fields"},
  {"name": "an input that is null", "base": null, "input": null, "key": "fields"},
  {"name": "a beta of 0.8", "base": "lesson", "changes": [[["beta"], 0.8]], "key": "beta"},
  {"name": "a beta of 0.95", "base": "lesson", "changes": [[["beta"], 0.95]], "key": "beta"},
  {"name": "a beta of 0.99", "base": "lesson", "changes": [[["beta"], 0.99]], "key": "beta"},
  {"name": "a beta one float above 0.9", "base": "lesson", "changes": [[["beta"], 0.9000000000000001]], "key": "beta"},
  {"name": "a beta written as a text", "base": "lesson", "changes": [[["beta"], "0.9"]], "key": "beta"},
  {"name": "a beta of true", "base": "lesson", "changes": [[["beta"], true]], "key": "beta"},
  {"name": "a beta that is null", "base": "lesson", "changes": [[["beta"], null]], "key": "beta"},
  {"name": "eleven losses", "base": "lesson", "changes": [[["losses"], [2.31, 2.28, 2.35, 2.19, 2.24, 2.1, 2.15, 2.02, 2.07, 1.96, 1.99]]], "key": "losses"},
  {"name": "thirteen losses", "base": "lesson", "changes": [[["losses"], [2.31, 2.28, 2.35, 2.19, 2.24, 2.1, 2.15, 2.02, 2.07, 1.96, 1.99, 1.9, 1.85]]], "key": "losses"},
  {"name": "no losses", "base": "lesson", "changes": [[["losses"], []]], "key": "losses"},
  {"name": "losses written as a text", "base": "lesson", "changes": [[["losses"], "2.31 2.28 2.35 2.19 2.24 2.10 2.15 2.02 2.07 1.96 1.99 1.90"]], "key": "losses"},
  {"name": "losses written as a text of twelve letters", "base": "lesson", "changes": [[["losses"], "abcdefghijkl"]], "key": "losses"},
  {"name": "losses that are null", "base": "lesson", "changes": [[["losses"], null]], "key": "losses"},
  {"name": "losses written as an object", "base": "lesson", "changes": [[["losses"], {"1": 2.31, "2": 2.28, "3": 2.35, "4": 2.19, "5": 2.24, "6": 2.1, "7": 2.15, "8": 2.02, "9": 2.07, "10": 1.96, "11": 1.99, "12": 1.9}]], "key": "losses"},
  {"name": "a third loss of 2.50, the top of the scale", "base": "lesson", "changes": [[["losses", 2], 2.5], [["run", 2], 2.5]], "key": null},
  {"name": "a third loss of 2.51", "base": "lesson", "changes": [[["losses", 2], 2.51], [["run", 2], 2.51]], "key": "loss"},
  {"name": "a last loss of 0", "base": "lesson", "changes": [[["losses", 11], 0], [["run", 11], 0]], "key": "loss"},
  {"name": "a last loss of minus 0", "base": "lesson", "changes": [[["losses", 11], -0.0], [["run", 11], -0.0]], "key": "loss"},
  {"name": "a last loss below 0", "base": "lesson", "changes": [[["losses", 11], -0.5], [["run", 11], -0.5]], "key": "loss"},
  {"name": "a last loss of 0.01, which the limit of each loss lets through and the climb of the curve as shipped does not", "base": "lesson", "changes": [[["losses", 11], 0.01], [["run", 11], 0.01]], "key": "climbs"},
  {"name": "a third loss of three decimals", "base": "lesson", "changes": [[["losses", 2], 2.355], [["run", 2], 2.355]], "key": "loss"},
  {"name": "a third loss written as a text", "base": "lesson", "changes": [[["losses", 2], "2.35"], [["run", 2], "2.35"]], "key": "loss"},
  {"name": "a third loss of true", "base": "lesson", "changes": [[["losses", 2], true], [["run", 2], true]], "key": "loss"},
  {"name": "a third loss that is null", "base": "lesson", "changes": [[["losses", 2], null], [["run", 2], null]], "key": "loss"},
  {"name": "a third loss written as a list", "base": "lesson", "changes": [[["losses", 2], [2.35]], [["run", 2], [2.35]]], "key": "loss"},
  {"name": "a third loss written with 400 digits", "base": "lesson", "changes": [[["losses", 2], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000], [["run", 2], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "loss"},
  {"name": "a third loss written as the integer 2", "base": "lesson", "changes": [[["losses", 2], 2], [["run", 2], 2]], "key": null},
  {"name": "a last loss equal to the first", "base": "lesson", "changes": [[["losses", 11], 2.31], [["run", 11], 2.31]], "key": "falls"},
  {"name": "a last loss above the first", "base": "lesson", "changes": [[["losses", 11], 2.4], [["run", 11], 2.4]], "key": "falls"},
  {"name": "a last loss 0.01 below the first", "base": "lesson", "changes": [[["losses", 11], 2.3], [["run", 11], 2.3]], "key": null},
  {"name": "losses that fall at every step", "base": "lesson", "changes": [[["losses"], [2.31, 2.28, 2.25, 2.22, 2.19, 2.16, 2.13, 2.1, 2.07, 2.04, 2.01, 1.98]], [["run"], [2.31, 2.28, 2.25, 2.22, 2.19, 2.16, 5.2, 2.1, 2.07, 2.04, 2.01, 1.98]]], "key": "rises"},
  {"name": "losses that go up at one step only", "base": "lesson", "changes": [[["losses"], [2.31, 2.28, 2.35, 2.25, 2.22, 2.19, 2.16, 2.13, 2.1, 2.05, 2.0, 1.9]], [["run"], [2.31, 2.28, 2.35, 2.25, 2.22, 2.19, 5.2, 2.13, 2.1, 2.05, 2.0, 1.9]]], "key": null},
  {"name": "a fifth loss of 2.19, the fourth's, where the loss holds still for a step", "base": "lesson", "changes": [[["losses", 4], 2.19], [["run", 4], 2.19]], "key": null},
  {"name": "a tolerance of 0.01", "base": "lesson", "changes": [[["tolerance"], 0.01]], "key": "tolerance"},
  {"name": "a tolerance of 0.06", "base": "lesson", "changes": [[["tolerance"], 0.06]], "key": "tolerance"},
  {"name": "a tolerance written as a text", "base": "lesson", "changes": [[["tolerance"], "5%"]], "key": "tolerance"},
  {"name": "a tolerance that is null", "base": "lesson", "changes": [[["tolerance"], null]], "key": "tolerance"},
  {"name": "one beta", "base": "lesson", "changes": [[["betas"], [0.9]]], "key": "betas"},
  {"name": "three betas", "base": "lesson", "changes": [[["betas"], [0.9, 0.99, 0.999]]], "key": "betas"},
  {"name": "the betas the other way round", "base": "lesson", "changes": [[["betas"], [0.99, 0.9]]], "key": "betas"},
  {"name": "betas whose first is a text", "base": "lesson", "changes": [[["betas"], ["0.9", 0.99]]], "key": "betas"},
  {"name": "betas written as an object", "base": "lesson", "changes": [[["betas"], {"first": 0.9, "second": 0.99}]], "key": "betas"},
  {"name": "betas that are null", "base": "lesson", "changes": [[["betas"], null]], "key": "betas"},
  {"name": "a second beta of 0.901", "base": "lesson", "changes": [[["betas", 1], 0.901]], "key": null},
  {"name": "a second beta of 0.999", "base": "lesson", "changes": [[["betas", 1], 0.999]], "key": null},
  {"name": "a second beta of 0.9, the first", "base": "lesson", "changes": [[["betas", 1], 0.9]], "key": "second beta"},
  {"name": "a second beta of 0.9999", "base": "lesson", "changes": [[["betas", 1], 0.9999]], "key": "second beta"},
  {"name": "a second beta of 0.9995", "base": "lesson", "changes": [[["betas", 1], 0.9995]], "key": "second beta"},
  {"name": "a second beta of 1", "base": "lesson", "changes": [[["betas", 1], 1]], "key": "second beta"},
  {"name": "a second beta of 0.5", "base": "lesson", "changes": [[["betas", 1], 0.5]], "key": "second beta"},
  {"name": "a second beta written as a text", "base": "lesson", "changes": [[["betas", 1], "0.99"]], "key": "second beta"},
  {"name": "a second beta of true", "base": "lesson", "changes": [[["betas", 1], true]], "key": "second beta"},
  {"name": "a second beta that is null", "base": "lesson", "changes": [[["betas", 1], null]], "key": "second beta"},
  {"name": "a factor of 3", "base": "lesson", "changes": [[["factor"], 3]], "key": "factor"},
  {"name": "a factor of 1.5", "base": "lesson", "changes": [[["factor"], 1.5]], "key": "factor"},
  {"name": "a factor written as 2.0", "base": "lesson", "changes": [[["factor"], 2.0]], "key": null},
  {"name": "a factor written as a text", "base": "lesson", "changes": [[["factor"], "2"]], "key": "factor"},
  {"name": "a factor of true", "base": "lesson", "changes": [[["factor"], true]], "key": "factor"},
  {"name": "a factor that is null", "base": "lesson", "changes": [[["factor"], null]], "key": "factor"},
  {"name": "a second loss of 0.23, below the curve as shipped before it", "base": "lesson", "changes": [[["losses", 1], 0.23], [["run", 1], 0.23]], "key": "climbs"},
  {"name": "a climbing run with a second loss of 0.20, where the curve as shipped stays at 0.2000", "base": null, "input": {"beta": 0.9, "losses": [2.0, 0.2, 1.3, 1.35, 1.4, 1.45, 1.5, 1.55, 1.6, 1.65, 1.7, 1.75], "tolerance": 0.05, "betas": [0.9, 0.999], "run": [2.0, 0.2, 1.3, 1.35, 1.4, 1.45, 1.5, 1.55, 1.6, 99.99, 1.7, 1.75], "factor": 2}, "key": "climbs"},
  {"name": "a climbing run with a second loss of 0.21, where the curve as shipped climbs from 0.2000 to 0.2010", "base": null, "input": {"beta": 0.9, "losses": [2.0, 0.21, 1.3, 1.35, 1.4, 1.45, 1.5, 1.55, 1.6, 1.65, 1.7, 1.75], "tolerance": 0.05, "betas": [0.9, 0.999], "run": [2.0, 0.21, 1.3, 1.35, 1.4, 1.45, 1.5, 1.55, 1.6, 99.99, 1.7, 1.75], "factor": 2}, "key": null},
  {"name": "a sixth loss of 0.92, below the curve as shipped before it", "base": "lesson", "changes": [[["losses", 5], 0.92], [["run", 5], 0.92]], "key": "climbs"},
  {"name": "a first loss of 2.28, the second's, where the corrected curve holds still", "base": "lesson", "changes": [[["losses", 0], 2.28], [["run", 0], 2.28]], "key": "moves"},
  {"name": "a first loss of 2.13, where the corrected curve moves by 0.0001 from step 4 to step 5", "base": "lesson", "changes": [[["losses", 0], 2.13], [["run", 0], 2.13]], "key": null},
  {"name": "a first loss of 1.91, where the corrected curve is 2.2050 at step 5", "base": "lesson", "changes": [[["losses", 0], 1.91], [["run", 0], 1.91]], "key": "rounding"},
  {"name": "a first loss of 2.10, where the corrected curve is 2.1649 at step 8", "base": "lesson", "changes": [[["losses", 0], 2.1], [["run", 0], 2.1]], "key": null},
  {"name": "a first loss of 2.12, where the curve as shipped is 1.0351 at step 6", "base": "lesson", "changes": [[["losses", 0], 2.12], [["run", 0], 2.12]], "key": null},
  {"name": "a first loss of 1.95, where the curve as shipped is 0.1950 at step 1", "base": "lesson", "changes": [[["losses", 0], 1.95], [["run", 0], 1.95]], "key": "rounding"},
  {"name": "a first loss of 2.07, where the corrected curve ends at 2.07 too", "base": "lesson", "changes": [[["losses", 0], 2.07], [["run", 0], 2.07]], "key": "corrected falls"},
  {"name": "a first loss of 1.92, where the corrected curve ends above it", "base": "lesson", "changes": [[["losses", 0], 1.92], [["run", 0], 1.92]], "key": "corrected falls"},
  {"name": "a pretraining run whose first loss of 2.10 leaves its corrected curve at 2.10 in two decimals, though it falls in four", "base": "pretrain", "changes": [[["losses", 0], 2.1], [["run", 0], 2.1]], "key": "corrected falls"},
  {"name": "a fine-tune whose corrected curve ends 0.1200 above its loss", "base": "finetune", "changes": [[["losses", 6], 0.94], [["run", 6], 0.94]], "key": null},
  {"name": "a fine-tune whose corrected curve ends 0.1199 above its loss", "base": "finetune", "changes": [[["losses", 5], 0.97], [["run", 5], 0.97]], "key": "ends"},
  {"name": "a last loss of 1.45, where the curve as shipped ends 0.0007 below it", "base": "lesson", "changes": [[["losses", 11], 1.45], [["run", 11], 1.45]], "key": "ends"},
  {"name": "a run of eleven losses", "base": "lesson", "changes": [[["run"], [2.31, 2.28, 2.35, 2.19, 2.24, 2.1, 5.2, 2.02, 2.07, 1.96, 1.99]]], "key": "run"},
  {"name": "a run of thirteen losses", "base": "lesson", "changes": [[["run"], [2.31, 2.28, 2.35, 2.19, 2.24, 2.1, 5.2, 2.02, 2.07, 1.96, 1.99, 1.9, 1.85]]], "key": "run"},
  {"name": "a run with a text in it", "base": "lesson", "changes": [[["run", 6], "5.20"]], "key": "run"},
  {"name": "a run with true in it", "base": "lesson", "changes": [[["run", 6], true]], "key": "run"},
  {"name": "a run with null in it", "base": "lesson", "changes": [[["run", 6], null]], "key": "run"},
  {"name": "a run with a loss of 400 digits in it", "base": "lesson", "changes": [[["run", 6], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "run"},
  {"name": "a run that is null", "base": "lesson", "changes": [[["run"], null]], "key": "run"},
  {"name": "a run written as a text", "base": "lesson", "changes": [[["run"], "2.31 2.28 2.35 2.19 2.24 2.10 5.20 2.02 2.07 1.96 1.99 1.90"]], "key": "run"},
  {"name": "a run written as an object", "base": "lesson", "changes": [[["run"], {"7": 5.2}]], "key": "run"},
  {"name": "a run that is the losses", "base": "lesson", "changes": [[["run"], [2.31, 2.28, 2.35, 2.19, 2.24, 2.1, 2.15, 2.02, 2.07, 1.96, 1.99, 1.9]]], "key": "changed"},
  {"name": "a run that changes two steps", "base": "lesson", "changes": [[["run", 2], 4.0]], "key": "changed"},
  {"name": "a run that changes the first step", "base": "lesson", "changes": [[["run"], [5.2, 2.28, 2.35, 2.19, 2.24, 2.1, 2.15, 2.02, 2.07, 1.96, 1.99, 1.9]]], "key": "changed"},
  {"name": "a spike at step 2", "base": "lesson", "changes": [[["run"], [2.31, 5.0, 2.35, 2.19, 2.24, 2.1, 2.15, 2.02, 2.07, 1.96, 1.99, 1.9]]], "key": null},
  {"name": "a spike at step 8, the latest that the curve from 0 still takes for one", "base": "lesson", "changes": [[["run"], [2.31, 2.28, 2.35, 2.19, 2.24, 2.1, 2.15, 5.0, 2.07, 1.96, 1.99, 1.9]]], "key": null},
  {"name": "a spike at step 9, after the curve from 0 has caught up", "base": "lesson", "changes": [[["run"], [2.31, 2.28, 2.35, 2.19, 2.24, 2.1, 2.15, 2.02, 5.0, 1.96, 1.99, 1.9]]], "key": "alarms"},
  {"name": "a spike at the last step", "base": "lesson", "changes": [[["run"], [2.31, 2.28, 2.35, 2.19, 2.24, 2.1, 2.15, 2.02, 2.07, 1.96, 1.99, 5.0]]], "key": "alarms"},
  {"name": "a spike of 2.50", "base": "lesson", "changes": [[["run", 6], 2.5]], "key": "spike"},
  {"name": "a spike of 2.51, not twice the average before it", "base": "lesson", "changes": [[["run", 6], 2.51]], "key": "spikes"},
  {"name": "a spike below the loss it changes", "base": "lesson", "changes": [[["run", 6], 1.5]], "key": "spike"},
  {"name": "a spike of 99.99", "base": "lesson", "changes": [[["run", 6], 99.99]], "key": null},
  {"name": "a spike of 100", "base": "lesson", "changes": [[["run", 6], 100]], "key": "spike"},
  {"name": "a spike of three decimals", "base": "lesson", "changes": [[["run", 6], 5.205]], "key": "spike"},
  {"name": "a second loss of 1.83, where a spike of 4.34 is 0.000006 from twice the average before it", "base": "lesson", "changes": [[["losses", 1], 1.83], [["run", 1], 1.83], [["run", 6], 4.34]], "key": "tie"},
  {"name": "a fine-tune whose spike of 2.92 is exactly twice the average before it", "base": "finetune", "changes": [[["losses", 0], 1.36], [["run", 0], 1.36], [["run", 2], 2.92]], "key": "tie"},
  {"name": "a pretraining run whose spike of 4.48 is 0.000104 from twice the average before it", "base": "pretrain", "changes": [[["losses", 1], 2.47], [["run", 1], 2.47], [["run", 5], 4.48]], "key": null},
  {"name": "a fourth loss of 2.23, where a spike of 4.48 is 0.000142 from twice the average before it", "base": "lesson", "changes": [[["losses", 3], 2.23], [["run", 3], 2.23], [["run", 6], 4.48]], "key": null},
  {"name": "a spike of 4.46, just below twice the average before it", "base": "lesson", "changes": [[["run", 6], 4.46]], "key": "spikes"},
  {"name": "a spike of 4.47, just above twice the average before it", "base": "lesson", "changes": [[["run", 6], 4.47]], "key": null},
  {"name": "a run with a second spike of its own", "base": null, "input": {"beta": 0.9, "losses": [0.91, 0.89, 0.85, 0.82, 0.88, 1.94, 0.76, 0.8, 0.74, 0.71, 0.75, 0.75], "tolerance": 0.05, "betas": [0.9, 0.99], "run": [0.91, 0.89, 0.85, 0.82, 0.88, 1.94, 0.76, 6.59, 0.74, 0.71, 0.75, 0.75], "factor": 2}, "key": "spikes"},
  {"name": "a run in which the curve from 0 finds the spike alone", "base": null, "input": {"beta": 0.9, "losses": [2.0, 0.39, 0.89, 0.89, 0.98, 0.85, 0.78, 1.12, 0.78, 0.96, 0.86, 1.09], "tolerance": 0.05, "betas": [0.9, 0.99], "run": [2.0, 0.39, 7.44, 0.89, 0.98, 0.85, 0.78, 1.12, 0.78, 0.96, 0.86, 1.09], "factor": 2}, "key": "alarms"},
  {"name": "a run whose losses hold a spike of their own at step 4, while the changed loss of step 6 is none", "base": null, "input": {"beta": 0.9, "losses": [2.5, 0.26, 0.26, 1.9, 2.39, 1.43, 1.66, 2.28, 1.63, 1.73, 1.86, 1.4], "tolerance": 0.05, "betas": [0.9, 0.99], "run": [2.5, 0.26, 0.26, 1.9, 2.39, 2.76, 1.66, 2.28, 1.63, 1.73, 1.86, 1.4], "factor": 2}, "key": "spikes"},
  {"name": "a run that climbs after its second step, with the most rises, the widest second beta and a spike of 99.99", "base": null, "input": {"beta": 0.9, "losses": [2.0, 0.26, 1.3, 1.35, 1.4, 1.45, 1.5, 1.55, 1.6, 1.65, 1.7, 1.75], "tolerance": 0.05, "betas": [0.9, 0.999], "run": [2.0, 0.26, 1.3, 1.35, 1.4, 1.45, 1.5, 1.55, 1.6, 99.99, 1.7, 1.75], "factor": 2}, "key": null},
  {"name": "a run whose spikes against the curve from 0 are steps 11 and 12 alone", "base": null, "input": {"beta": 0.9, "losses": [2.01, 0.37, 0.24, 0.38, 0.25, 0.38, 0.37, 0.33, 0.46, 0.43, 0.89, 1.23], "tolerance": 0.05, "betas": [0.9, 0.999], "run": [2.01, 0.37, 0.24, 0.38, 0.25, 0.38, 0.37, 0.33, 0.46, 0.43, 0.89, 99.99], "factor": 2}, "key": null}
]""")


def input_of(case):
    """The input of an edge case: its base with its changes made, or its whole input."""
    if case["base"] is None:
        return copy.deepcopy(case["input"])
    lesson = json.loads((FIXTURES / "losses.json").read_text(encoding="utf-8"))
    finetune, pretrain = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    data = copy.deepcopy({"lesson": lesson, "finetune": finetune, "pretrain": pretrain}[case["base"]])
    for path, value in case["changes"]:
        holder = data
        for part in path[:-1]:
            holder = holder[part]
        if value == GONE:
            del holder[path[-1]]
        else:
            holder[path[-1]] = copy.deepcopy(value)
    return data


def limit_cases():
    """Each edge input with its name and the limits it is refused at: the first it breaks, or none."""
    return [(case["name"], input_of(case), [case["key"]] if case["key"] else []) for case in LIMIT_CASES]


class AnimationFixtures(unittest.TestCase):
    def test_losses_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "losses.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"beta": BETA, "losses": LOSSES, "tolerance": 0.05, "betas": [0.9, 0.99], "run": practice_answer.RUN, "factor": practice_answer.FACTOR})
        self.assertEqual(practice_answer.BETA, BETA)

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


PUBLISHED_CAPTIONS = [
    "The loss of the first 12 steps of a run. It goes up at 5 of the 11 steps, and still falls, from 2.31 to 1.90.",
    "As shipped, the average starts at 0. Every step keeps 0.9 of it and adds 0.1 of the loss, so after 1 step it is 0.23.",
    "Step by step it climbs toward the loss, and after 12 steps it is 1.49. It rose at 11 of 11 steps, while the loss fell.",
    "Why: the 0 it started from still fills part of the average. Real losses fill 10% of it after 1 step, 47% after 6, and 72% after 12.",
    "So divide by the share that is filled. After 1 step, 0.231 divided by 0.100 is 2.31: the first loss itself.",
    "The corrected curve goes from 2.31 to 2.08. It falls as the loss does, and rises at 1 of 11 steps.",
    "With a beta of 0.9, the curve that starts at 0 is more than 5% too low until step 29. With a beta of 0.99, until step 299.",
    "Practice variation: a loss of 5.20 at step 7, against an average of 2.23 before it, is a spike. Against the curve from 0, steps 2 to 7 would all be spikes.",
]


def exact(value):
    """A number of the input, or a text of the trace, as the fraction it stands for: 2.31 is 231/100."""
    return Fraction(str(value))


def rounded(value, places):
    """An exact fraction written with `places` decimals, the half rounded up: the limits keep what the figure writes off
    the half."""
    whole = math.floor(value * 10 ** places + Fraction(1, 2))
    return f"{whole // 10 ** places}.{whole % 10 ** places:0{places}d}"


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further runs, and turns away any input it could not draw truthfully.
    These pin both further inputs to the lesson's functions, and the limits to their edges."""

    def claims_hold(self, data, trace, what):
        """What the captions say of a run, checked another way: in exact fractions, with every average written out in
        full as a weighted sum of the losses so far, so that each number a caption writes is the true value rounded.
        The loss goes up at some steps and still falls. As shipped the curve climbs at every step. The share filled
        after a step is the sum of the weights of the losses so far, and the first value as shipped divided by the
        first share is the first loss. The corrected curve is the weighted mean of the losses so far: it falls, and
        rises where that mean rises. With each beta the step named is the first at which beta to that power is at
        most the tolerance of 0.05. In the practice the loss changed is the one loss more than twice the weighted
        mean of the losses before it, and above the scale, and the ring of the figure falls on that mean; against the
        curve from 0 the steps named, and no others, are spikes."""
        beta, losses, run = exact(data["beta"]), [exact(loss) for loss in data["losses"]], [exact(loss) for loss in data["run"]]

        def from_zero(values, count):
            return sum((1 - beta) * beta ** (count - place) * values[place - 1] for place in range(1, count + 1))

        def mean(values, count):
            weights = [beta ** (count - place) for place in range(1, count + 1)]
            return sum(weight * value for weight, value in zip(weights, values)) / sum(weights)

        steps, counts, until, practice = trace["steps"], trace["rises"], trace["until"], trace["practice"]
        first, last = steps[0], steps[-1]
        old = [from_zero(losses, count) for count in range(1, 13)]
        right = [mean(losses, count) for count in range(1, 13)]
        share = [sum((1 - beta) * beta ** age for age in range(count)) for count in range(1, 13)]
        self.assertEqual([(row["step"], row["loss"]) for row in steps], [(step, f"{loss:.2f}") for step, loss in enumerate(data["losses"], 1)], what)
        for row, exact_old, exact_right, exact_share in zip(steps, old, right, share):
            for text, value in ((row["shipped"], exact_old), (row["corrected"], exact_right), (row["filled"], exact_share)):
                self.assertLessEqual(abs(exact(text) - value), Fraction(1, 20000), f"{what}: step {row['step']} keeps four decimals of the value")
        ups = [step for step in range(2, 13) if losses[step - 1] > losses[step - 2]]
        self.assertTrue(ups and losses[-1] < losses[0], f"{what}: the loss goes up at some steps and still falls")
        self.assertEqual((counts["loss"], counts["of"]), (len(ups), 11), what)
        self.assertTrue(0 < old[0] and all(old[k] > old[k - 1] for k in range(1, 12)), f"{what}: as shipped the curve climbs at every step")
        self.assertEqual(counts["shipped"], 11, what)
        self.assertEqual((two_of(first["shipped"]), two_of(last["shipped"])), (rounded(old[0], 2), rounded(old[-1], 2)), f"{what}: as shipped, after 1 step and after 12")
        self.assertEqual([percent_of(steps[k - 1]["filled"]) for k in (1, 6, 12)], [f"{math.floor(100 * share[k - 1] + Fraction(1, 2))}%" for k in (1, 6, 12)], what)
        self.assertEqual((three_of(first["shipped"]), three_of(first["filled"])), (rounded(old[0], 3), rounded(share[0], 3)), what)
        self.assertEqual(exact(three_of(first["shipped"])) / exact(three_of(first["filled"])), losses[0], f"{what}: the first value as shipped divided by the first share")
        self.assertEqual((right[0], two_of(first["corrected"])), (losses[0], first["loss"]), f"{what}: the first corrected value is the first loss itself")
        self.assertEqual(two_of(last["corrected"]), rounded(right[-1], 2), f"{what}: the corrected curve after 12 steps")
        self.assertLess(exact(two_of(last["corrected"])), exact(two_of(first["corrected"])), f"{what}: the corrected curve falls")
        self.assertTrue(all(right[k] != right[k - 1] for k in range(1, 12)), what)
        self.assertEqual(counts["corrected"], sum(right[k] > right[k - 1] for k in range(1, 12)), f"{what}: the corrected curve rises where the weighted mean rises")
        self.assertEqual([row["beta"] for row in until], data["betas"], what)
        for row in until:
            self.assertTrue(exact(row["beta"]) ** (row["step"] - 1) > Fraction(1, 20) >= exact(row["beta"]) ** row["step"], f"{what}: with a beta of {row['beta']}, step {row['step']}")
        changed = [step for step in range(1, 13) if run[step - 1] != losses[step - 1]]
        self.assertEqual(len(changed), 1, what)
        spike = changed[0]
        self.assertEqual(practice["spikes"], [spike], what)
        self.assertEqual([step for step in range(2, 13) if run[step - 1] > 2 * mean(run, step - 1)], [spike], f"{what}: the one spike")
        self.assertEqual(spikes_in_full(data["run"], data["beta"], 2), [spike], what)
        self.assertEqual((practice["factor"], practice["loss"]), (2, f"{data['run'][spike - 1]:.2f}"), what)
        self.assertGreater(run[spike - 1], Fraction(5, 2), f"{what}: the spike is above the scale")
        self.assertEqual(two_of(practice["before"]), rounded(mean(run, spike - 1), 2), f"{what}: the average before the spike")
        self.assertEqual(steps[spike - 2]["corrected"], practice["before"], f"{what}: the ring falls on the corrected point before the spike")
        alarms = [step for step in range(2, 13) if run[step - 1] > 2 * from_zero(run, step - 1)]
        self.assertEqual(practice["alarms"], alarms, what)
        self.assertTrue(len(alarms) >= 2 and alarms == list(range(alarms[0], alarms[-1] + 1)), f"{what}: the steps named, and no others, are spikes against the curve from 0")

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further runs (alternate-inputs.json): a fine-tune whose loss falls from
        1.62 to 1.21, with a second beta of 0.95 and a spike of 3.40 at step 3 in its practice, and a pretraining run
        whose loss falls from 2.21 to 1.97, with a second beta of 0.999 and a spike of 7.85 at step 6. Each trace
        (alternate-traces.json) is what the real functions give with the run, and the captions say what was found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = json.loads((FIXTURES / "losses.json").read_text(encoding="utf-8"))
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own losses are traced as before")
        for data, trace, what in zip([own, *inputs], [derive_trace(), *traces], ["the lesson", "the fine-tune", "the pretraining run"]):
            self.assertEqual(limits_broken(data), [])
            self.claims_hold(data, trace, what)
        # The fine-tune's loss goes up at 3 of the 11 steps; as shipped its curve climbs from 0.16 to 0.98, and corrected
        # it goes from 1.62 to 1.37 and rises at none of them; with a beta of 0.95 the curve from 0 is too low until
        # step 59; its spike of 3.40 at step 3 stands against an average of 1.58, and against the curve from 0 steps 2
        # to 5 would all be spikes. The pretraining run's loss goes up at 4; its curve as shipped climbs from 0.22 to
        # 1.51, and corrected it goes from 2.21 to 2.10 and rises once; with 0.999, until step 2995; its spike of 7.85
        # at step 6 stands against 2.19, and against the curve from 0 steps 2 to 6 would all be spikes.
        self.assertEqual([(trace["rises"], [two_of(trace["steps"][index][key]) for key in ("shipped", "corrected") for index in (0, -1)],
                           [row["step"] for row in trace["until"]], trace["practice"]) for trace in traces], [
            ({"loss": 3, "shipped": 11, "corrected": 0, "of": 11}, ["0.16", "0.98", "1.62", "1.37"], [29, 59],
             {"factor": 2, "spikes": [3], "loss": "3.40", "before": "1.5832", "alarms": [2, 3, 4, 5]}),
            ({"loss": 4, "shipped": 11, "corrected": 1, "of": 11}, ["0.22", "1.51", "2.21", "2.10"], [29, 2995],
             {"factor": 2, "spikes": [6], "loss": "7.85", "before": "2.1901", "alarms": [2, 3, 4, 5, 6]})])
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        self.assertEqual([caption for _, _, caption in captions_of(derive_trace())], PUBLISHED_CAPTIONS, "the lesson's own captions are as before")
        for trace in traces:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. One limit stands behind the others and refuses
        nothing they let through, as the next test shows."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (118, 118))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 24)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS) - {"captions pace"}, "every limit but one refuses an input first")
        # Where the two languages part, the limits refuse the input in both, or draw it alike. True is the number 1 in
        # Python, and in JavaScript no number; a JSON integer of 400 digits is no float in Python, where JavaScript
        # reads Infinity; 0 is not below minus 0 in either; and 2.0 is 2 in both.
        by_name = {name: data for name, data, _ in cases}
        self.assertEqual((True == 1, number(True), number(10 ** 400), 0 < -0.0, 2.0 == 2), (True, False, False, False, True))
        for name, key in (("a third loss of true", "loss"), ("a third loss written with 400 digits", "loss"), ("a last loss of minus 0", "loss"),
                          ("a beta of true", "beta"), ("a factor of true", "factor"), ("a second beta of true", "second beta"), ("a run with true in it", "run")):
            self.assertEqual(limits_broken(by_name[name]), [key], name)
        for name in ("a factor written as 2.0", "a third loss written as the integer 2"):
            self.assertEqual(limits_broken(by_name[name]), [], name)
        # Every second beta the figure takes, from 0.901 to 0.999, names the step that exact fractions give.
        for thousandths in range(901, 1000):
            beta = thousandths / 1000
            step = ends(steps_until_close, beta, TOLERANCE)
            self.assertTrue(exact(beta) ** (step - 1) > Fraction(1, 20) >= exact(beta) ** step, beta)
        for name, data in drawn.items():
            with self.subTest(name):
                self.claims_hold(data, derive_trace(data), name)

    def test_the_limit_that_stands_behind_the_others_refuses_nothing_they_let_through(self):
        """The model checks that no caption is read faster than 60 characters a second, and that cannot refuse a run
        the other limits let through. What a caption writes besides the lesson's words is then a count of rises of at
        most two digits (the loss and the corrected curve fall, so neither rises at all 11 steps), losses and averages
        of four characters (none is above 2.50), a second beta of at most five characters and a step of at most four
        (2995, for 0.999), a spike of at most five characters (99.99) at a step of at most two digits, and spikes
        against the curve from 0 that end at step 12 at the latest. A trace with each of them at its widest has its
        captions read at no more than 36.14 characters a second, the practice's the fastest, and no run drawn has a
        caption longer than it."""
        cases = limit_cases()
        late = derive_trace({name: data for name, data, _ in cases}["a run whose spikes against the curve from 0 are steps 11 and 12 alone"])
        widest = copy.deepcopy(late)
        widest["rises"].update(loss=10, corrected=10)
        widest["until"][1] = {"beta": 0.999, "step": 2995}
        widest["practice"].update(loss="99.99", spikes=[12], before="2.5000", alarms=[10, 11, 12])
        paces = {kind: len(caption) / seconds for kind, seconds, caption in captions_of(widest)}
        self.assertEqual(max(paces, key=paces.get), "practice")
        self.assertEqual(round(paces["practice"], 2), 36.14)
        self.assertLess(max(paces.values()), PACE)
        self.assertEqual(len(captions_of(late)[-1][2]), len(captions_of(widest)[-1][2]), "the run whose spikes are steps 11 and 12 has a practice caption at its longest")
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        for name, data in [*[(f"further input {index}", data) for index, data in enumerate(inputs, 2)], *[(name, data) for name, data, keys in cases if not keys]]:
            for (kind, _, caption), (_, _, wide) in zip(captions_of(derive_trace(data)), captions_of(widest)):
                self.assertLessEqual(len(caption), len(wide), f"{name}, {kind}")


if __name__ == "__main__":
    unittest.main()
