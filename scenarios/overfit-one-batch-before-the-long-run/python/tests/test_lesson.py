"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the loss is compared with one
written as another formula, and its slopes with slopes that are measured by
nudging each weight (lesson_support.py). What the check catches among loops
and batches that are broken in known ways is measured beside this file in
test_measurements.py."""
import json
import math
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, loss_another_way, run_alone, run_source_alone, slopes_another_way
from one_batch import practice_answer, starter
from one_batch.solution import BAR, BATCH, RATE, SHOWN, STEPS, TINY, loss_of, overfit, predict, slopes_of, step, step_as_shipped

START = [0.0, 0.0, 0.0]


def seeded_weights(rng):
    return [round(rng.uniform(-4, 4), 3) for _ in range(3)]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_one_batch_of_eight_examples(self):
        self.assertEqual([len(BATCH), [label for features, label in BATCH], {len(features) for features, label in BATCH}, RATE, STEPS, BAR, SHOWN, TINY], [8, [1, 1, 1, 1, 0, 0, 0, 0], {2}, 1.0, 300, 0.1, (0, 1, 10, 25, 75, 150, 300), 1e-12])
        self.assertTrue(all(first > second for (first, second), label in BATCH if label == 1) and all(first < second for (first, second), label in BATCH if label == 0), "the label is 1 where the first number is the larger one: a batch that can be learned")
        self.assertEqual(len({features for features, label in BATCH}), 8, "no two examples have the same numbers")

    def test_the_python_constructs_do_what_the_page_says(self):
        numbers = [1.0, 2.0, 3.0]
        for number in numbers:
            number = number * 10
        doubled = []
        for number in numbers:
            doubled.append(number * 2)
        by_place = list(numbers)
        for place, number in enumerate(numbers):
            by_place[place] = number + 1
        self.assertEqual([numbers, doubled, by_place, [0.0] * 3, numbers[-1], sorted([3, 1, 2], reverse=True), abs.__call__(-2) if False else abs(-2)], [[1.0, 2.0, 3.0], [2.0, 4.0, 6.0], [2.0, 3.0, 4.0], [0.0, 0.0, 0.0], 3.0, [3, 2, 1], 2],
                         "a new value given to the name of a loop changes nothing in the list; append makes a new list, and a place in square brackets changes the old one")

        def twice(function, value):
            return function(function(value))

        self.assertEqual([twice(abs, -3), twice(len, "ab") if False else twice(str.upper, "ab"), round(math.exp(0), 9), round(math.log(math.e), 9), max(0.0, TINY)], [3, "AB", 1.0, 1.0, 1e-12], "a function is handed over as a value")

    def test_predict_is_a_chance_and_cannot_overflow(self):
        self.assertEqual([predict(START, (0.9, 0.2)), round(predict([2.0, -2.0, 0.0], (0.9, 0.2)), 6), round(predict([2.0, -2.0, 0.0], (0.2, 0.9)), 6), predict([1000.0, 0.0, 0.0], (1.0, 0.0)), predict([-1000.0, 0.0, 0.0], (1.0, 0.0)), predict([0.0, 0.0, -5000.0], (0.0, 0.0))],
                         [0.5, 0.802184, 0.197816, 1.0, 0.0, 0.0], "one half before any training; and no error however far the total runs")
        chances = [predict([0.0, 0.0, float(total)], (0.0, 0.0)) for total in range(-2000, 2001, 50)]
        self.assertEqual([chances[0], chances[-1], chances == sorted(chances), chances[40], all(0.0 <= chance <= 1.0 for chance in chances)], [0.0, 1.0, True, 0.5, True], "for every total from -2000 to 2000 there is a chance, and a larger total never gives a smaller one")
        rng = random.Random(11100)
        for _ in range(300):
            weights = seeded_weights(rng)
            for features, label in BATCH:
                total = weights[2] + weights[0] * features[0] + weights[1] * features[1]
                self.assertAlmostEqual(predict(weights, features), 1 / (1 + math.exp(-total)), places=12)
                self.assertAlmostEqual(predict(weights, features) + predict([-weight for weight in weights], features), 1.0, places=12, msg="the chance of the other label is what is left to 1")

    def test_loss_of_is_the_mean_loss_made_another_way(self):
        self.assertEqual([round(loss_of(START, BATCH), 9), round(math.log(2), 9), round(loss_of([20.0, -20.0, 0.0], BATCH), 3), round(loss_of([-20.0, 20.0, 0.0], BATCH), 2), round(loss_of([-5000.0, 5000.0, 0.0], BATCH), 3), round(-math.log(TINY), 3)],
                         [0.693147181, 0.693147181, 0.001, 10.5, 27.631, 27.631], "0.693 when every chance is one half, near 0 when every chance is near its label, and never more than the log of the least chance allows")
        rng = random.Random(11101)
        for _ in range(300):
            weights = seeded_weights(rng)
            self.assertAlmostEqual(loss_of(weights, BATCH), loss_another_way(weights, BATCH), places=9, msg=str(weights))
            self.assertGreater(loss_of(weights, BATCH), 0)

    def test_slopes_of_are_the_slopes_measured_by_nudging_each_weight(self):
        self.assertEqual([round(slope, 6) for slope in slopes_of(START, BATCH)], [-0.125, 0.1375, 0.0], "at the start, raising the first weight lowers the loss, and raising the second one raises it")
        rng = random.Random(11102)
        for _ in range(200):
            weights = seeded_weights(rng)
            for ours, measured in zip(slopes_of(weights, BATCH), slopes_another_way(weights, BATCH)):
                self.assertAlmostEqual(ours, measured, places=6, msg=str(weights))

    def test_what_shipped_changes_the_name_of_the_loop_and_not_the_list(self):
        weights = [0.3, -0.2, 0.1]
        after = step_as_shipped(weights, BATCH, RATE)
        self.assertEqual([after, after is weights, weights, loss_of(after, BATCH) == loss_of(weights, BATCH)], [[0.3, -0.2, 0.1], True, [0.3, -0.2, 0.1], True], "the same list comes back, with the same numbers in it")
        self.assertEqual(len(set(overfit(step_as_shipped, BATCH, 50))), 1, "so the loss is the same after every step")

    def test_step_gives_a_new_list_with_each_weight_moved_against_its_slope(self):
        weights = [0.3, -0.2, 0.1]
        after = step(weights, BATCH, RATE)
        self.assertEqual([after is weights, weights, len(after), loss_of(after, BATCH) < loss_of(weights, BATCH)], [False, [0.3, -0.2, 0.1], 3, True])
        for now, before, slope in zip(after, weights, slopes_another_way(weights, BATCH)):
            self.assertAlmostEqual(now, before - RATE * slope, places=6)
        self.assertEqual([step(weights, BATCH, 0.0), [round(weight, 6) for weight in step(START, BATCH, RATE)], [round(weight, 6) for weight in step(START, BATCH, 2.0)]], [weights, [0.125, -0.1375, 0.0], [0.25, -0.275, 0.0]], "with a rate of 0 nothing moves, and twice the rate moves twice as far")

    def test_overfit_trains_on_one_batch_alone_and_returns_every_loss(self):
        shipped, repaired = overfit(step_as_shipped, BATCH, STEPS), overfit(step, BATCH, STEPS)
        self.assertEqual([len(shipped), len(repaired), {round(loss, 6) for loss in shipped}, [round(repaired[count], 6) for count in (0, 1, 10, 25, 75, 100, 101, 150, 300)]], [301, 301, {0.693147}, [0.693147, 0.659259, 0.445048, 0.279673, 0.126179, 0.100377, 0.099579, 0.072345, 0.041047]])
        self.assertEqual([shipped[-1] < BAR, repaired[-1] < BAR, all(later < earlier for earlier, later in zip(repaired, repaired[1:])), overfit(step, BATCH, 0)], [False, True, True, [loss_of(START, BATCH)]],
                         "as shipped the loss never moves: stop; repaired it falls at every step and ends under the bar: go")
        weights = list(START)
        for count in range(1, 31):
            weights = [weight - RATE * slope for weight, slope in zip(weights, slopes_another_way(weights, BATCH))]
            self.assertAlmostEqual(repaired[count], loss_another_way(weights, BATCH), places=5, msg="the same training with measured slopes and the other formula for the loss")

    def test_the_table_in_the_output_is_the_one_made_another_way(self):
        lines = expected("expected-output.txt").splitlines()
        self.assertEqual([lines[0], lines[2].split(), len(lines), lines[-1]], ["one batch of 8 examples, 300 steps on that batch alone, and a bar of 0.10 for the loss", ["after", "step", "as", "shipped", "repaired"], 15, "OK"])
        weights = list(START)
        seen = {0: loss_another_way(weights, BATCH)}
        for count in range(1, STEPS + 1):
            weights = step(weights, BATCH, RATE)
            seen[count] = loss_another_way(weights, BATCH)
        for row, count in zip(lines[3:10], SHOWN):
            self.assertEqual(row.split(), [str(count), "0.693", f"{seen[count]:.3f}"])
            self.assertGreater(abs(seen[count] * 1000 % 1 - 0.5), 0.1, "no printed loss sits on a rounding edge")
        self.assertEqual(lines[11:13], ["as shipped: the loss is 0.693 after 300 steps, not under the bar: stop, this loop cannot learn", "repaired: the loss is 0.041 after 300 steps, under the bar: go"])

    def test_the_check_has_its_limits(self):
        one_label = [(features, 1) for features, label in BATCH]
        twins = [((0.9, 0.2), 1), ((0.9, 0.2), 0)] + BATCH[2:]

        def wrong_sign(weights, batch, rate):
            return [weight + rate * slope for weight, slope in zip(weights, slopes_of(weights, batch))]

        runaway = overfit(wrong_sign, BATCH, STEPS)
        self.assertEqual([round(overfit(step, one_label, STEPS)[-1], 4), round(overfit(step, twins, STEPS)[-1], 4), round(overfit(step, twins, 3000)[-1], 4), round(runaway[1], 4), round(runaway[-1], 3), all(math.isfinite(loss) for loss in runaway)],
                         [0.0023, 0.3838, 0.3737, 0.7283, 13.816, True],
                         "a batch whose labels are all 1 is learned at once, so the check says go for data that is wrong; a batch with two equal inputs and two labels cannot be learned by any loop; and a loop that runs away ends with a large loss, and no error")

    def test_inputs_are_not_modified(self):
        batch = list(BATCH)
        weights = [0.3, -0.2, 0.1]
        loss_of(weights, BATCH)
        slopes_of(weights, BATCH)
        step(weights, BATCH, RATE)
        overfit(step, BATCH, 5)
        self.assertEqual([BATCH, weights], [batch, [0.3, -0.2, 0.1]])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its needed replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def needed(step_of, batch, limit):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: the repaired step is under the bar after 101 steps; got 300\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.needed(starter.step, BATCH, 300), starter.needed(starter.step_as_shipped, BATCH, 40), starter.BATCH == BATCH, starter.BAR, starter.RATE], [300, 40, True, BAR, RATE], "as shipped every step is taken, and the limit comes back")

    def test_starter_check_catches_a_version_that_gives_the_limit_when_the_bar_is_never_reached(self):
        body = '''def needed(step_of, batch, limit):
    weights = [0.0] * (len(batch[0][0]) + 1)
    for count in range(1, limit + 1):
        weights = step_of(weights, batch, RATE)
        if loss_of(weights, batch) < BAR:
            return count
    return limit'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the step as shipped never gets under the bar, so None; got 300")

    def test_starter_check_catches_a_version_that_stops_one_step_before_the_limit(self):
        body = '''def needed(step_of, batch, limit):
    weights = [0.0] * (len(batch[0][0]) + 1)
    for count in range(1, limit):
        weights = step_of(weights, batch, RATE)
        if loss_of(weights, batch) < BAR:
            return count
    return None'''
        self.assertEqual(self.first_line_of(body), "NOT OK: with a limit of 101 the last step still counts: 101; got None")

    def test_starter_check_catches_a_version_that_takes_one_step_too_many(self):
        body = '''def needed(step_of, batch, limit):
    weights = [0.0] * (len(batch[0][0]) + 1)
    for count in range(1, limit + 2):
        weights = step_of(weights, batch, RATE)
        if loss_of(weights, batch) < BAR:
            return count
    return None'''
        self.assertEqual(self.first_line_of(body), "NOT OK: with a limit of 100 the loop is one step short, so None; got 101")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def needed(step_of, batch, limit):
    weights = [0.0] * (len(batch[0][0]) + 1)
    count = 0
    while count < limit:
        weights = step_of(weights, batch, RATE)
        count += 1
        if loss_of(weights, batch) < BAR:
            break
    else:
        return None
    return count'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_the_first_step_after_which_the_loss_is_under_the_bar(self):
        needed = practice_answer.needed
        self.assertEqual([needed(practice_answer.step, BATCH, 300), needed(practice_answer.step_as_shipped, BATCH, 300), needed(practice_answer.step, BATCH, 101), needed(practice_answer.step, BATCH, 100), needed(practice_answer.step, BATCH, 0)], [101, None, 101, None, None])
        losses = overfit(step, BATCH, STEPS)
        self.assertEqual([losses[100] >= BAR, losses[101] < BAR, next(count for count, loss in enumerate(losses) if loss < BAR)], [True, True, 101], "the loss is 0.1004 after 100 steps and 0.0996 after 101")
        self.assertEqual([practice_answer.loss_of(START, BATCH), practice_answer.slopes_of(START, BATCH), practice_answer.BATCH], [loss_of(START, BATCH), slopes_of(START, BATCH), BATCH], "the practice file has the functions of the worked example")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import math"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def needed(step_of, batch, limit):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertEqual(segment(source, "def predict(weights, features):", "def needed(step_of, batch, limit):"), segment(solution, "def predict(weights, features):", "def overfit(step_of, batch, steps):"), "the practice file has the functions of the worked example")
        self.assertIn("    return limit\n", source)


def derive_trace():
    """Everything the animation shows, from the real functions: the loss on
    the batch after every step, as shipped and repaired, rounded to six
    places; both verdicts; and the practice variation."""
    shipped, repaired = overfit(step_as_shipped, BATCH, STEPS), overfit(step, BATCH, STEPS)
    return {"steps": STEPS, "bar": BAR, "examples": len(BATCH), "shown": list(SHOWN), "shipped": [round(loss, 6) for loss in shipped], "repaired": [round(loss, 6) for loss in repaired],
            "shippedGoes": shipped[-1] < BAR, "repairedGoes": repaired[-1] < BAR,
            "practice": {"repaired": practice_answer.needed(practice_answer.step, BATCH, STEPS), "shipped": practice_answer.needed(practice_answer.step_as_shipped, BATCH, STEPS)}}


class AnimationFixtures(unittest.TestCase):
    def test_batch_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "batch.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"batch": [[list(features), label] for features, label in BATCH], "rate": RATE, "steps": STEPS, "bar": BAR, "tiny": TINY, "shown": list(SHOWN)})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([len(trace["shipped"]), len(trace["repaired"]), set(trace["shipped"]), [trace["repaired"][count] for count in trace["shown"]], trace["shippedGoes"], trace["repairedGoes"], trace["practice"]],
                         [301, 301, {0.693147}, [0.693147, 0.659259, 0.445048, 0.279673, 0.126179, 0.072345, 0.041047], False, True, {"repaired": 101, "shipped": None}])
        self.assertTrue(all(abs(loss * 1e6 % 1 - 0.5) > 1e-5 for loss in overfit(step, BATCH, STEPS)), "no loss sits on the edge of its sixth place, so that the same training in another language rounds the same way")


if __name__ == "__main__":
    unittest.main()
