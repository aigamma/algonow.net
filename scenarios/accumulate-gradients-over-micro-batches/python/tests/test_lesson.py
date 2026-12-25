"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every update of the lesson run
is compared to twelve decimal places with a replay over exact fractions that
uses no accumulators at all (lesson_support.py). The seeded property checks
and the comparison with the loop that shipped live beside this file in
test_measurements.py."""
import copy
import json
import unittest
from fractions import Fraction

from gradient_accumulation import practice_answer
from gradient_accumulation.solution import (ACCUMULATE, LEARNING_RATE, MICRO_BATCHES, gradient_sum, run_epochs,
                                            shipped_epoch, train_epoch)
from lesson_support import (FIXTURES, PACKAGE, exact_run, expected, groups_by_count, groups_by_examples, run_alone,
                            run_source_alone)

BIG_BATCHES = [MICRO_BATCHES[0] + MICRO_BATCHES[1] + MICRO_BATCHES[2] + MICRO_BATCHES[3], MICRO_BATCHES[4]]


def three_epochs(epoch, batches, accumulate):
    """The weight after every update over three epochs from 0.0."""
    weight, weights = 0.0, []
    for _ in range(3):
        weight, updates = epoch(weight, batches, LEARNING_RATE, accumulate)
        weights.extend(update["weight"] for update in updates)
    return weights


class WorkedExample(unittest.TestCase):
    def assertUpdatesEqual(self, updates, exact):
        self.assertEqual([(u["step"], u["examples"]) for u in updates], [(u["step"], u["examples"]) for u in exact])
        for got, want in zip(updates, exact):
            self.assertAlmostEqual(got["gradient"], float(want["gradient"]), places=12)
            self.assertAlmostEqual(got["weight"], float(want["weight"]), places=12)

    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_ten_examples_in_five_micro_batches_of_two(self):
        self.assertEqual([len(batch) for batch in MICRO_BATCHES], [2, 2, 2, 2, 2])
        self.assertEqual((LEARNING_RATE, ACCUMULATE), (0.15, 4))
        first_eight = [example for batch in MICRO_BATCHES[:4] for example in batch]
        self.assertEqual(sum(x * y for x, y in first_eight), 102)
        self.assertEqual(sum(x * x for x, y in first_eight), 33)
        everything = first_eight + MICRO_BATCHES[4]
        self.assertEqual(Fraction(sum(x * y for x, y in everything), sum(x * x for x, y in everything)), Fraction(117, 38),
                         "the least squares weight for all ten examples, about 3.08")

    def test_gradient_sum_adds_each_example(self):
        self.assertEqual([gradient_sum(0.0, batch) for batch in MICRO_BATCHES], [-15.0, -29.0, -18.0, -40.0, -15.0])
        self.assertEqual(gradient_sum(3.0, [(1, 3), (2, 6)]), 0.0, "no error, no gradient")
        self.assertEqual(gradient_sum(1.0, [(2, 7)]), (1.0 * 2 - 7) * 2)
        self.assertEqual(gradient_sum(5.0, []), 0.0)

    def test_the_two_updates_of_the_first_epoch(self):
        weight, updates = train_epoch(0.0, MICRO_BATCHES, LEARNING_RATE, ACCUMULATE)
        self.assertEqual([(u["step"], u["examples"]) for u in updates], [(4, 8), (5, 2)])
        self.assertAlmostEqual(updates[0]["gradient"], -12.75, places=12)          # -102 / 8
        self.assertAlmostEqual(updates[0]["weight"], 1.9125, places=12)            # 0.15 * 12.75
        self.assertAlmostEqual(updates[1]["gradient"], -2.71875, places=12)        # -5.4375 / 2 at weight 1.9125
        self.assertAlmostEqual(updates[1]["weight"], 2.3203125, places=12)
        self.assertEqual(weight, updates[-1]["weight"])
        self.assertUpdatesEqual(updates, exact_run(0.0, MICRO_BATCHES, LEARNING_RATE, groups_by_count(MICRO_BATCHES, ACCUMULATE))[1])

    def test_three_epochs_match_the_exact_replay_and_the_batch_of_eight(self):
        accumulated = three_epochs(train_epoch, MICRO_BATCHES, ACCUMULATE)
        direct = three_epochs(train_epoch, BIG_BATCHES, 1)
        self.assertEqual(len(accumulated), 6)
        self.assertEqual([round(weight, 4) for weight in accumulated], [1.9125, 2.3203, 2.7971, 2.8732, 3.0079, 3.0049])
        for ours, theirs in zip(accumulated, direct, strict=True):
            self.assertAlmostEqual(ours, theirs, places=12, msg="accumulating four micro-batches of two is the batch of eight")
        weight = Fraction(0)
        exact = []
        for _ in range(3):
            weight, updates = exact_run(weight, MICRO_BATCHES, LEARNING_RATE, groups_by_count(MICRO_BATCHES, ACCUMULATE))
            exact.extend(update["weight"] for update in updates)
        for got, want in zip(accumulated, exact, strict=True):
            self.assertAlmostEqual(got, float(want), places=12)

    def test_other_values_of_accumulate(self):
        for accumulate, sizes in [(1, [2, 2, 2, 2, 2]), (2, [4, 4, 2]), (3, [6, 4]), (5, [10]), (7, [10])]:
            weight, updates = train_epoch(0.0, MICRO_BATCHES, LEARNING_RATE, accumulate)
            self.assertEqual([update["examples"] for update in updates], sizes, f"accumulate {accumulate}")
            self.assertEqual(updates[-1]["step"], 5, "the last micro-batch always produces an update")
            self.assertUpdatesEqual(updates, exact_run(0.0, MICRO_BATCHES, LEARNING_RATE, groups_by_count(MICRO_BATCHES, accumulate))[1])
        self.assertEqual(train_epoch(1.5, [], LEARNING_RATE, 4), (1.5, []), "no micro-batches, no update")

    def test_invalid_inputs_are_rejected(self):
        for accumulate in (0, -2):
            with self.assertRaises(ValueError) as caught:
                train_epoch(0.0, MICRO_BATCHES, LEARNING_RATE, accumulate)
            self.assertEqual(str(caught.exception), f"accumulate must be at least 1, got {accumulate}")
        with self.assertRaises(ValueError) as caught:
            train_epoch(0.0, [[(1, 3)], []], LEARNING_RATE, 2)
        self.assertEqual(str(caught.exception), "micro-batch 2 is empty")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(MICRO_BATCHES)
        train_epoch(0.0, MICRO_BATCHES, LEARNING_RATE, ACCUMULATE)
        shipped_epoch(0.0, MICRO_BATCHES, LEARNING_RATE, ACCUMULATE)
        self.assertEqual(MICRO_BATCHES, before)

    def test_run_epochs_returns_the_final_weight_and_a_printed_row(self):
        weight, row = run_epochs(train_epoch, MICRO_BATCHES, ACCUMULATE)
        self.assertEqual(row, "   1.9125   2.3203   2.7971   2.8732   3.0079   3.0049")
        self.assertAlmostEqual(weight, three_epochs(train_epoch, MICRO_BATCHES, ACCUMULATE)[-1], places=12)
        weight, row = run_epochs(shipped_epoch, MICRO_BATCHES, ACCUMULATE)
        self.assertEqual(row, "   7.6500  -3.6338  13.0098")
        self.assertEqual(run_epochs(train_epoch, MICRO_BATCHES, ACCUMULATE, epochs=1)[1], "   1.9125   2.3203")


class PracticeVariation(unittest.TestCase):
    TRIGGER = "        if step % accumulate == 0 or step == len(batches):\n"

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: expected two updates built from [5, 5] examples; got [8, 2]"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_trigger_that_drops_the_last_micro_batches(self):
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual(starter.count(self.TRIGGER), 1)
        result = run_source_alone(starter.replace(self.TRIGGER, "        if seen >= accumulate:\n"))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn("NOT OK: with a target of 6, expected updates built from [6, 4] examples; got [6]", result.stdout)
        self.assertEqual(result.stderr, "")

    def test_following_the_hint_in_the_starter_prints_the_expected_output(self):
        """The one-line edit the hint describes: test `seen` where the step number was tested."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        result = run_source_alone(starter.replace(self.TRIGGER, "        if seen >= accumulate or step == len(batches):\n"))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_updates_by_examples_waiting(self):
        ragged = practice_answer.RAGGED
        self.assertEqual([len(batch) for batch in ragged], [3, 2, 1, 2, 2])
        self.assertEqual([example for batch in ragged for example in batch], [example for batch in MICRO_BATCHES for example in batch],
                         "the same ten examples in the same order")
        self.assertEqual(practice_answer.MIN_EXAMPLES, 4)
        for target, sizes in [(1, [3, 2, 1, 2, 2]), (4, [5, 5]), (5, [5, 5]), (6, [6, 4]), (10, [10]), (25, [10])]:
            weight, updates = practice_answer.train_epoch(0.0, ragged, LEARNING_RATE, target)
            self.assertEqual([update["examples"] for update in updates], sizes, f"target {target}")
            exact_weight, exact = exact_run(0.0, ragged, LEARNING_RATE, groups_by_examples(ragged, target))
            self.assertEqual([update["step"] for update in updates], [update["step"] for update in exact])
            for got, want in zip(updates, exact, strict=True):
                self.assertAlmostEqual(got["gradient"], float(want["gradient"]), places=12)
                self.assertAlmostEqual(got["weight"], float(want["weight"]), places=12)
            self.assertAlmostEqual(weight, float(exact_weight), places=12)
        weight, updates = practice_answer.train_epoch(0.0, ragged, LEARNING_RATE, 4)
        self.assertEqual([round(update["weight"], 4) for update in updates], [1.74, 2.5182])
        self.assertEqual([round(update["gradient"], 4) for update in updates], [-11.6, -5.188])

    def test_answer_keeps_the_guards(self):
        with self.assertRaises(ValueError) as caught:
            practice_answer.train_epoch(0.0, practice_answer.RAGGED, LEARNING_RATE, 0)
        self.assertEqual(str(caught.exception), "min_examples must be at least 1, got 0")
        with self.assertRaises(ValueError):
            practice_answer.train_epoch(0.0, [[(1, 3)], []], LEARNING_RATE, 2)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        self.assertEqual(segment(answer, "LEARNING_RATE = ", "# --- answer begins ---"), segment(starter, "LEARNING_RATE = ", "def train_epoch"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "def gradient_sum", "def train_epoch"), segment(solution, "def gradient_sum", "def train_epoch"),
                         "the practice uses the solution's gradient_sum")
        self.assertEqual(segment(starter, "    if accumulate < 1:", 'if __name__ == "__main__":'),
                         segment(solution, "    if accumulate < 1:", "def shipped_epoch"),
                         "the starter's train_epoch is the solution's, apart from its docstring")


