"""The functions of the worked example on seeded searches over made-up
learning curves, and the files that the lesson page and its animation read.

lesson_support.py says how the curves are made. Each search has eight trials
and a full run of 8 epochs; 1,000 searches use the eight learning rates of the
lesson, each on a bowl of its own, and 1,000 more use rates drawn at random.
A way of searching is measured by how far the trial it picks ends above the
lowest loss of the eight, and by the epochs it pays for."""
import collections
import json
import math
import random
import unittest

import trace_support
from lesson_support import FIXTURES, RUN, bowl, counted, descended, lesson_table, lowest, measured, searches, table, true_loss
from rung_halving import practice_answer, starter
from rung_halving.solution import EPOCHS, LOSSES, first_epoch, halving, ranked, stops


def gap(exact, pick):
    """How far a trial ends above the lowest loss of its table, without the noise of the evaluation."""
    return exact[pick][-1] - exact[lowest(exact)][-1]


class TheWorld(unittest.TestCase):
    def test_the_table_of_the_lesson_is_the_bowl_of_the_world_read_with_seeded_noise(self):
        exact = table(RUN["grid"], bowl())
        self.assertEqual([lesson_table(), {trial: [round(row[0], 4), round(row[-1], 4)] for trial, row in exact.items()}, max(abs(read - true) for trial in LOSSES for read, true in zip(LOSSES[trial], exact[trial])) < 0.03,
                          lowest(exact, epoch=1), ranked(exact, list(exact), 8)[:3]],
                         [LOSSES, {1: [0.9167, 0.6467], 2: [0.8284, 0.5604], 3: [0.7104, 0.4557], 4: [0.6247, 0.3908], 5: [0.5463, 0.3481], 6: [0.4656, 0.3404], 7: [0.4395, 0.3751], 8: [0.4716, 0.45]}, True, 7, [6, 5, 7]],
                         "the table that the lesson files hold is the first bowl with the eight rates, read with the noise of one seed and rounded to three places; without the noise trial 7 leads after 1 epoch too, and trials 6, 5 and 7 end lowest")

    def test_the_curves_of_the_world_are_those_of_gradient_descent_on_the_bowl(self):
        problem = bowl()
        for rate in RUN["grid"]:
            for epoch in (1, 2, 4, 8):
                self.assertAlmostEqual(true_loss(rate, problem, epoch), descended(rate, problem, epoch), places=10)
        drawn = bowl(random.Random(5))
        self.assertAlmostEqual(true_loss(0.0003, drawn, 3), descended(0.0003, drawn, 3), places=10)
        self.assertEqual([round(true_loss(rate, problem, 0), 4) for rate in (1e-05, 2e-03)], [1.1008, 1.25], "before the first step every direction has its whole part: 5 times 0.16 over a floor of 0.30, and the part that grows with the rate")

    def test_the_searches_are_the_same_every_time_and_another_seed_gives_others(self):
        searches.cache_clear()
        first = searches()
        searches.cache_clear()
        self.assertEqual(first, searches())
        self.assertNotEqual(first[0], searches(17103, count=1)[0])
        self.assertEqual([len(first), {len(read) for exact, read, order in first}, {len(row) for exact, read, order in first for row in read.values()}, sorted(first[0][2]), len(searches(rates="random"))], [1000, {8}, {8}, [1, 2, 3, 4, 5, 6, 7, 8], 1000])

    def test_in_the_world_the_trial_that_leads_after_one_epoch_has_a_higher_rate_than_the_one_that_ends_lowest(self):
        found = searches()
        leaders = collections.Counter(lowest(exact, epoch=1) for exact, read, order in found)
        ends = collections.Counter(lowest(exact) for exact, read, order in found)
        self.assertEqual([sorted(leaders.items()), sorted(ends.items()), sum(lowest(exact, epoch=1) == lowest(exact) for exact, read, order in found), sum(lowest(exact, epoch=1) > lowest(exact) for exact, read, order in found),
                          round(sum(exact[lowest(exact)][-1] for exact, read, order in found) / len(found), 4)],
                         [[(4, 3), (5, 19), (6, 238), (7, 646), (8, 94)], [(2, 3), (3, 25), (4, 105), (5, 448), (6, 419)], 19, 981, 0.3298],
                         "without the noise the leader after 1 epoch is trial 7 in 646 of 1,000 searches and the lowest loss at the end is that of trial 5 or 6 in 867; the leader ends lowest in 19 searches, and in the other 981 it has a higher rate "
                         "than the trial that does")


