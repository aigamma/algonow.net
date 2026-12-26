"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every score in training mode
is compared with one found another way, in which the inputs that stay are
named beforehand (lesson_support.py). The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import json
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone, score_another_way, stays
from eval_mode import practice_answer, starter
from eval_mode.solution import EXAMPLES, MODEL, count_right, dropout, forward, validate, validate_shipped

WEIGHTS = [-1.3, 0.8, 0.8, -1.0, 0.9, -1.0]
PLAIN = [-1.1, 0.69, -0.6, 2.07, -0.49, 1.67, -2.01, 0.4, -1.51, -0.32]


def model(training=True, rate=0.5):
    """A model of its own for one test: the lesson's weights, and a mode."""
    return {"weights": list(WEIGHTS), "rate": rate, "training": training}


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_a_model_and_ten_examples(self):
        self.assertEqual(MODEL, {"weights": WEIGHTS, "rate": 0.5, "training": True}, "the model of the file starts in training mode, as in a fine-tune")
        self.assertEqual([len(EXAMPLES), [label for inputs, label in EXAMPLES], {len(inputs) for inputs, label in EXAMPLES}], [10, [0, 1, 0, 1, 0, 1, 0, 1, 0, 1], {6}])
        self.assertEqual(EXAMPLES[1], ([0.0, 1.4, 0.7, 0.9, 0.9, 0.9], 1))
        self.assertTrue(all(0 <= value <= 2 for inputs, label in EXAMPLES for value in inputs))

    def test_a_function_can_change_a_dictionary_it_is_handed_and_one_seed_gives_one_run_of_numbers(self):
        self.assertEqual([random.Random(1).random(), random.Random(1).random() < 0.5], [random.Random(1).random(), True], "the same seed gives the same numbers, and a chance is a comparison")
        rng = random.Random(1)
        first = rng.random()
        self.assertNotEqual(first, rng.random(), "a generator moves on with every number it gives")
        switch = {"training": True}

        def off(one):
            one["training"] = False

        off(switch)
        answer = 1 if 0.69 > 0 else 0
        zero = 1 if 0.0 > 0 else 0
        pairs = []
        for weight, value in zip([2, 3], [10, 20, 30]):
            pairs.append(weight * value)
        runs = [7, 8]
        self.assertEqual([switch, answer, zero, pairs, runs[-1], 0.9 / (1 - 0.5), "run " + str(3)], [{"training": False}, 1, 0, [20, 60], 8, 1.8, "run 3"], "the function changed the dictionary of its caller")
        self.assertEqual([f"{0.5:.0%}", f"{0.69:+.2f}", f"{-3.6:+.2f}", f"{0.0:+.2f}", f"{'training':<12}|", f"{True}"], ["50%", "+0.69", "-3.60", "+0.00", "training    |", "True"])

    def test_dropout_switches_values_off_and_divides_the_ones_that_stay(self):
        values = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0]
        got = dropout(values, 0.5, random.Random(1))
        kept = stays(6, 0.5, random.Random(1))
        self.assertEqual(got, [value * 2 if keep else 0.0 for value, keep in zip(values, kept)])
        self.assertEqual([kept, got], [[False, True, True, False, False, False], [0.0, 2.0, 3.0, 0.0, 0.0, 0.0]])
        self.assertEqual([len(dropout(values, 0.5, random.Random(seed))) for seed in range(5)], [6] * 5, "a value that is switched off stays in its place, as a zero")
        self.assertEqual([dropout(values, 0.0, random.Random(1)), dropout(values, 0.75, random.Random(5))], [values, [0.0, 0.0, 6.0, 8.0, 0.0, 12.0]], "a rate of zero switches nothing off; at three quarters a value that stays is four times as large")
        rng = random.Random(1)
        other = random.Random(1)
        dropout(values, 0.5, rng)
        for _ in range(6):
            other.random()
        self.assertEqual(rng.random(), other.random(), "one random number for each value, and no more")
        self.assertEqual(dropout([], 0.5, random.Random(1)), [])

    def test_in_training_mode_the_score_is_the_score_of_the_inputs_that_stay(self):
        one = model()
        for seed in (1, 2, 3, 7):
            rng = random.Random(seed)
            names = random.Random(seed)
            for inputs, label in EXAMPLES:
                self.assertAlmostEqual(forward(one, inputs, rng), score_another_way(WEIGHTS, inputs, 0.5, stays(6, 0.5, names)), places=12)
        rng = random.Random(1)
        self.assertEqual([round(forward(one, EXAMPLES[5][0], rng), 2) for _ in range(5)], [3.52, 3.06, -1.8, 0.22, 0.0], "five passes over one example, and five scores")
        self.assertEqual(forward(one, [0.0] * 6, random.Random(1)), 0.0)

    def test_in_evaluation_mode_the_score_is_plain_and_no_random_number_is_drawn(self):
        one = model(training=False)
        self.assertEqual([round(forward(one, inputs, None), 2) for inputs, label in EXAMPLES], PLAIN)
        for inputs, label in EXAMPLES:
            self.assertAlmostEqual(forward(one, inputs, None), sum(weight * value for weight, value in zip(WEIGHTS, inputs)), places=12)
        rng = random.Random(4)
        other = random.Random(4)
        forward(one, EXAMPLES[0][0], rng)
        self.assertEqual(rng.random(), other.random(), "a generator that is handed in all the same is left where it was")
        self.assertEqual([forward(one, EXAMPLES[1][0], None), forward(one, EXAMPLES[1][0], None)], [forward(one, EXAMPLES[1][0], None)] * 2)

    def test_count_right_takes_a_score_above_zero_as_the_answer_one(self):
        one = model(training=False)
        self.assertEqual([count_right(one, EXAMPLES, None), count_right(one, EXAMPLES[:9], None), count_right(one, EXAMPLES[9:], None), count_right(one, [], None)], [9, 9, 0, 0], "the last example is the one that the checkpoint gets wrong")
        self.assertEqual([count_right(one, [([0.0] * 6, 0)], None), count_right(one, [([0.0] * 6, 1)], None)], [1, 0], "a score of exactly zero is the answer 0")
        self.assertEqual(count_right(one, [(inputs, 1 - label) for inputs, label in EXAMPLES], None), 1)

    def test_what_shipped_gives_one_checkpoint_three_results(self):
        one = model()
        self.assertEqual([validate_shipped(one, EXAMPLES, seed) for seed in (1, 2, 3)], [7, 8, 6])
        self.assertEqual([one["training"], validate_shipped(one, EXAMPLES, 1), validate_shipped(one, EXAMPLES, 1)], [True, 7, 7], "the mode is left alone, and one seed gives one result")
        for seed in (1, 2, 3):
            names = random.Random(seed)
            right = 0
            for inputs, label in EXAMPLES:
                if (1 if score_another_way(WEIGHTS, inputs, 0.5, stays(6, 0.5, names)) > 0 else 0) == label:
                    right += 1
            self.assertEqual(validate_shipped(one, EXAMPLES, seed), right, seed)
        self.assertEqual(validate_shipped(model(training=False), EXAMPLES, 1), 9, "it is the mode that decides: the same function is right for a model in evaluation mode")

    def test_validate_switches_to_evaluation_mode_and_gives_one_result(self):
        one = model()
        self.assertEqual([validate(one, EXAMPLES), one["training"], validate(one, EXAMPLES), validate(one, EXAMPLES)], [9, False, 9, 9])
        self.assertEqual([one["weights"], one["rate"]], [WEIGHTS, 0.5], "nothing but the mode is changed")
        other = model(training=False)
        self.assertEqual([validate(other, EXAMPLES), other["training"]], [9, False])
        self.assertEqual(validate(model(), EXAMPLES[:3]), 3)

    def test_on_average_dropout_leaves_the_score_where_it_is(self):
        one = model()
        inputs = EXAMPLES[5][0]
        rng = random.Random(11)
        total = 0.0
        plain = 0.0
        for _ in range(20000):
            total += forward(one, inputs, rng)
            plain += sum(weight * value for weight, value, keep in zip(WEIGHTS, inputs, stays(6, 0.5, rng)) if keep)
        exact = forward(model(training=False), inputs, None)
        self.assertEqual([round(exact, 2), round(total / 20000, 2), round(plain / 20000, 2)], [1.67, 1.66, 0.83], "with the division the mean is the plain score; without it, half of it")

    def test_the_rate_and_the_mode_have_their_limits(self):
        no_rate = model(rate=0.0)
        for inputs, label in EXAMPLES:
            self.assertEqual(forward(no_rate, inputs, random.Random(1)), forward(model(training=False), inputs, None), "a rate of zero is evaluation mode in all but name")
        heavy = model(rate=0.9)
        scores = [forward(heavy, EXAMPLES[1][0], random.Random(seed)) for seed in range(40)]
        self.assertEqual([scores.count(0.0), round(max(scores), 1), round(min(scores), 1)], [23, 11.2, -18.0], "at a rate of nine tenths most passes switch everything off, and what stays is ten times as large")
        counts = [validate_shipped(model(), EXAMPLES, seed) for seed in range(1, 41)]
        self.assertEqual([min(counts), max(counts), counts.count(9), counts.count(10)], [5, 10, 2, 1], "by luck a run in training mode can even beat the true result")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy([MODEL["weights"], MODEL["rate"], EXAMPLES])
        one = model()
        values = [1.0, 2.0]
        dropped = dropout(values, 0.5, random.Random(1))
        dropped.append(9.0)
        validate_shipped(one, EXAMPLES, 1)
        validate(one, EXAMPLES)
        self.assertEqual([[MODEL["weights"], MODEL["rate"], EXAMPLES], values, one["weights"]], [before, [1.0, 2.0], WEIGHTS], "dropout builds a new list, and the examples are only read")


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its validate replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def validate(model, examples):")
        end = source.index('if __name__ == "__main__":')
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a model that was in training mode is in training mode again after a validation; got False\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        one = model()
        self.assertEqual([starter.validate(one, EXAMPLES), one["training"]], [9, False], "as shipped it is the validate of the worked example")

    def test_starter_check_catches_a_version_that_does_not_hand_back_the_result(self):
        body = '''def validate(model, examples):
    before = model["training"]
    model["training"] = False
    try:
        count_right(model, examples, None)
    finally:
        model["training"] = before'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a validation runs in evaluation mode, where 9 of the 10 examples are right; got None")

    def test_starter_check_catches_a_version_that_always_switches_to_training_mode(self):
        body = '''def validate(model, examples):
    model["training"] = False
    try:
        return count_right(model, examples, None)
    finally:
        model["training"] = True'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a model that was in evaluation mode stays there: the mode is put back, and not set; got True")

    def test_starter_check_catches_a_version_that_an_error_leaves_in_evaluation_mode(self):
        body = '''def validate(model, examples):
    before = model["training"]
    model["training"] = False
    right = count_right(model, examples, None)
    model["training"] = before
    return right'''
        self.assertEqual(self.first_line_of(body), "NOT OK: an example without inputs raises an error, and the mode is put back all the same; got False")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def validate(model, examples):
    before = model["training"]
    model["training"] = False
    try:
        right = count_right(model, examples, None)
    except Exception:
        model["training"] = before
        raise
    model["training"] = before
    return right'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_puts_the_mode_back_whatever_happens(self):
        answer = practice_answer.validate
        self.assertEqual([practice_answer.MODEL, practice_answer.EXAMPLES], [{"weights": WEIGHTS, "rate": 0.5, "training": True}, EXAMPLES], "the practice has the model and the examples of the worked example")
        for before in (True, False):
            one = model(training=before)
            self.assertEqual([answer(one, EXAMPLES), one["training"], answer(one, EXAMPLES), one["training"]], [9, before, 9, before])
            with self.assertRaises(TypeError):
                answer(one, [(None, 1)])
            self.assertEqual(one["training"], before, "the error goes on to the caller, and the mode is back")
            self.assertEqual([one["weights"], one["rate"], sorted(one)], [WEIGHTS, 0.5, ["rate", "training", "weights"]])
        seen = []
        watched = model()

        class Watching(list):
            def __iter__(self):
                seen.append(watched["training"])
                return super().__iter__()

        answer(watched, Watching(EXAMPLES))
        self.assertEqual([seen, watched["training"]], [[False], True], "while the examples are scored the model is in evaluation mode")
        steps = []
        loop = model()
        for step in range(1, 7):
            steps.append(loop["training"])
            if step == 3:
                answer(loop, EXAMPLES)
        self.assertEqual(steps, [True] * 6, "every step of a loop runs in training mode")
        shipped = model()
        steps = []
        for step in range(1, 7):
            steps.append(shipped["training"])
            if step == 3:
                starter.validate(shipped, EXAMPLES)
        self.assertEqual(steps, [True, True, True, False, False, False], "as shipped the steps after the validation run without dropout")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def validate(model, examples):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertEqual(segment(source, "# The last layer of the classifier", "def validate("), segment(text, "# The last layer of the classifier", "def validate_shipped("), "the practice has the model, the examples, and the functions of the worked example")
        self.assertEqual(segment(source, '    model["training"] = False\n', 'if __name__ == "__main__":'), segment(text, '    model["training"] = False\n', 'if __name__ == "__main__":'), "as shipped the practice validates as the worked example does")


