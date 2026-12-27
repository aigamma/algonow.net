"""The measurement of the rule, on seeded runs.

A seeded world (lesson_support.py): a hundred runs of a classifier with two
weights. A run starts far from the true weights, takes 240 steps on one new
row each, at a rate that stays the same, and saves a checkpoint every twenty
steps. The place at which the loss settled is found on 200 validation rows,
and every loss below is the loss on 1,200 other rows that no run and no
decision has seen. The world is made up: its true weights, its rows, its
rate. So the numbers show how the ways of choosing a checkpoint differ
here, and not what any real run will do. Every number was produced by
running the lesson's own functions."""
import functools
import math
import random
import statistics
import unittest

from lesson_support import RUN, draw, hidden_loss, hidden_run, loss_of, run, true_of
from settled_average.solution import CHECKPOINTS, WITHIN, average, settled


@functools.lru_cache(maxsize=None)
def world(weights=2, rate=RUN["rate"], far=RUN["far"], decay=False):
    """The true weights, the held-out rows, and every run with the loss of
    its checkpoints on the held-out rows and on the validation rows."""
    true = true_of(weights)
    held = draw(random.Random(RUN["seed"] + 999), RUN["held"], true)
    validation = draw(random.Random(RUN["seed"] + 998), RUN["validation"], true)
    runs = []
    for number in range(RUN["runs"]):
        saved = run(RUN["seed"] + number, true, rate, RUN["steps"], RUN["every"], far, decay=decay)
        runs.append((saved, [loss_of(point, held) for point in saved], [loss_of(point, validation) for point in saved]))
    return true, held, runs


def measured(within=WITHIN, **which):
    """For every run of a world: the held-out loss of the last checkpoint,
    of the average of all, of the average since the loss settled, of the
    checkpoint that is best on the validation rows, and of the checkpoint
    that is best on the held-out rows themselves; and how many checkpoints
    the average since the loss settled holds."""
    true, held, runs = world(**which)
    out = {"last": [], "all": [], "rule": [], "picked": [], "hindsight": [], "kept": []}
    for saved, on_held, on_validation in runs:
        first = settled(on_validation, within)
        out["last"].append(on_held[-1])
        out["all"].append(loss_of(average(saved), held))
        out["rule"].append(loss_of(average(saved[first:]), held))
        out["picked"].append(on_held[on_validation.index(min(on_validation))])
        out["hindsight"].append(min(on_held))
        out["kept"].append(len(saved) - first)
    return out


def mean(values):
    return round(statistics.mean(values), 4)


def ahead(one, other):
    """In how many runs the first loss is lower than the second."""
    return sum(1 for mine, theirs in zip(one, other) if mine < theirs)


