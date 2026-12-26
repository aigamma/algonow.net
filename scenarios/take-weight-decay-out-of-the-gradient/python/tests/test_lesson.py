"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every weight is compared with
one found another way, with the two averages worked out again at every step
from all the gradients so far (lesson_support.py). The seeded property checks
and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import json
import math
import unittest

from lesson_support import FIXTURES, PACKAGE, alternating, expected, from_history, run_alone, run_source_alone
from decoupled_decay import practice_answer, starter
from decoupled_decay.solution import (BETA1, BETA2, DECAY, GRADIENTS, LR, START, STEPS, TINY, adaptive_step, step_decoupled, step_plain,
                                      step_shipped, train)

SETTINGS = (LR, DECAY, BETA1, BETA2, TINY)
AT = (1, 10, 50, 100)


def at(history):
    return [round(history[steps - 1], 4) for steps in AT]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_two_weights_of_one_size_and_the_usual_settings(self):
        self.assertEqual([LR, DECAY, BETA1, BETA2, TINY, START, STEPS], [0.01, 0.1, 0.9, 0.999, 1e-8, 2.0, 100])
        self.assertEqual(GRADIENTS, {"busy": 4.0, "quiet": 0.04}, "one gradient is a hundred times the other")
        self.assertEqual(round(LR * DECAY, 6), 0.001, "a thousandth of a weight at every step")

    def test_a_power_a_root_and_a_dictionary_that_a_function_brings_up_to_date(self):
        self.assertEqual([2 ** 3, round(0.9 ** 2, 6), math.sqrt(16.0), 7 % 2, 8 % 2], [8, 0.81, 4.0, 1, 0])
        state = {"m": 0.0, "v": 0.0}
        adaptive_step(4.0, state, 1)
        self.assertEqual([round(state["m"], 6), round(state["v"], 6)], [0.4, 0.016], "the function changes the dictionary that it was handed, and the caller sees it")
        self.assertEqual([f"{1.98796:.4f}", f"{0.001:.1%}", f"{1.5:<8.4f}|", -4.0 == 0 - 4.0], ["1.9880", "0.1%", "1.5000  |", True])
        self.assertEqual(len(train(START, 4.0, 3, step_plain)), 3, "a function is handed over like any other value, and called for each step")

    def test_the_first_step_of_the_optimizer_is_the_learning_rate_whatever_the_gradient(self):
        for gradient in (4.0, 0.04, 1e-3, 500.0):
            self.assertAlmostEqual(adaptive_step(gradient, {"m": 0.0, "v": 0.0}, 1), LR, places=6)
            self.assertAlmostEqual(adaptive_step(-gradient, {"m": 0.0, "v": 0.0}, 1), -LR, places=6)
        self.assertEqual(adaptive_step(0.0, {"m": 0.0, "v": 0.0}, 1), 0.0, "no gradient, no step")
        one, hundred = {"m": 0.0, "v": 0.0}, {"m": 0.0, "v": 0.0}
        for step, gradient in enumerate([1.0, -2.0, 0.5, 3.0], start=1):
            self.assertAlmostEqual(adaptive_step(gradient, one, step), adaptive_step(100 * gradient, hundred, step), places=8, msg="gradients a hundred times as large give the same steps")
        self.assertEqual([round(adaptive_step(4.0, {"m": 0.0, "v": 0.0}, 1), 6), round(adaptive_step(4.0, {"m": 0.36, "v": 0.016}, 2), 6)], [0.01, 0.009526])

    def test_without_decay_the_two_weights_move_alike_and_come_to_rest(self):
        busy = train(START, GRADIENTS["busy"], STEPS, step_plain)
        quiet = train(START, GRADIENTS["quiet"], STEPS, step_plain)
        self.assertEqual([at(busy), at(quiet)], [[1.99, 1.9845, 1.9824, 1.9824]] * 2)
        self.assertLess(max(abs(one - other) for one, other in zip(busy, quiet)), 1e-6, "the size of the gradients plays no part")

    def test_as_shipped_the_weight_with_small_gradients_is_pulled_far_harder(self):
        busy = train(START, GRADIENTS["busy"], STEPS, step_shipped)
        quiet = train(START, GRADIENTS["quiet"], STEPS, step_shipped)
        self.assertEqual([at(busy), at(quiet)], [[1.99, 1.9802, 1.9584, 1.9341], [1.99, 1.9024, 1.5281, 1.12]])
        self.assertAlmostEqual(busy[0], train(START, GRADIENTS["busy"], 1, step_plain)[0], places=8, msg="at the first step the decay cannot be seen at all")

    def test_taken_from_the_weight_the_decay_is_the_same_for_both(self):
        busy = train(START, GRADIENTS["busy"], STEPS, step_decoupled)
        quiet = train(START, GRADIENTS["quiet"], STEPS, step_decoupled)
        self.assertEqual([at(busy), at(quiet)], [[1.988, 1.9648, 1.8856, 1.7936]] * 2)
        self.assertLess(max(abs(one - other) for one, other in zip(busy, quiet)), 1e-6)
        self.assertAlmostEqual(busy[0], START - LR * DECAY * START - LR, places=8, msg="the first step: a thousandth of the weight, and one learning rate")

    def test_every_weight_is_the_one_that_the_whole_history_of_gradients_gives(self):
        for size in GRADIENTS.values():
            for how, take_step in (("plain", step_plain), ("shipped", step_shipped), ("decoupled", step_decoupled)):
                ours = train(START, size, STEPS, take_step)
                other = from_history(START, alternating(size, STEPS), how, SETTINGS)
                self.assertLess(max(abs(one - two) for one, two in zip(ours, other)), 1e-12, (size, how))

    def test_what_the_decay_took_in_a_hundred_steps(self):
        took = {}
        for name, size in GRADIENTS.items():
            plain = train(START, size, STEPS, step_plain)[-1]
            took[name] = (plain - train(START, size, STEPS, step_shipped)[-1], plain - train(START, size, STEPS, step_decoupled)[-1])
        self.assertEqual({name: (round(one, 4), round(two, 4)) for name, (one, two) in took.items()}, {"busy": (0.0483, 0.1888), "quiet": (0.8624, 0.1888)})
        self.assertEqual(round(took["quiet"][0] / took["busy"][0], 1), 17.8, "as shipped, about eighteen times as much from the weight with small gradients")
        self.assertEqual(round(START * (1 - (1 - LR * DECAY) ** STEPS), 4), 0.1904, "a thousandth at every step, compounded over a hundred steps")

    def test_the_rule_has_its_limits(self):
        state_plain, state_shipped, state_decoupled = ({"m": 0.0, "v": 0.0} for _ in range(3))
        plain = shipped = decoupled = START
        for step in range(1, 51):                     # a gradient that never changes its sign
            plain = step_plain(plain, 4.0, state_plain, step)
            shipped = step_shipped(shipped, 4.0, state_shipped, step)
            decoupled = step_decoupled(decoupled, 4.0, state_decoupled, step)
        self.assertEqual([round(plain, 4), round(shipped, 4), round(decoupled, 4)], [1.5, 1.5007, 1.4145],
                         "under a steady gradient every step is close to one learning rate: as shipped the decay pulls nothing down, and the weight even ends a little higher than without it")
        self.assertEqual(round(LR * DECAY * START, 6), 0.002, "the share is the learning rate times the decay: with a smaller learning rate the decay is smaller too")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(GRADIENTS)
        first = train(START, 4.0, 5, step_decoupled)
        first.append(0.0)
        self.assertEqual(len(train(START, 4.0, 5, step_decoupled)), 5, "every call builds a new list, with averages that start at zero")
        self.assertEqual(GRADIENTS, before)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its pull replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def pull(weight, anchor):")
        end = source.index("def train(start, size, steps, anchor):")
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def version(self, expression):
        return f"def pull(weight, anchor):\n    return {expression}"

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a weight that stands at its anchor is not pulled at all; got a pull of 0.0020\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([round(starter.pull(2.0, 2.0), 6), round(starter.pull(2.0, 5.0), 6)], [0.002, 0.002], "as shipped, the anchor plays no part")

    def test_starter_check_catches_a_version_that_never_pulls(self):
        self.assertEqual(self.first_line_of(self.version("0.0")), "NOT OK: a weight that is 1.0 above its anchor is pulled down by 0.0010; got 0.0000")

    def test_starter_check_catches_a_version_that_pulls_downward_only(self):
        self.assertEqual(self.first_line_of(self.version("LR * DECAY * abs(weight - anchor)")), "NOT OK: a weight that is 1.0 below its anchor is pulled up, a pull of -0.0010; got 0.0010")

    def test_starter_check_catches_a_version_that_uses_the_starting_value_of_the_lesson(self):
        self.assertEqual(self.first_line_of(self.version("LR * DECAY * (weight - START)")),
                         "NOT OK: the anchor is the one that is handed in: with an anchor of 0.0 the pull is that of the worked example, 0.0020; got 0.0000")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def pull(weight, anchor):
    share = LR * DECAY
    toward_zero = share * weight
    back = share * anchor
    return toward_zero - back'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_pulls_a_weight_toward_the_value_that_it_started_from(self):
        pull = practice_answer.pull
        self.assertEqual([practice_answer.LR, practice_answer.DECAY, practice_answer.START, practice_answer.STEPS, practice_answer.SIZE], [LR, DECAY, START, STEPS, 4.0], "the practice has the settings of the worked example")
        self.assertEqual([round(pull(2.0, 2.0), 9), round(pull(3.0, 2.0), 9), round(pull(1.0, 2.0), 9), round(pull(2.0, 0.0), 9), round(pull(-1.0, 0.5), 9)], [0.0, 0.001, -0.001, 0.002, -0.0015])
        toward_zero = practice_answer.train(START, 4.0, STEPS, 0.0)
        toward_start = practice_answer.train(START, 4.0, STEPS, START)
        self.assertLess(max(abs(one - other) for one, other in zip(toward_zero, train(START, 4.0, STEPS, step_decoupled))), 1e-12, "with an anchor of zero it is the worked example")
        self.assertEqual([round(toward_zero[-1], 4), round(toward_start[-1], 4), round(train(START, 4.0, STEPS, step_plain)[-1], 4)], [1.7936, 1.984, 1.9824])
        self.assertLess(max(abs(one - other) for one, other in zip(toward_start, from_history(START, alternating(4.0, STEPS), "decoupled", SETTINGS, anchor=START))), 1e-12)
        self.assertGreater(toward_start[-1], train(START, 4.0, STEPS, step_plain)[-1], "the weight is pulled back up toward where it started")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import math"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def pull(weight, anchor):"))
        self.assertEqual(segment(answer, "def train(start, size, steps, anchor):"), segment(source, "def train(start, size, steps, anchor):"))
        self.assertEqual(segment(source, "LR = 0.01", "SIZE = 4.0"), segment(text, "LR = 0.01", "GRADIENTS = {"), "the practice has the settings of the worked example")
        self.assertEqual(segment(source, "def adaptive_step(", "def pull("), segment(text, "def adaptive_step(", "def step_plain("), "and its adaptive_step")
        self.assertIn("    return LR * DECAY * weight\n", source)