def derive_trace():
    """Everything the animation shows, from the real functions: the model,
    the labels, the plain score and the answer of every example in
    evaluation mode, and for the three runs that shipped the inputs that
    stay, the scores, the answers, and the count; and the practice
    variation, as the number of steps of a small loop that run in
    training mode."""
    weights = MODEL["weights"]
    rate = MODEL["rate"]
    plain = {"weights": weights, "rate": rate, "training": False}
    scores = [round(forward(plain, inputs, None), 6) for inputs, label in EXAMPLES]
    evaluation = {"scores": scores, "answers": [1 if score > 0 else 0 for score in scores], "right": count_right(plain, EXAMPLES, None)}
    runs = []
    for seed in (1, 2, 3):
        noisy = {"weights": weights, "rate": rate, "training": True}
        rng = random.Random(seed)
        names = random.Random(seed)
        kept = []
        scores = []
        for inputs, label in EXAMPLES:
            kept.append(stays(len(inputs), rate, names))
            scores.append(round(forward(noisy, inputs, rng), 6))
        runs.append({"seed": seed, "kept": kept, "scores": scores, "answers": [1 if score > 0 else 0 for score in scores], "right": validate_shipped(noisy, EXAMPLES, seed)})
    loops = {}
    for name, function in (("shipped", starter.validate), ("restored", practice_answer.validate)):
        loop = {"weights": weights, "rate": rate, "training": True}
        with_dropout = 0
        for step in range(1, 7):
            if loop["training"]:
                with_dropout += 1
            if step == 3:
                function(loop, EXAMPLES)
        loops[name] = with_dropout
    return {"rate": rate, "weights": weights, "labels": [label for inputs, label in EXAMPLES], "evaluation": evaluation, "runs": runs,
            "practice": {"steps": 6, "after": 3, "shipped": loops["shipped"], "restored": loops["restored"]}}


class AnimationFixtures(unittest.TestCase):
    def test_model_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "model.json").read_text(encoding="utf-8"))
        kept = {}
        for seed in (1, 2, 3):
            names = random.Random(seed)
            kept[str(seed)] = [stays(len(inputs), MODEL["rate"], names) for inputs, label in EXAMPLES]
        self.assertEqual(data, {"weights": MODEL["weights"], "rate": MODEL["rate"], "examples": [[inputs, label] for inputs, label in EXAMPLES], "kept": kept},
                         "the inputs that stay in each of the three runs are the ones that the generator of that seed names")

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([[run["right"] for run in trace["runs"]], trace["evaluation"]["right"], trace["practice"]], [[7, 8, 6], 9, {"steps": 6, "after": 3, "shipped": 3, "restored": 6}])
        for run in trace["runs"]:
            self.assertEqual(run["right"], sum(1 for answer, label in zip(run["answers"], trace["labels"]) if answer == label))
            for inputs, kept, score in zip([inputs for inputs, label in EXAMPLES], run["kept"], run["scores"]):
                self.assertAlmostEqual(score, score_another_way(MODEL["weights"], inputs, MODEL["rate"], kept), places=6)


if __name__ == "__main__":
    unittest.main()
