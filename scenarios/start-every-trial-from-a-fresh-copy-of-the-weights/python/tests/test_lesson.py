"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the loss, the training, and
both sweeps are compared with ones made another way (lesson_support.py), on
the fourteen rows of the lesson and on seeded ones. 200 seeded tasks are
measured beside this file, in test_measurements.py."""
import itertools
import json
import math
import random
import unittest
from unittest import mock

from lesson_support import FIXTURES, PACKAGE, chained_another_way, expected, loss_another_way, run_alone, run_source_alone, sweep_another_way, trained_another_way
from fresh_trials import practice_answer, solution, starter
from fresh_trials.solution import PRETRAINED, RATES, STEPS, TRAIN, VALID, loss, predict, sweep, sweep_as_shipped, train


def rounded(values, places=6):
    return [round(value, places) for value in values]


def pairs(results, places=6):
    return [(round(value, places), rate) for value, rate in results]


def shipped_on_a_copy(rates, steps=STEPS):
    """What shipped, handed a copy of the pretrained weights, so that the lesson's own list stays as it is."""
    return sweep_as_shipped(list(PRETRAINED), rates, TRAIN, VALID, steps)


def seeded_rows(rng, count):
    return [(round(4 * rng.random() - 2, 2), round(4 * rng.random() - 2, 2), 1 if rng.random() < 0.5 else 0) for _ in range(count)]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_five_rates_three_weights_and_fourteen_rows(self):
        self.assertEqual([STEPS, RATES, PRETRAINED, len(TRAIN), len(VALID), sum(row[2] for row in TRAIN), sum(row[2] for row in VALID), sorted(set(len(row) for row in TRAIN + VALID)), RATES == sorted(RATES, reverse=True), len(set(TRAIN + VALID))],
                         [20, [3.0, 1.0, 0.3, 0.1, 0.03], [0.1, -0.2, 0.3], 8, 6, 5, 2, [3], True, 14], "the rates are tried from the largest down, so the smallest one is tried last")

    def test_the_python_constructs_do_what_the_page_says(self):
        first = [0.1, -0.2]
        second = first
        copy = list(first)
        second[0] = 9.0
        table = {}
        for value, rate in [(0.5, 3.0), (0.2, 0.3)]:
            table[rate] = value
        places = []
        for place, rate in enumerate([3.0, 0.3]):
            places.append((place, rate))
        self.assertEqual([second is first, first, copy, copy is first, copy == [0.1, -0.2], min([(0.5, 3.0), (0.2, 0.3), (0.2, 0.1)]), min([(0.5, 3.0), (0.2, 0.3)])[1], list(reversed([3.0, 1.0, 0.3])), table, places, max(-30.0, min(30.0, 99.0)), max(-30.0, min(30.0, -99.0)),
                          f"{3.0:<7}|{0.03:<7}|", f"{0.477357:.3f} {2.78784:.2f}", f"{[0.1, -0.2, 0.3]}", train([0.0, 0.0, 0.0], TRAIN, 0.1, 1)],
                         [True, [9.0, -0.2], [0.1, -0.2], False, True, (0.2, 0.1), 0.3, [0.3, 1.0, 3.0], {3.0: 0.5, 0.3: 0.2}, [(0, 3.0), (1, 0.3)], 30.0, -30.0, "3.0    |0.03   |", "0.477 2.79", "[0.1, -0.2, 0.3]", None],
                         "a second name is the same list, so a change under one name shows under the other; list() makes a new list with the same numbers; the smallest pair is the one with the smallest first part")

    def test_predict_is_a_chance_between_zero_and_one(self):
        self.assertEqual([rounded(predict(PRETRAINED, row) for row in TRAIN[:3]), predict([0.0, 0.0, 0.0], (5.0, 5.0, 1)), predict([0.0, 100.0, 0.0], (1.0, 0.0, 1)) == predict([30.0, 0.0, 0.0], (0.0, 0.0, 1)), 0 < predict([0.0, -100.0, 0.0], (1.0, 0.0, 1)) < 1e-12,
                          0 < 1 - predict([0.0, 100.0, 0.0], (1.0, 0.0, 1)) < 1e-12, round(predict([0.4, 0.0, 0.0], (0.0, 0.0, 0)) + predict([-0.4, 0.0, 0.0], (0.0, 0.0, 0)), 12)],
                         [[0.325195, 0.287, 0.372852], 0.5, True, True, True, 1.0], "a score is held between -30 and 30, so a chance is never exactly 0 or 1 and its logarithm exists")

    def test_loss_is_small_where_the_chance_of_the_true_label_is_high(self):
        self.assertEqual([round(loss(PRETRAINED, TRAIN), 6), round(loss(PRETRAINED, VALID), 6), round(loss([0.0, 0.0, 0.0], VALID), 6), round(math.log(2), 6), round(loss([0.0, 50.0, 0.0], [(1.0, 0.0, 0)]), 2), round(loss([0.0, 50.0, 0.0], [(1.0, 0.0, 1)]), 6)],
                         [0.667447, 0.726602, 0.693147, 0.693147, 30.0, 0.0], "weights of zero give every row a chance of a half; a sure and wrong answer costs 30")
        rng = random.Random(1231)
        for case in range(200):
            weights = [2 * rng.random() - 1, 2 * rng.random() - 1, 2 * rng.random() - 1]
            rows = seeded_rows(rng, 1 + int(rng.random() * 9))
            self.assertAlmostEqual(loss(weights, rows), loss_another_way(weights, rows), places=9, msg=f"case {case}")

    def test_train_changes_the_list_it_is_handed_and_returns_nothing(self):
        weights = list(PRETRAINED)
        same = weights
        out = train(weights, TRAIN, 0.3, 1)
        self.assertEqual([out, rounded(weights), same is weights, rounded(trained_another_way(PRETRAINED, TRAIN, 0.3, 1))], [None, [0.163826, -0.061683, 0.346902], True, [0.163826, -0.061683, 0.346902]], "one step at 0.3, in place")
        train(weights, TRAIN, 0.3, 19)
        still = list(PRETRAINED)
        train(still, TRAIN, 0.3, 0)
        rows = list(TRAIN)
        train(list(PRETRAINED), rows, 3.0, 5)
        self.assertEqual([rounded(weights), round(loss(weights, TRAIN), 6), round(loss(weights, VALID), 6), still, rows == TRAIN], [[0.607515, 0.427762, 1.15493], 0.375601, 0.331037, [0.1, -0.2, 0.3], True],
                         "one step and then nineteen are twenty steps; no steps change nothing; the rows are not changed")
        rng = random.Random(1232)
        for case in range(60):
            start = [2 * rng.random() - 1, 2 * rng.random() - 1, 2 * rng.random() - 1]
            rows = seeded_rows(rng, 2 + int(rng.random() * 9))
            rate, steps = (1.0, 0.3, 0.1, 0.03)[int(rng.random() * 4)], int(rng.random() * 12)
            mine = list(start)
            train(mine, rows, rate, steps)
            for got, wanted in zip(mine, trained_another_way(start, rows, rate, steps)):
                self.assertAlmostEqual(got, wanted, places=9, msg=f"case {case}")

    def test_as_shipped_every_trial_begins_where_the_last_one_stopped(self):
        start = list(PRETRAINED)
        results = sweep_as_shipped(start, RATES, TRAIN, VALID, STEPS)
        self.assertEqual([pairs(results), rounded(start), start == PRETRAINED], [[(0.947218, 3.0), (0.487265, 1.0), (0.480345, 0.3), (0.478046, 0.1), (0.477357, 0.03)], [2.78784, 1.790941, 4.339581], False],
                         "after the first trial every loss is near 0.48, and the list that was handed in holds the weights of the last trial")
        for (got, rate), (wanted, same_rate) in zip(results, chained_another_way(PRETRAINED, RATES, TRAIN, VALID, STEPS)):
            self.assertAlmostEqual(got, wanted, places=9, msg=f"the trial at {rate} is a trial that begins where the one before it stopped")
        fresh = sweep(PRETRAINED, RATES, TRAIN, VALID, STEPS)
        self.assertEqual([results[0] == fresh[0], [abs(mine[0] - other[0]) > 0.05 for mine, other in zip(results[1:], fresh[1:])]], [True, [True, True, True, True]], "only the first trial begins at the start")
        self.assertRaises(TypeError, sweep_as_shipped, tuple(PRETRAINED), RATES, TRAIN, VALID, STEPS)

    def test_with_the_rule_every_trial_trains_its_own_copy(self):
        start = list(PRETRAINED)
        results = sweep(start, RATES, TRAIN, VALID, STEPS)
        self.assertEqual([pairs(results), start, min(results)[1]], [[(0.947218, 3.0), (0.371312, 1.0), (0.331037, 0.3), (0.403611, 0.1), (0.554984, 0.03)], [0.1, -0.2, 0.3], 0.3], "the starting weights come out as they went in")
        for (got, rate), (wanted, same_rate) in zip(results, sweep_another_way(PRETRAINED, RATES, TRAIN, VALID, STEPS)):
            self.assertAlmostEqual(got, wanted, places=9, msg=f"the trial at {rate}")
        self.assertEqual([sweep(PRETRAINED, [rate], TRAIN, VALID, STEPS)[0] == results[place] for place, rate in enumerate(RATES)] + [sweep(tuple(PRETRAINED), RATES, TRAIN, VALID, STEPS) == results, sweep(PRETRAINED, [], TRAIN, VALID, STEPS)], [True] * 6 + [[]],
                         "the loss of a rate is the same whether it is tried alone or with others, and the start may be a tuple")

    def test_the_sweep_checks_that_its_start_came_out_as_it_went_in(self):
        start = list(PRETRAINED)

        def careless(weights, rows, rate, steps):
            """A training step that reaches past its own list and changes the start."""
            start[0] += 1.0

        with mock.patch.object(solution, "train", careless):
            with self.assertRaises(AssertionError) as raised:
                solution.sweep(start, RATES, TRAIN, VALID, STEPS)
        self.assertEqual([str(raised.exception), start[0] != PRETRAINED[0]], ["a trial changed the starting weights", True], "a trial that changes the start is stopped by the sweep, and not found weeks later")

    def test_as_shipped_the_pick_is_the_rate_that_was_tried_last(self):
        shipped, ruled = shipped_on_a_copy(RATES), sweep(PRETRAINED, RATES, TRAIN, VALID, STEPS)
        fresh = dict((rate, value) for value, rate in ruled)
        self.assertEqual([min(shipped)[1], RATES[-1], min(ruled)[1], round(fresh[0.03], 3), round(fresh[0.3], 3), fresh[0.03] == max(value for value, rate in ruled if rate != 3.0)], [0.03, 0.03, 0.3, 0.555, 0.331, True],
                         "as shipped the pick is 0.03; from a fresh copy 0.03 reaches 0.555 where 0.3 reaches 0.331, and it is the slowest of the rates that do not overshoot")
        back = list(reversed(RATES))
        self.assertEqual([min(shipped_on_a_copy(back))[1], min(sweep(PRETRAINED, back, TRAIN, VALID, STEPS))[1], pairs(shipped_on_a_copy(back))], [3.0, 0.3, [(0.554984, 0.03), (0.37862, 0.1), (0.331336, 0.3), (0.400838, 1.0), (0.301239, 3.0)]],
                         "tried in the other order, what shipped picks 3.0, the rate that overshoots from the start")

    def test_only_the_rule_gives_the_same_pick_in_every_order(self):
        shipped, ruled, last = {}, {}, 0
        for order in itertools.permutations(RATES):
            pick = min(shipped_on_a_copy(list(order)))[1]
            shipped[pick] = shipped.get(pick, 0) + 1
            last += pick == order[-1]
            best = min(sweep(PRETRAINED, list(order), TRAIN, VALID, STEPS))[1]
            ruled[best] = ruled.get(best, 0) + 1
        self.assertEqual([shipped, last, ruled], [{3.0: 80, 1.0: 8, 0.3: 8, 0.1: 16, 0.03: 8}, 54, {0.3: 120}], "over the 120 orders of the five rates, what shipped picks every one of them at least 8 times, and the rule picks 0.3 every time")

    def test_a_sweep_of_twenty_steps_answers_for_twenty_steps(self):
        self.assertEqual([min(sweep(PRETRAINED, RATES, TRAIN, VALID, steps))[1] for steps in (5, 20, 80)] + [[round(value, 3) for value, rate in sweep(PRETRAINED, RATES, TRAIN, VALID, 5)]], [3.0, 0.3, 0.1, [0.167, 0.327, 0.428, 0.573, 0.671]],
                         "from a fresh copy the best rate is 3.0 after 5 steps, 0.3 after 20, and 0.1 after 80: the rule makes the trials comparable, and not long")


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its fresh replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def fresh(start):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a number changed in the first layer of the copy stays as it was in the start; the start is now [[9.0, -0.5], [1.0]]\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        start = [[0.5, -0.5], [1.0]]
        mine = starter.fresh(start)
        self.assertEqual([starter.START, mine == start, mine is start, mine[0] is start[0], mine[1] is start[1]], [[[0.5, -0.5], [1.0]], True, False, True, True], "as shipped the outer list is new, and both inner lists are still those of the start")

    def test_starter_check_catches_a_version_that_makes_new_weights_and_not_a_copy(self):
        body = '''def fresh(start):
    mine = []
    for layer in start:
        mine.append([0.0] * len(layer))
    return mine'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a fresh copy has the numbers of the start; got [[0.0, 0.0], [0.0]]")

    def test_starter_check_catches_a_version_that_hands_back_the_start_itself(self):
        body = '''def fresh(start):
    mine = start
    return mine'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a layer added to the copy is not added to the start; the start now has 3 layers")

    def test_starter_check_catches_a_version_that_copies_the_first_layer_only(self):
        body = '''def fresh(start):
    mine = list(start)
    mine[0] = list(start[0])
    return mine'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a number changed in the last layer of the copy stays as it was in the start; the start is now [[0.5, -0.5], [9.0]]")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def fresh(start):
    import copy
    return copy.deepcopy(start)'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_a_copy_that_shares_nothing_with_the_start(self):
        start = [[0.5, -0.5], [1.0]]
        mine = practice_answer.fresh(start)
        self.assertEqual([mine, mine is start, mine[0] is start[0], mine[1] is start[1], practice_answer.fresh([]), practice_answer.fresh([[]]), practice_answer.fresh([[1.0], [2.0], [3.0, 4.0]])], [[[0.5, -0.5], [1.0]], False, False, False, [], [[]], [[1.0], [2.0], [3.0, 4.0]]])
        practice_answer.trial(mine, 0.1)
        self.assertEqual([mine, start], [[[0.4, -0.6], [0.9]], [[0.5, -0.5], [1.0]]], "a trial on the copy leaves the start alone")
        shared = starter.fresh(start)
        starter.trial(shared, 0.1)
        self.assertEqual(start, [[0.4, -0.6], [0.9]], "as shipped the same trial changes the start, though the outer list is a copy")
        deeper = [[[1.0]]]
        self.assertEqual(practice_answer.fresh(deeper)[0][0] is deeper[0][0], True, "the answer copies two levels, which is enough for layers of numbers; copy.deepcopy copies every level")
        rng = random.Random(1233)
        for case in range(60):
            layers = [[round(rng.random(), 3) for _ in range(1 + int(rng.random() * 4))] for _ in range(1 + int(rng.random() * 4))]
            kept = [list(layer) for layer in layers]
            copy = practice_answer.fresh(layers)
            practice_answer.trial(copy, 0.5)
            self.assertEqual(layers, kept, f"case {case}")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import sys", "# --- answer begins ---"), segment(source, "import sys", "def fresh(start):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertIn('    """Your change goes here. As shipped: a copy of the outer list only."""\n    return list(start)\n\n\nif __name__', source)


def derive_trace():
    """Everything the animation shows, from the real functions: the rates
    and the starting weights; for what shipped, the weights with which
    every trial begins and ends, its validation loss after every step,
    and the loss it reports; the same for the rule; both picks; the picks
    when the order is turned around; and the practice variation."""
    def played(shared):
        weights = list(PRETRAINED)
        trials = []
        for rate in RATES:
            if not shared:
                weights = list(PRETRAINED)
            begin = list(weights)
            curve = [round(loss(weights, VALID), 6)]
            for step in range(STEPS):
                train(weights, TRAIN, rate, 1)
                curve.append(round(loss(weights, VALID), 6))
            trials.append({"rate": rate, "begin": [round(value, 6) for value in begin], "end": [round(value, 6) for value in weights], "loss": round(loss(weights, VALID), 6), "curve": curve})
        return trials
    shipped, ruled = shipped_on_a_copy(RATES), sweep(PRETRAINED, RATES, TRAIN, VALID, STEPS)
    back = list(reversed(RATES))
    start = [[0.5, -0.5], [1.0]]
    shallow = starter.fresh(start)
    deep = practice_answer.fresh(start)
    return {"steps": STEPS, "rates": RATES, "start": PRETRAINED, "startLoss": round(loss(PRETRAINED, VALID), 6), "shipped": {"trials": played(True), "pick": min(shipped)[1]}, "ruled": {"trials": played(False), "pick": min(ruled)[1]},
            "turned": {"shipped": min(shipped_on_a_copy(back))[1], "ruled": min(sweep(PRETRAINED, back, TRAIN, VALID, STEPS))[1]},
            "practice": {"start": start, "shallow": [shallow is start, shallow[0] is start[0], shallow[1] is start[1]], "deep": [deep is start, deep[0] is start[0], deep[1] is start[1]]}}


class AnimationFixtures(unittest.TestCase):
    def test_trials_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "trials.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"steps": STEPS, "rates": RATES, "start": PRETRAINED, "train": [list(row) for row in TRAIN], "valid": [list(row) for row in VALID], "practice": {"start": [[0.5, -0.5], [1.0]]}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([[trial["loss"] for trial in trace["shipped"]["trials"]], [trial["loss"] for trial in trace["ruled"]["trials"]], [trial["loss"] for trial in trace["shipped"]["trials"]] == [value for value, rate in pairs(shipped_on_a_copy(RATES))],
                          [trial["curve"][-1] for trial in trace["shipped"]["trials"] + trace["ruled"]["trials"]] == [trial["loss"] for trial in trace["shipped"]["trials"] + trace["ruled"]["trials"]], [len(trial["curve"]) for trial in trace["ruled"]["trials"]], trace["shipped"]["trials"][0]["curve"][:4], trace["startLoss"],
                          trace["shipped"]["trials"][1]["begin"] == trace["shipped"]["trials"][0]["end"], [trial["begin"] for trial in trace["ruled"]["trials"]] == [PRETRAINED] * 5, trace["shipped"]["trials"][4]["end"], trace["shipped"]["pick"], trace["ruled"]["pick"], trace["turned"], trace["practice"]],
                         [[0.947218, 0.487265, 0.480345, 0.478046, 0.477357], [0.947218, 0.371312, 0.331037, 0.403611, 0.554984], True, True, [21, 21, 21, 21, 21], [0.726602, 0.123965, 1.045799, 0.09915], 0.726602, True, True, [2.78784, 1.790941, 4.339581], 0.03, 0.3, {"shipped": 3.0, "ruled": 0.3},
                          {"start": [[0.5, -0.5], [1.0]], "shallow": [False, True, True], "deep": [False, False, False]}])
        self.assertEqual([[round(value, 2) for value in trace["shipped"]["trials"][place]["begin"]] for place in (1, 4)] + [[round(value, 2) for value in trace["shipped"]["trials"][4]["end"]]], [[2.35, 0.88, 4.39], [2.78, 1.79, 4.33], [2.79, 1.79, 4.34]], "the trace on the page")


if __name__ == "__main__":
    unittest.main()