class Measured(unittest.TestCase):
    def test_as_shipped_the_leader_after_one_epoch_is_seldom_the_trial_that_ends_lowest(self):
        found = searches()
        picks = [lowest(read, epoch=1) for exact, read, order in found]
        self.assertEqual([measured()["first epoch"], sum(pick == lowest(exact) for pick, (exact, read, order) in zip(picks, found)), round(sum(gap(exact, pick) for pick, (exact, read, order) in zip(picks, found)), 4),
                          all(first_epoch(read)[0] == pick for pick, (exact, read, order) in zip(picks, found))],
                         [[31, 34, 42.3986, 15000], 31, 42.3986, True],
                         "the leader after 1 epoch is the trial with the lowest loss at the end in 31 of 1,000 searches, and it ends 0.042 above that loss on average, for 15 epochs")

    def test_with_the_rule_the_pick_ends_four_times_closer_to_the_lowest_loss_for_five_epochs_more(self):
        found = searches()
        picks = [counted(read, 1, EPOCHS) for exact, read, order in found]
        reached = collections.Counter(stops(halving(read)[2])[lowest(exact)] for exact, read, order in found)
        self.assertEqual([measured()["halving"], sum(winner == lowest(exact) for (winner, spent, far), (exact, read, order) in zip(picks, found)), round(sum(gap(exact, winner) for (winner, spent, far), (exact, read, order) in zip(picks, found)), 4),
                          {spent for winner, spent, far in picks}, sorted(reached.items()), measured(17103)["halving"], measured(17103)["first epoch"]],
                         [[342, 376, 9.4045, 20000], 342, 9.4045, {20}, [(1, 100), (2, 501), (4, 57), (8, 342)], [319, 336, 9.4511, 20000], [16, 27, 43.7415, 15000]],
                         "the rule picks the trial with the lowest loss at the end in 342 of 1,000 searches and ends 0.009 above it on average, for 20 epochs; it stops that trial after 1 epoch in 100 searches, after 2 in 501 and after 4 in 57; "
                         "another seed gives 319 and 0.009")
        self.assertGreater(measured()["first epoch"][2] / measured()["halving"][2], 4.5)

    def test_a_first_rung_after_two_epochs_does_as_well_as_every_trial_to_the_end_for_half_the_epochs(self):
        found = searches()
        self.assertEqual([measured()["halving from 2"], measured()["to the end"], sum(counted(read, 2, EPOCHS)[0] == lowest(exact) for exact, read, order in found), sum(lowest(read) == lowest(exact) for exact, read, order in found),
                          round(sum(gap(exact, lowest(read)) for exact, read, order in found), 4)],
                         [[749, 789, 1.5374, 32000], [769, 1000, 1.3942, 64000], 749, 769, 1.3942],
                         "with the first rung after 2 epochs the pick is the trial with the lowest loss in 749 of 1,000 searches and ends 0.0015 above it on average, for 32 epochs; every trial to the end, for 64 epochs, gives 769 and 0.0014: the "
                         "noise of the evaluation costs that much by itself")

    def test_three_trials_in_full_do_as_well_as_the_rule_for_four_epochs_more(self):
        found = searches()
        self.assertEqual([measured()["three in full"], RUN["coarse"], round(sum(gap(exact, lowest(read, RUN["coarse"])) for exact, read, order in found), 4), [RUN["grid"][trial - 1] for trial in RUN["coarse"]]],
                         [[451, 439, 7.9511, 24000], (2, 5, 8), 7.9511, [2e-05, 2e-04, 2e-03]],
                         "three of the eight rates, a power of ten apart, each to the end: 24 epochs, the trial with the lowest loss of the eight in 451 of 1,000 searches, and 0.008 above it on average, where the rule ends 0.009 above for 20")

    def test_the_median_rule_ends_closer_than_the_rule_for_nearly_twice_the_epochs(self):
        self.assertEqual(measured()["median rule"], [596, 721, 5.0677, 37276], "trials one after another, each stopped when it is behind the median of those that ran to the end: 37 epochs a search on average, and 0.005 above the lowest loss")

    def test_with_rates_drawn_at_random_the_rule_ends_closer_than_three_trials_in_full(self):
        self.assertEqual(measured(rates="random"), {"first epoch": [96, 103, 35.5528, 15000], "halving": [274, 313, 12.346, 20000], "halving from 2": [537, 659, 3.9754, 32000], "to the end": [665, 1000, 1.6158, 64000],
                                                    "three in full": [333, 377, 19.5646, 24000], "median rule": [515, 685, 6.0188, 36405]},
                         "with eight rates drawn at random the leader after 1 epoch ends 0.036 above the lowest loss, the rule 0.012, three of the trials in full 0.020, the rule with its first rung after 2 epochs 0.004, and every trial to the "
                         "end 0.0016")

    def test_a_second_way_to_work_out_the_search_agrees_on_every_seeded_search(self):
        for rates in ("grid", "random"):
            for exact, read, order in searches(rates=rates):
                for first in (1, 2):
                    winner, spent, rungs = halving(read, first)
                    self.assertEqual((winner, spent, stops(rungs)), counted(read, first, EPOCHS))

    def test_practice_with_the_answer_a_trial_without_a_number_never_wins_a_seeded_search(self):
        wins, same = 0, 0
        for exact, read, order in searches():
            changed = {trial: list(row) for trial, row in read.items()}
            changed[8] = [min(row[0] for row in read.values()) - 0.01] + [float("nan")] * (EPOCHS - 1)
            winner, spent, rungs = practice_answer.halving(changed)
            wins += winner == 8 or math.isnan(changed[winner][-1])
            same += winner == halving(read)[0]
            self.assertEqual([rungs[0][1][0], rungs[1][1][-1], spent], [8, 8, 20])
        self.assertEqual([wins, same], [0, 961], "with trial 8 made to lead after 1 epoch and to report no number after it, the answer ranks it last at the second rung of every search; the winner is that of the unchanged table in 961 of 1,000 "
                                                 "searches, since the trial took a place at the first rung")


