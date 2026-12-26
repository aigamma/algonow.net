"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every value of the corrected
curve is compared with a weighted mean written out in full, which has no
running value in it (lesson_support.py). The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import json
import unittest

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


def derive_trace():
    """Everything the animation shows, from the real functions: for every
    step the loss, the curve as shipped, the share that is filled, and the
    corrected curve, then how often each curve rises, how long the curve
    from 0 stays too low, and the practice variation."""
    shipped, right = smoothed_shipped(LOSSES, BETA), smoothed(LOSSES, BETA)
    run, factor = practice_answer.RUN, practice_answer.FACTOR
    curve, old = practice_answer.smoothed(run, BETA), practice_answer.smoothed_shipped(run, BETA)
    found = practice_answer.spikes(run, curve, factor)
    spike = found[0]
    return {
        "beta": BETA,
        "steps": [{"step": step, "loss": fixed(LOSSES[step - 1], 2), "shipped": fixed(shipped[step - 1]), "filled": fixed(1 - BETA ** step),
                   "corrected": fixed(right[step - 1])} for step in STEPS],
        "rises": {"loss": len(rises(LOSSES)), "shipped": len(rises(shipped)), "corrected": len(rises(right)), "of": len(LOSSES) - 1},
        "until": [{"beta": beta, "step": ends(steps_until_close, beta, 0.05)} for beta in (0.9, 0.99)],
        "practice": {"factor": factor, "spikes": found, "loss": fixed(run[spike - 1], 2), "before": fixed(curve[spike - 2]),
                     "alarms": practice_answer.spikes(run, old, factor)},
    }


class AnimationFixtures(unittest.TestCase):
    def test_losses_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "losses.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"beta": BETA, "losses": LOSSES, "tolerance": 0.05, "betas": [0.9, 0.99], "run": practice_answer.RUN, "factor": practice_answer.FACTOR})
        self.assertEqual(practice_answer.BETA, BETA)

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
