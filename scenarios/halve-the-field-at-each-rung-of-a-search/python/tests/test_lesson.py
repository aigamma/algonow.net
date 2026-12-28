"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the table of the lesson, by hand, and on tables made for one
purpose each; the search of the rule is held against a second way to work it
out, which counts for every trial how many are ahead of it. The same
functions on seeded searches over made-up learning curves are measured in
test_measurements.py."""
import math
import random
import unittest

from lesson_support import PACKAGE, counted, expected, run_alone, run_source_alone
from trace_support import TABLES
from rung_halving import practice_answer, starter
from rung_halving.solution import EPOCHS, LOSSES, first_epoch, halving, ranked, stops, told

STUB = (PACKAGE / "starter.py").read_text(encoding="utf-8")
SHIPPED = STUB[STUB.index("def sort_value(loss):"):STUB.index("def ranked(losses, field, epoch):")]
FIRST = "NOT OK: losses of 0.4, nan and 0.5 are ranked as trials {}; a loss that is not a number comes behind every number, so the order is [1, 3, 2]\n"
SECOND = "NOT OK: losses of 0.5, 0.3, 0.4 and 0.3 are ranked as trials {}; the numbers keep their order, the lowest first, so the order is [2, 4, 3, 1]\n"
THIRD = "NOT OK: losses of nan, 1e+30 and 0.4 are ranked as trials {}; a very large loss is still a number, and nan comes behind it: [3, 2, 1]\n"
ALL = [1, 2, 3, 4, 5, 6, 7, 8]
SLOW = {1: [0.9, 0.48, 0.3, 0.1], 2: [0.5, 0.45, 0.42, 0.4], 3: [0.6, 0.5, 0.45, 0.42], 4: [0.8, 0.75, 0.7, 0.65]}


def edited(body):
    """The starter with another body of sort_value."""
    assert STUB.count(SHIPPED) == 1
    return STUB.replace(SHIPPED, f"def sort_value(loss):\n{body}\n\n\n")


def seeded_table(rng):
    """A table of some trials and epochs, with losses of two places so that some are the same."""
    last = rng.randint(1, 12)
    numbers = rng.sample(range(1, 40), rng.randint(1, 9))
    return {trial: [rng.randint(10, 60) / 100 for _ in range(last)] for trial in numbers}, rng.randint(1, last), last


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_eight_trials_with_a_loss_after_each_of_eight_epochs(self):
        every = [loss for row in LOSSES.values() for loss in row]
        self.assertEqual([list(LOSSES), {len(row) for row in LOSSES.values()}, EPOCHS, all(round(loss, 3) == loss for loss in every), min(every), max(every), ranked(LOSSES, ALL, 1), ranked(LOSSES, ALL, 8),
                          LOSSES[6].index(min(LOSSES[6])) + 1, [LOSSES[5][5], LOSSES[7][5]]],
                         [ALL, {8}, 8, True, 0.329, 0.911, [7, 6, 8, 5, 4, 3, 2, 1], [6, 5, 7, 4, 8, 3, 2, 1], 6, [0.361, 0.361]],
                         "trial 7 leads after 1 epoch and is third at the end; trial 6 has the lowest loss at the end, which is not its own lowest, and trial 5 the second lowest; trials 5 and 7 report the same loss after 6 epochs")

    def test_the_python_constructs_do_what_the_page_says(self):
        first = [1, 2, 3]
        kept = [(1, first)]
        first = first[:1]
        nan = float("nan")
        self.assertEqual([sorted([(0.5, 2), (0.3, 9), (0.5, 1)]), list({3: "x", 1: "y"}), 7 // 2, 1 // 2, max(1, 1 // 2), [1, 2, 3][:1], [][:1], min(2 * 4, 6), 1 <= 0 <= 8, 1 <= 8 <= 8, 1 <= 9 <= 8, [5, 6, 7][0 - 1], kept, first,
                          sum({1: 2, 3: 4}.values()), f"{0.35:>7.3f}", f"{7:>5}", f"{'as shipped':<17}|", [1, 2, 3][:-1], [1, 2, 3][-1]],
                         [[(0.3, 9), (0.5, 1), (0.5, 2)], [3, 1], 3, 0, 1, [1], [], 6, False, True, False, 7, [(1, [1, 2, 3])], [1], 6, "  0.350", "    7", "as shipped       |", [1, 2], 3],
                         "pairs are sorted by their first part and then by their second; a dictionary gives its names in the order they were written; whole-number division rounds down; a slice of a list is a new list, and the list that was "
                         "put away before is as it was; an index of minus 1 is the last entry")
        self.assertEqual([math.isnan(nan), nan == nan, nan < 0.5, nan > 0.5, 0.5 < nan, math.inf > 1e308, math.inf == math.inf, sorted([(0.4, 1), (nan, 2), (0.5, 3)])[1][1], sorted([(nan, 8), (0.385, 7), (0.404, 6)])[0][1], f"{nan:.3f}"],
                         [True, False, False, False, False, True, True, 2, 8, "nan"],
                         "a loss that is not a number is not equal to itself, and neither below nor above any number; these two lists, in which no entry is below the one before it, come out of sort as they went in")

    def test_ranked_orders_a_field_by_the_loss_after_an_epoch_and_ties_by_the_number_of_the_trial(self):
        self.assertEqual([ranked(LOSSES, ALL, 1), ranked(LOSSES, ALL, 2), ranked(LOSSES, ALL, 4), ranked(LOSSES, ALL, 6), ranked(LOSSES, [8, 7, 6, 5, 4, 3, 2, 1], 6), ranked(LOSSES, [7, 5], 6), ranked(LOSSES, [5, 8], 1),
                          ranked(LOSSES, [3], 5), ranked(LOSSES, [], 1), ranked({4: [0.2, 0.9], 2: [0.2, 0.1], 9: [0.1, 0.5]}, [4, 2, 9], 1), ranked({4: [0.2, 0.9], 2: [0.2, 0.1], 9: [0.1, 0.5]}, [4, 2, 9], 2)],
                         [[7, 6, 8, 5, 4, 3, 2, 1], [7, 6, 8, 5, 4, 3, 2, 1], [6, 7, 5, 8, 4, 3, 2, 1], [6, 5, 7, 4, 8, 3, 2, 1], [6, 5, 7, 4, 8, 3, 2, 1], [5, 7], [8, 5], [3], [], [9, 2, 4], [2, 9, 4]],
                         "the lowest loss comes first; after 6 epochs trials 5 and 7 have the same loss, and the lower number comes first, in whatever order the field was given; only the trials of the field are ranked")
        rng = random.Random(171)
        for _ in range(200):
            losses, first, last = seeded_table(rng)
            field, epoch = rng.sample(sorted(losses), rng.randint(0, len(losses))), rng.randint(1, last)
            got = ranked(losses, field, epoch)
            self.assertEqual(sorted(got), sorted(field))
            self.assertEqual(got, sorted(field, key=lambda trial: (losses[trial][epoch - 1], trial)))

    def test_ranked_refuses_a_trial_that_is_not_in_the_table_and_an_epoch_that_no_row_has(self):
        with self.assertRaises(KeyError):
            ranked(LOSSES, [1, 9], 1)
        with self.assertRaises(IndexError):
            ranked(LOSSES, ALL, 9)
        with self.assertRaises(IndexError):
            ranked({1: [0.5, 0.4], 2: [0.6]}, [1, 2], 2)
        self.assertEqual([ranked(LOSSES, ALL, 0), ranked(LOSSES, ALL, 8)], [[6, 5, 7, 4, 8, 3, 2, 1]] * 2, "an epoch of 0 reads the entry before the first, which in Python is the last: this is why the search refuses a first rung of 0")

    def test_first_epoch_ranks_once_and_lets_the_leader_run_to_the_end(self):
        self.assertEqual([first_epoch(LOSSES), first_epoch(LOSSES, 3), first_epoch(LOSSES, 1), first_epoch({1: [0.5, 0.4, 0.3, 0.2]}, 4), first_epoch({1: [0.9, 0.5], 2: [0.8, 0.7]}, 2),
                          first_epoch({1: [0.5, 0.5, 0.5], 2: [0.5, 0.4, 0.6], 3: [0.5, 0.6, 0.4]}, 3), first_epoch({1: [0.5]}, 16)],
                         [(7, 15, [(1, [7, 6, 8, 5, 4, 3, 2, 1]), (8, [7])]), (7, 10, [(1, [7, 6, 8, 5, 4, 3, 2, 1]), (3, [7])]), (7, 8, [(1, [7, 6, 8, 5, 4, 3, 2, 1]), (1, [7])]), (1, 4, [(1, [1]), (4, [1])]), (2, 3, [(1, [2, 1]), (2, [2])]),
                          (1, 5, [(1, [1, 2, 3]), (3, [1])]), (1, 16, [(1, [1]), (16, [1])])],
                         "every trial runs 1 epoch and the leader the rest: 8 + 7 = 15 epochs; it reads no loss after the first epoch, so a row may be shorter than the run")
        with self.assertRaises(IndexError):
            first_epoch({})

    def test_halving_keeps_the_better_half_at_each_rung_and_doubles_the_epochs(self):
        self.assertEqual([halving(LOSSES), halving({1: [0.5, 0.4, 0.3, 0.2]}, 1, 4), halving({1: [0.9, 0.5], 2: [0.8, 0.7]}, 1, 2), halving({1: [0.5, 0.5, 0.5], 2: [0.5, 0.4, 0.6], 3: [0.5, 0.6, 0.4]}, 1, 3), halving(TABLES[3], 1, 6)],
                         [(6, 20, [(1, [7, 6, 8, 5, 4, 3, 2, 1]), (2, [7, 6, 8, 5]), (4, [6, 7]), (8, [6])]), (1, 4, [(1, [1]), (2, [1]), (4, [1])]), (2, 3, [(1, [2, 1]), (2, [2])]), (1, 5, [(1, [1, 2, 3]), (2, [1]), (3, [1])]),
                          (4, 11, [(1, [4, 9, 7, 5, 2]), (2, [4, 9]), (4, [4]), (6, [4])])],
                         "8 trials for 1 epoch, 4 for 1 more, 2 for 2 more and 1 for 4 more: 8 + 4 + 4 + 4 = 20 epochs; of 5 trials 2 go on and of 3 trials 1; the last rung is the last epoch also when the doubling would pass it; and a field of 1 "
                         "runs on alone")
        self.assertEqual([halving(LOSSES, last=4), halving(LOSSES, 1, 1), halving(LOSSES, last=5)[1:]],
                         [(6, 16, [(1, [7, 6, 8, 5, 4, 3, 2, 1]), (2, [7, 6, 8, 5]), (4, [6, 7])]), (7, 8, [(1, [7, 6, 8, 5, 4, 3, 2, 1])]), (17, [(1, [7, 6, 8, 5, 4, 3, 2, 1]), (2, [7, 6, 8, 5]), (4, [6, 7]), (5, [6])])],
                         "with 4 epochs for a full run 2 trials reach the end and the lower loss wins; with 1 epoch the search is the ranking after it")

    def test_halving_pays_only_for_the_epochs_that_a_trial_runs(self):
        rng = random.Random(1710)
        for _ in range(300):
            losses, first, last = seeded_table(rng)
            winner, spent, rungs = halving(losses, first, last)
            self.assertEqual((winner, spent, stops(rungs)), counted(losses, first, last), (losses, first, last))
            epochs = [epoch for epoch, field in rungs]
            self.assertEqual([epochs[0], epochs[-1], all(later == min(2 * sooner, last) for sooner, later in zip(epochs, epochs[1:])), len(rungs[0][1]), winner == rungs[-1][1][0]], [first, last, True, len(losses), True])
            for (sooner, wide), (later, narrow) in zip(rungs, rungs[1:]):
                self.assertEqual(sorted(narrow), sorted(wide[:max(1, len(wide) // 2)]))
        for trials, last, cost in ((8, 8, 20), (16, 16, 48), (4, 4, 8), (2, 2, 3), (32, 32, 112), (8, 16, 28), (16, 8, 40)):
            table = {trial: [0.5] * last for trial in range(1, trials + 1)}
            self.assertEqual(halving(table, 1, last)[1], cost, "with as many trials as epochs, each a power of two, every rung after the first costs half of the first")

    def test_halving_refuses_a_first_rung_that_is_not_between_1_and_the_last_epoch(self):
        for first, last in ((0, 8), (9, 8), (-1, 8), (1, 0), (3, 2)):
            with self.assertRaises(ValueError) as caught:
                halving(LOSSES, first, last)
            self.assertEqual(str(caught.exception), "the first rung lies between epoch 1 and the last epoch")
        with self.assertRaises(ValueError):
            halving({}, 0, 8)
        with self.assertRaises(IndexError):
            halving({})
        with self.assertRaises(IndexError):
            halving(LOSSES, 1, 16)
        self.assertEqual([halving(LOSSES, 8)[:2], halving(LOSSES, 1, 1)[:2]], [(6, 64), (7, 8)], "a first rung at the last epoch is every trial to the end")

    def test_halving_with_a_later_first_rung_and_with_fields_that_are_not_a_power_of_two(self):
        self.assertEqual([halving(LOSSES, first=2), halving(LOSSES, first=4), halving(LOSSES, first=3), halving(LOSSES, first=8)[:2]],
                         [(6, 32, [(2, [7, 6, 8, 5, 4, 3, 2, 1]), (4, [6, 7, 5, 8]), (8, [6, 7])]), (6, 48, [(4, [6, 7, 5, 8, 4, 3, 2, 1]), (8, [6, 5, 7, 8])]), (6, 40, [(3, [6, 7, 5, 8, 4, 3, 2, 1]), (6, [6, 5, 7, 8]), (8, [6, 5])]), (6, 64)],
                         "with the first rung after 2 epochs: 8 trials for 2 epochs, 4 for 2 more and 2 for 4 more, 32 epochs; after 3 epochs the rungs are 3, 6 and 8, and at the second trials 5 and 7 have the same loss, so the lower number "
                         "goes on")
        for trials, sizes in ((1, [1, 1, 1, 1]), (2, [2, 1, 1, 1]), (3, [3, 1, 1, 1]), (5, [5, 2, 1, 1]), (6, [6, 3, 1, 1]), (7, [7, 3, 1, 1]), (9, [9, 4, 2, 1])):
            table = {trial: [trial / 10] * 8 for trial in range(1, trials + 1)}
            self.assertEqual([len(field) for epoch, field in halving(table)[2]], sizes, "the better half is rounded down, and 1 trial at least goes on")

    def test_stops_and_told_say_how_far_each_trial_ran(self):
        was, now = stops(first_epoch(LOSSES)[2]), stops(halving(LOSSES)[2])
        self.assertEqual([was, now, [told(was, trial, 7) for trial in ALL], [told(now, trial, 6) for trial in ALL], stops([]), stops([(2, [5, 3]), (4, [3])]), told({1: 8, 2: 8}, 1, 2), told({1: 8, 2: 8}, 2, 2)],
                         [{7: 8, 6: 1, 8: 1, 5: 1, 4: 1, 3: 1, 2: 1, 1: 1}, {7: 4, 6: 8, 8: 2, 5: 2, 4: 1, 3: 1, 2: 1, 1: 1}, ["stopped after 1"] * 6 + ["the winner", "stopped after 1"],
                          ["stopped after 1"] * 4 + ["stopped after 2", "the winner", "stopped after 4", "stopped after 2"], {}, {5: 2, 3: 4}, "stopped after 8", "the winner"],
                         "a trial stops after the last rung at which it was ranked; a trial that ran to the end beside the winner is told as stopped after the last epoch")
        with self.assertRaises(KeyError):
            told(now, 9, 6)

    def test_as_shipped_the_leader_after_one_epoch_wins_and_ends_third(self):
        winner, spent, rungs = first_epoch(LOSSES)
        at_end = ranked(LOSSES, ALL, EPOCHS)
        self.assertEqual([winner, spent, at_end.index(winner) + 1, LOSSES[winner][-1], LOSSES[at_end[0]][-1], round(LOSSES[winner][-1] - LOSSES[at_end[0]][-1], 3), [LOSSES[7][0], LOSSES[6][0]], sum(stops(rungs).values())],
                         [7, 15, 3, 0.379, 0.345, 0.034, [0.448, 0.456], 15],
                         "trial 7 leads after 1 epoch by 0.008 and runs on alone; it ends at 0.379, third of the eight and 0.034 above the lowest loss")

    def test_with_the_rule_the_trial_with_the_lowest_loss_at_the_end_wins_for_20_epochs(self):
        winner, spent, rungs = halving(LOSSES)
        at_end, now = ranked(LOSSES, ALL, EPOCHS), stops(rungs)
        self.assertEqual([winner, spent, at_end[0], at_end[1], now[at_end[1]], LOSSES[5][1], [LOSSES[trial][1] for trial in rungs[1][1]], [LOSSES[trial][3] for trial in rungs[2][1]], sum(now.values()), len(LOSSES) * EPOCHS,
                          sorted(now.values())],
                         [6, 20, 6, 5, 2, 0.471, [0.385, 0.404, 0.452, 0.471], [0.35, 0.375], 20, 64, [1, 1, 1, 1, 2, 2, 4, 8]],
                         "the winner of the rungs is the trial with the lowest loss at the end, for 20 of the 64 epochs; trial 5, which would have ended second, was last of four after 2 epochs and stopped there")

    def test_the_rule_can_stop_the_trial_that_would_have_won(self):
        self.assertEqual([ranked(SLOW, [1, 2, 3, 4], 4)[0], halving(SLOW, 1, 4), halving(SLOW, 2, 4), halving(SLOW, 4, 4)[:2], first_epoch(SLOW, 4)[:2]],
                         [1, (2, 8, [(1, [2, 3, 4, 1]), (2, [2, 3]), (4, [2])]), (1, 12, [(2, [2, 1, 3, 4]), (4, [1, 2])]), (1, 16), (2, 7)],
                         "a trial that is last after 1 epoch and has the lowest loss at the end is stopped at the first rung; with the first rung after 2 epochs it is second there, goes on and wins")

    def test_inputs_are_not_modified(self):
        before, field = repr(LOSSES), [8, 7, 6, 5, 4, 3, 2, 1]
        first_epoch(LOSSES)
        winner, spent, rungs = halving(LOSSES)
        ranked(LOSSES, field, 4)
        stops(rungs)
        self.assertEqual([repr(LOSSES), field, [len(found) for epoch, found in rungs], rungs[0][1] is not rungs[1][1]], [before, [8, 7, 6, 5, 4, 3, 2, 1], [8, 4, 2, 1], True],
                         "the table and a field that is handed in are as they were, and every rung keeps the field that was ranked at it")


class PracticeVariation(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), FIRST.format("[1, 2, 3]"))

    def test_starter_as_shipped_names_the_trial_without_a_number_the_winner(self):
        winner, spent, rungs = starter.halving(starter.LOSSES)
        self.assertEqual([winner, spent, rungs, math.isnan(starter.LOSSES[winner][-1]), starter.sort_value(0.25), math.isnan(starter.sort_value(float("nan"))), starter.EPOCHS, list(starter.LOSSES),
                          [starter.LOSSES[trial] == LOSSES[trial] for trial in ALL], starter.LOSSES[8][0], [math.isnan(loss) for loss in starter.LOSSES[8]], repr(starter.LOSSES) == repr(practice_answer.LOSSES)],
                         [8, 20, [(1, [8, 7, 6, 5, 4, 3, 2, 1]), (2, [8, 7, 6, 5]), (4, [8, 7]), (8, [8])], True, 0.25, True, 8, ALL, [True] * 7 + [False], 0.431, [False] + [True] * 7, True],
                         "the practice table is that of the worked example but for trial 8, which leads after 1 epoch with 0.431 and reports no number from then on; as shipped it stays at the head of the field at every rung and wins the search")
        for module in (starter, practice_answer):
            for losses in TABLES:
                last = len(next(iter(losses.values())))
                for first in range(1, last + 1):
                    self.assertEqual(module.halving(losses, first, last), halving(losses, first, last), (module.__name__, first))
                for epoch in range(1, last + 1):
                    self.assertEqual(module.ranked(losses, list(losses), epoch), ranked(losses, list(losses), epoch))
            for first in (0, 9):
                with self.assertRaises(ValueError) as caught:
                    module.halving(LOSSES, first)
                self.assertEqual(str(caught.exception), "the first rung lies between epoch 1 and the last epoch")

    def test_starter_check_catches_a_version_that_compares_the_loss_with_nan(self):
        for body in ("    if loss == NAN:\n        return math.inf\n    return loss", "    if loss is NAN:\n        return math.inf\n    return loss", "    if loss is math.nan:\n        return math.inf\n    return loss",
                     '    if loss == float("nan"):\n        return math.inf\n    return loss'):
            result = run_source_alone(edited(body))
            self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", FIRST.format("[1, 2, 3]")], body)

    def test_starter_check_catches_a_version_that_ranks_a_loss_that_is_not_a_number_first(self):
        for body in ("    if math.isnan(loss):\n        return 0.0\n    return loss", "    if math.isnan(loss):\n        return -math.inf\n    return loss"):
            result = run_source_alone(edited(body))
            self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", FIRST.format("[2, 1, 3]")], body)

    def test_starter_check_catches_a_version_that_ranks_only_by_whether_the_loss_is_a_number(self):
        result = run_source_alone(edited("    return math.isnan(loss)"))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", SECOND.format("[1, 2, 3, 4]")])

    def test_starter_check_catches_a_version_that_puts_a_large_number_in_the_place_of_nan(self):
        for body in ("    if math.isnan(loss):\n        return 1e9\n    return loss", "    if math.isnan(loss):\n        return sys.maxsize\n    return loss", "    if math.isnan(loss):\n        return 999\n    return loss"):
            result = run_source_alone(edited(body))
            self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", THIRD.format("[3, 1, 2]")], body)

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        for body in ("    return (math.isnan(loss), loss)", '    if loss != loss:\n        return float("inf")\n    return loss', "    return loss if math.isfinite(loss) else math.inf", "    return math.inf if math.isnan(loss) else loss",
                     "    if math.isnan(loss):\n        return sys.float_info.max\n    return loss"):
            result = run_source_alone(edited(body))
            self.assertEqual([result.returncode, result.stderr], [0, ""], result.stdout)
            self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))
        self.assertEqual(expected("expected-practice-output.txt").splitlines()[-2:], ["the winner is trial 6, with a loss of 0.345, for 20 epochs", "OK"])
        self.assertIn("Expected:   the winner is trial 6, with a loss of 0.345, for 20 epochs\n", STUB)

    def test_answer_ranks_a_loss_that_is_not_a_number_behind_every_number(self):
        value, nan = practice_answer.sort_value, float("nan")
        self.assertEqual([value(nan), value(math.inf), value(-math.inf), value(0.0), value(1e+30), value(0.345), value(7), practice_answer.halving(practice_answer.LOSSES)],
                         [math.inf, math.inf, -math.inf, 0.0, 1e+30, 0.345, 7, (6, 20, [(1, [8, 7, 6, 5, 4, 3, 2, 1]), (2, [7, 6, 5, 8]), (4, [6, 7]), (8, [6])])],
                         "a loss that is not a number is ranked by infinity and every other loss by itself; trial 8 is last of four after 2 epochs and stops there, and trial 6 wins as in the worked example")
        rng = random.Random(1711)
        for _ in range(300):
            trials = rng.sample(range(1, 30), rng.randint(1, 9))
            losses = {trial: [rng.choice([nan, nan, math.inf, 1e+30]) if rng.random() < 0.3 else rng.randint(10, 40) / 100] for trial in trials}
            got = practice_answer.ranked(losses, trials, 1)
            numbers = [trial for trial in got if not math.isnan(losses[trial][0])]
            self.assertEqual(numbers, sorted(numbers, key=lambda trial: (losses[trial][0], trial)), "the numbers are in order, the lowest first")
            behind = [trial for trial in trials if math.isnan(losses[trial][0])]
            finite = [trial for trial in trials if math.isfinite(losses[trial][0])]
            self.assertEqual(got[:len(finite)], sorted(finite, key=lambda trial: (losses[trial][0], trial)), "every loss that is a number of the usual kind comes before those that are not")
            self.assertEqual(sorted(got[len(finite):]), sorted(trial for trial in trials if not math.isfinite(losses[trial][0])))
            self.assertEqual(got[len(finite):], sorted(got[len(finite):]), "a loss that is not a number and an infinite one are ranked alike, by the number of the trial")
            self.assertTrue(set(behind) <= set(got[len(finite):]))

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        head, rest = answer.split("# --- answer begins ---\n")
        region, tail = rest.split("# --- answer ends ---\n")
        stub_head, stub_rest = STUB.split("def sort_value(loss):")
        stub_tail = stub_rest[stub_rest.index("def ranked(losses, field, epoch):"):]
        self.assertEqual(head.split('"""', 2)[2], stub_head.split('"""', 2)[2])
        self.assertEqual(tail.lstrip("\n"), stub_tail)
        self.assertIn("def sort_value(loss):", region)
        self.assertIn("math.isnan", region)
        self.assertNotIn("math.", SHIPPED)


if __name__ == "__main__":
    unittest.main()