class Measurements(unittest.TestCase):
    def test_the_world_is_100_seeded_runs_of_240_steps_with_12_checkpoints_each(self):
        true, held, runs = world()
        got = measured()
        self.assertEqual([RUN["seed"], len(runs), {len(saved) for saved, _, _ in runs}, len(held), [round(value, 3) for value in true], round(loss_of(true, held), 4), mean(got["last"]), mean(got["kept"])],
                         [11700, 100, {12}, 1200, [2.166, -1.489], 0.3244, 0.3484, 8.32], "the true weights have a loss of 0.3244 on the held-out rows, and the last checkpoint 0.3484 in the mean")
        self.assertTrue(run(11700, true, 0.4) == runs[0][0] and run(11701, true, 0.4) != runs[0][0], "the same seed gives the same run")
        page = [loss_of(point, held) for point in CHECKPOINTS]
        first = settled(page, WITHIN)
        self.assertEqual([round(page[-1], 4), round(loss_of(average(CHECKPOINTS), held), 4), first + 1, round(loss_of(average(CHECKPOINTS[first:]), held), 4), round(min(page), 4)], [0.3361, 0.4072, 5, 0.323, 0.3262],
                         "on the held-out rows the run of the page says what its sixteen rows say: the average of all is the worst, and the average since the fifth checkpoint the best")

    def test_as_shipped_the_average_of_all_is_worse_than_the_last_checkpoint_in_83_runs(self):
        got = measured()
        self.assertEqual([mean(got["all"]), ahead(got["last"], got["all"]), round(100 * (mean(got["all"]) - mean(got["last"])) / mean(got["last"]), 1)], [0.3851, 83, 10.5], "the average of every checkpoint: 0.3851 against 0.3484, worse in 83 of 100 runs")

    def test_the_average_since_the_loss_settled_beats_the_last_checkpoint_in_78_runs(self):
        got = measured()
        floor = loss_of(*world()[:2])
        self.assertEqual([mean(got["rule"]), ahead(got["rule"], got["last"]), ahead(got["rule"], got["all"]), round(100 * (1 - (statistics.mean(got["rule"]) - floor) / (statistics.mean(got["last"]) - floor)), 1)],
                         [0.33, 78, 99, 76.8], "0.3300 against 0.3484: of what the last checkpoint is above the true weights, the average removes 77 percent")
        self.assertEqual([round(statistics.pstdev(got["last"]), 4), round(statistics.pstdev(got["rule"]), 4)], [0.026, 0.0066], "and runs that differ only in their seed end a quarter as far apart")

    def test_against_the_best_single_checkpoint_the_average_is_ahead_in_84_runs(self):
        got = measured()
        self.assertEqual([mean(got["picked"]), ahead(got["rule"], got["picked"]), mean(got["hindsight"]), ahead(got["rule"], got["hindsight"])], [0.339, 84, 0.3261, 20],
                         "against the checkpoint that is best on 200 validation rows the average is ahead in 84 runs; against the one that is best on the held-out rows themselves, which nobody can pick, in 20")

    def test_what_goes_into_the_average(self):
        self.assertEqual([mean(measured(within=share)["rule"]) for share in (0.05, 0.1, 0.2, 0.3, 0.5)], [0.3302, 0.33, 0.3308, 0.3311, 0.3315], "the share that counts as settled hardly matters")
        true, held, runs = world()
        self.assertEqual([mean([loss_of(average(saved[-many:]), held) for saved, _, _ in runs]) for many in (2, 4, 8, 10, 12)], [0.3371, 0.3341, 0.3303, 0.3315, 0.3851],
                         "a fixed number of the last checkpoints: the more the better, until the checkpoints of the fall come in")
        close, apart = [], []
        for number in range(RUN["runs"]):
            steps = run(RUN["seed"] + number, true, RUN["rate"], each_step=True)
            close.append(loss_of(average(steps[-8:]), held))
            apart.append(loss_of(average(steps[19::20][-8:]), held))
        self.assertEqual([mean(close), mean(apart), ahead(apart, close)], [0.3405, 0.3303, 68], "the last eight steps are nearly one point; eight checkpoints twenty steps apart are not")

    def test_with_a_learning_rate_that_falls_to_zero_the_last_checkpoint_is_as_good(self):
        got = measured(decay=True)
        self.assertEqual([mean(got["last"]), mean(got["rule"]), ahead(got["rule"], got["last"]), mean(got["all"]), ahead(got["last"], got["all"])], [0.3335, 0.3358, 26, 0.4317, 100],
                         "when the rate falls to zero the steps stop wandering: the last checkpoint has 0.3335, and the average is ahead in 26 runs only")

    def test_a_classifier_with_six_weights(self):
        got = measured(weights=6, rate=0.2, far=3.0)
        self.assertEqual([mean(got["last"]), mean(got["all"]), ahead(got["last"], got["all"]), mean(got["rule"]), ahead(got["rule"], got["last"]), mean(got["picked"]), ahead(got["rule"], got["picked"])],
                         [0.3911, 0.4507, 88, 0.3629, 82, 0.3667, 59], "six weights: the average of all is worse than the last in 88 runs, the average since the loss settled better in 82, and ahead of the best on validation in 59")

    def test_the_average_of_two_runs_is_no_model(self):
        true, held, _ = world()
        models = [hidden_run(RUN["seed"] + 500 + number, true) for number in range(40)]
        own = [hidden_loss(model, held) for model in models]
        same, mirror = [], []
        for number in range(0, 40, 2):
            one, other = models[number], models[number + 1]
            both = hidden_loss(average([one, other]), held)
            (same if (one[2] > 0) == (other[2] > 0) else mirror).append(both)
        self.assertEqual([mean(own), round(max(own), 4), len(mirror), mean(mirror), round(math.log(2), 4), len(same), mean(same)], [0.3298, 0.3424, 13, 0.6915, 0.6931, 7, 0.3288],
                         "a model with one hidden number has two mirror images; 13 of 20 pairs of runs end in different ones, and their average is as good as a coin")


if __name__ == "__main__":
    unittest.main()