class PageAndPicture(unittest.TestCase):
    def test_the_numbers_of_the_page_are_those_of_the_worked_example(self):
        shipped, rule, later = first_epoch(LOSSES), halving(LOSSES), halving(LOSSES, first=2)
        costs = [len(field) * (epoch - before) for (epoch, field), before in zip(rule[2], [0] + [epoch for epoch, field in rule[2]])]
        self.assertEqual([shipped[:2], rule[:2], later[:2], len(LOSSES) * EPOCHS, [LOSSES[trial][-1] for trial in (7, 6, 5)], round(LOSSES[7][-1] - LOSSES[6][-1], 3), round(LOSSES[6][0] - LOSSES[7][0], 3), [len(field) for epoch, field in rule[2]],
                          costs, [len(field) for epoch, field in later[2]], 3 * 20 < 64, practice_answer.halving(practice_answer.LOSSES)[:2], starter.halving(starter.LOSSES)[0], ranked(LOSSES, list(LOSSES), EPOCHS).index(7) + 1, [f"{rate:.5f}".rstrip("0") for rate in RUN["grid"]],
                          sorted(LOSSES, key=lambda trial: -LOSSES[trial][0])[:4], sorted(LOSSES, key=lambda trial: LOSSES[trial][-1])[:3], [[LOSSES[trial][0], LOSSES[trial][-1]] for trial in (1, 4, 5, 6, 7, 8)]],
                         [(7, 15), (6, 20), (6, 32), 64, [0.379, 0.345, 0.351], 0.034, 0.008, [8, 4, 2, 1], [8, 4, 4, 4], [8, 4, 2], True, (6, 20), 8, 3, ["0.00001", "0.00002", "0.00005", "0.0001", "0.0002", "0.0005", "0.001", "0.002"], [1, 2, 3, 4], [6, 5, 7],
                          [[0.911, 0.654], [0.61, 0.393], [0.542, 0.351], [0.456, 0.345], [0.448, 0.379], [0.472, 0.446]]],
                         "15, 20, 32 and 64 epochs, and 20 is less than a third of 64; the losses at the end of trials 7, 6 and 5; the 0.034 between the two winners and the 0.008 by which trial 7 leads after 1 epoch; the fields of 8, 4, 2 and 1 and what each rung costs; the "
                         "winners of the practice variation; the eight learning rates, and the losses after 1 epoch and at the end that the table of the page names")

    def test_losses_fixture_is_the_lesson_input(self):
        held = json.loads((FIXTURES / "losses.json").read_text(encoding="utf-8"))
        self.assertEqual(held, {"epochs": EPOCHS, "losses": [[trial, row] for trial, row in LOSSES.items()], "practice": [[trial, [None if math.isnan(loss) else loss for loss in row]] for trial, row in starter.LOSSES.items()]})
        self.assertEqual([held["practice"][7], [trial for trial, row in held["losses"]]], [[8, [0.431, None, None, None, None, None, None, None]], [1, 2, 3, 4, 5, 6, 7, 8]], "a loss that is not a number is written null in the fixture")

    def test_expected_trace_is_what_the_solution_does(self):
        held = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        self.assertEqual(held, json.loads(json.dumps(trace_support.derive_trace())))
        self.assertEqual([held["epochs"], [[row["trial"], row["shipped"], row["rule"]] for row in held["trials"]], held["shipped"], held["rule"], held["full"],
                          {name: held["practice"][name] for name in ("winner", "spent", "rungs", "lost", "leader", "ends")}],
                         [8, [[1, 1, 1], [2, 1, 1], [3, 1, 1], [4, 1, 1], [5, 1, 2], [6, 1, 8], [7, 8, 4], [8, 1, 2]], {"winner": 7, "spent": 15, "rungs": [[1, [7, 6, 8, 5, 4, 3, 2, 1]], [8, [7]]], "ends": 0.379},
                          {"winner": 6, "spent": 20, "rungs": [[1, [7, 6, 8, 5, 4, 3, 2, 1]], [2, [7, 6, 8, 5]], [4, [6, 7]], [8, [6]]], "ends": 0.345}, {"winner": 6, "spent": 64, "ends": 0.345, "order": [6, 5, 7, 4, 8, 3, 2, 1]},
                          {"winner": 6, "spent": 20, "rungs": [[1, [8, 7, 6, 5, 4, 3, 2, 1]], [2, [7, 6, 5, 8]], [4, [6, 7]], [8, [6]]], "lost": [8], "leader": 8, "ends": 0.345}])

    def test_searches_fixture_is_what_the_lesson_files_give_for_other_tables(self):
        held = json.loads((FIXTURES / "searches.json").read_text(encoding="utf-8"))
        self.assertEqual(held, json.loads(json.dumps(trace_support.derive_checking())))
        self.assertEqual([len(held["searched"]), len(held["practice"]), len(held["refused"]), sum("error" in entry["rule"] for entry in held["searched"]), sorted({entry["rule"]["error"] for entry in held["refused"]}),
                          sorted({len(entry["losses"]) for entry in held["searched"]}), sum(value is None for entry in held["practice"] for value, ranked_by in entry["values"])],
                         [37, 5, 9, 0, ["IndexError", "ValueError"], [1, 2, 3, 5, 6, 7, 8], 24])


if __name__ == "__main__":
    unittest.main()