def derive_trace():
    """Everything the animation shows, from the real functions: each weight
    after every step without decay and with the decay both ways, what the
    decay took from each weight, and the practice variation. Rounded to six
    decimals, since the last digits of a power may differ between Python
    and a browser."""
    def rounded(history):
        return [round(value, 6) for value in history]

    weights = {}
    took = {}
    for name, size in GRADIENTS.items():
        plain = train(START, size, STEPS, step_plain)
        shipped = train(START, size, STEPS, step_shipped)
        decoupled = train(START, size, STEPS, step_decoupled)
        weights[name] = {"size": size, "plain": rounded(plain), "shipped": rounded(shipped), "decoupled": rounded(decoupled)}
        took[name] = {"shipped": round(plain[-1] - shipped[-1], 4), "decoupled": round(plain[-1] - decoupled[-1], 4)}
    return {
        "start": START,
        "steps": STEPS,
        "share": round(LR * DECAY, 6),
        "weights": weights,
        "took": took,
        "practice": {"towardZero": round(practice_answer.train(START, practice_answer.SIZE, STEPS, 0.0)[-1], 4), "towardStart": round(practice_answer.train(START, practice_answer.SIZE, STEPS, START)[-1], 4)},
    }


class AnimationFixtures(unittest.TestCase):
    def test_settings_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "settings.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"lr": LR, "decay": DECAY, "beta1": BETA1, "beta2": BETA2, "tiny": TINY, "start": START, "steps": STEPS, "gradients": GRADIENTS, "practice": {"size": practice_answer.SIZE}})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