def six(value):
    return round(float(value), 6)


def derive_trace():
    """Everything the animation needs, from the real functions: each
    micro-batch of the first epoch with the weight it was computed at and its
    gradient sum, the first epoch's updates, the weight after every update over
    three epochs for the accumulated loop, for batches of eight and two, and
    for the loop that shipped, and the practice answer's run on the ragged
    packing. Floats carry six decimals. The animation's JavaScript port must
    reproduce this exactly."""
    weight, updates = train_epoch(0.0, MICRO_BATCHES, LEARNING_RATE, ACCUMULATE)
    contributions = []
    at = 0.0
    done = {update["step"]: update["weight"] for update in updates}
    for step, batch in enumerate(MICRO_BATCHES, start=1):
        contributions.append({"step": step, "weight": six(at), "sum": six(gradient_sum(at, batch)), "examples": len(batch)})
        at = done.get(step, at)
    practice_weight, practice_updates = practice_answer.train_epoch(0.0, practice_answer.RAGGED, LEARNING_RATE, practice_answer.MIN_EXAMPLES)

    def records(items):
        return [{"step": u["step"], "examples": u["examples"], "gradient": six(u["gradient"]), "weight": six(u["weight"])} for u in items]

    return {
        "learningRate": LEARNING_RATE,
        "accumulate": ACCUMULATE,
        "contributions": contributions,
        "updates": records(updates),
        "accumulated": [six(value) for value in three_epochs(train_epoch, MICRO_BATCHES, ACCUMULATE)],
        "direct": [six(value) for value in three_epochs(train_epoch, BIG_BATCHES, 1)],
        "shipped": [six(value) for value in three_epochs(shipped_epoch, MICRO_BATCHES, ACCUMULATE)],
        "practice": {"sizes": [len(batch) for batch in practice_answer.RAGGED], "minExamples": practice_answer.MIN_EXAMPLES,
                     "updates": records(practice_updates), "weight": six(practice_weight)},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on batches.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift."""

    def test_batches_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "batches.json").read_text(encoding="utf-8"))
        as_lists = lambda batches: [[list(example) for example in batch] for batch in batches]
        self.assertEqual(fixture, {"learningRate": LEARNING_RATE, "accumulate": ACCUMULATE, "microBatches": as_lists(MICRO_BATCHES),
                                   "ragged": as_lists(practice_answer.RAGGED), "minExamples": practice_answer.MIN_EXAMPLES})

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual(trace["contributions"], [
            {"step": 1, "weight": 0.0, "sum": -15.0, "examples": 2}, {"step": 2, "weight": 0.0, "sum": -29.0, "examples": 2},
            {"step": 3, "weight": 0.0, "sum": -18.0, "examples": 2}, {"step": 4, "weight": 0.0, "sum": -40.0, "examples": 2},
            {"step": 5, "weight": 1.9125, "sum": -5.4375, "examples": 2}])
        self.assertEqual(trace["updates"], [{"step": 4, "examples": 8, "gradient": -12.75, "weight": 1.9125},
                                            {"step": 5, "examples": 2, "gradient": -2.71875, "weight": 2.320312}])
        self.assertEqual(trace["accumulated"], trace["direct"])
        self.assertEqual(trace["shipped"], [7.65, -3.63375, 13.009781])
        self.assertEqual(trace["practice"]["updates"], [{"step": 2, "examples": 5, "gradient": -11.6, "weight": 1.74},
                                                        {"step": 5, "examples": 5, "gradient": -5.188, "weight": 2.5182}])


if __name__ == "__main__":
    unittest.main()
