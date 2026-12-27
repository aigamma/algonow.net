"""The measurement of the rule, in the training of a small seeded classifier.

600 seeded tickets with 8 numbers each and one of 3 classes, a model of one
layer of weights, and 400 steps on batches of 32 (lesson_support.py). The 8
numbers stand in for what the layers under a new last layer give. All of
it is made up. So the numbers below show what a first loss says about one
small run, and not what any real fine-tuning run looks like. The loss in
every run is the lesson's own chances and loss, and the verdicts are the
lesson's own verdict."""
import functools
import math
import random
import unittest

from lesson_support import RUN, fresh_loss, tickets, trained
from first_loss import practice_answer
from first_loss.solution import TOLERANCE, chances, knows_nothing, loss, verdict

# Measured. A run is told by its first logged loss, the loss that it logged after 400 steps, its loss on the
# held-out tickets at the end, and the share of them that it sorts right.
PINS = {
    "runs": {
        "counts": [201, 200, 199],
        # with these: the verdict on the first loss, and how many times the logarithm of 3 it is
        "mean": [[1.126, 0.226, 0.228, 0.91], "go", 1.02],
        # and for the sum also how many times the first loss with the mean it is
        "sum": [[36.025, 18.433, 0.393, 0.9], "stop", 32.79, 31.99],
        # a last layer started at 1, ten outputs for three classes, and labels that were mixed up; then the three
        # verdicts, the verdict on the ten outputs against ten classes, and the logarithm of 10
        "others": [[[5.721, 0.227, 0.229, 0.91], [2.328, 0.253, 0.355, 0.91], [1.11, 1.096, 1.071, 0.38]], ["stop", "stop", "go"], "go", 2.303],
    },
    # 20 runs with the mean and 20 with the sum: the lowest and the highest held-out loss, the lowest and the highest
    # share that is sorted right, and the runs that the first loss stops; then the runs in which the sum ends worse
    "seeds": [[[0.224, 0.246, 0.905, 0.92, 0], [0.314, 0.648, 0.845, 0.92, 20]], 20],
    # 50 fresh models with a last layer started at 0.01, 0.03, 0.1, and 1: the lowest and the highest first loss, and how many are stopped
    "sizes": [[1.057, 1.141, 0], [0.984, 1.23, 4], [0.809, 1.6, 35], [1.124, 8.793, 49]],
    # steps the way Adam takes them, with the mean and with the sum; whether both end at the same held-out loss to
    # six places; and the verdict on the first loss of the sum
    "adam": [[1.126, 0.225, 0.223, 0.915], [36.025, 7.199, 0.223, 0.915], True, "stop"],
    # steps cut to a length of 1, 20 runs with the mean and 20 with the sum: the fewest and the most steps that
    # were cut, and the lowest and the highest held-out loss
    "clip": [[4, 6, 0.224, 0.246], [399, 400, 0.235, 0.279]],
    # the first loss and the mean of the losses logged in steps 91 to 100: with the mean, with the sum, and with
    # labels that were mixed up
    "falls": [[1.126, 0.161], [36.025, 6.236], [1.11, 1.082]],
    # the loss that is expected for the shares, the tickets of each class in the training part, and for 32, 100, 400,
    # and 1,600 tickets the lowest and the highest first loss of 50 fresh models, with how many are a go against
    # the shares and against the logarithm of 3
    "shares": [0.802, [287, 81, 32], [[0.492, 1.033, 26, 1], [0.617, 0.922, 29, 0], [0.699, 0.842, 45, 0], [0.698, 0.815, 49, 0]]],
}
SHARES = (0.7, 0.2, 0.1)


@functools.lru_cache(maxsize=None)
def run(seed=14150, **how):
    logged, at_end, right, cut = trained(chances, loss, seed, **how)
    return [round(logged[0], 3), round(logged[-1], 3), round(at_end, 3), right]


@functools.lru_cache(maxsize=None)
def more(seed=14150, **how):
    """What else a run tells: the mean of the losses that it logged in steps 91 to 100, its held-out loss with six
    places, and the number of its steps that were cut."""
    logged, at_end, right, cut = trained(chances, loss, seed, **how)
    return [round(sum(logged[91:101]) / 10, 3), round(at_end, 6), cut]


class Measurements(unittest.TestCase):
    def test_the_run_is_600_seeded_tickets_and_a_model_of_one_layer(self):
        data = tickets()
        self.assertEqual([RUN, len(data), data[0][1], [round(value, 3) for value in data[0][0][:3]], [sum(1 for numbers, label in data if label == place) for place in range(3)], round(knows_nothing(3), 4)],
                         [{"seed": 14101, "examples": 600, "features": 8, "classes": 3, "held": 200, "steps": 400, "batch": 32, "rate": 0.1, "scale": 0.01}, 600, 1, [-0.862, 2.563, -1.228], PINS["runs"]["counts"], 1.0986])
        self.assertTrue(tickets() is tickets() and tickets(RUN["seed"] + 1)[0] != data[0], "the same seed gives the same tickets")

    def test_with_the_mean_the_first_loss_is_near_the_logarithm_of_3_and_the_run_ends_at_0_228(self):
        got = run()
        self.assertEqual([got, verdict(got[0], 3, TOLERANCE), round(got[0] / knows_nothing(3), 2)], PINS["runs"]["mean"],
                         "with the mean over a batch the fresh model starts at 1.126, 1.02 times the logarithm of 3, and the run ends at a held-out loss of 0.228 with 91 of 100 tickets sorted right")

    def test_with_the_sum_the_first_loss_is_33_times_too_high_and_the_run_ends_worse(self):
        got = run(summed=True)
        self.assertEqual([got, verdict(got[0], 3, TOLERANCE), round(got[0] / knows_nothing(3), 2), round(got[0] / run()[0], 2)], PINS["runs"]["sum"],
                         "with the sum over a batch of 32 the run logs a first loss of 36.025, 32.79 times the logarithm of 3, and with steps 32 times too large it ends at a held-out loss of 0.393")

    def test_over_20_seeded_runs_the_sum_is_stopped_every_time_and_ends_worse_every_time(self):
        mean, summed = [run(14300 + place) for place in range(20)], [run(14300 + place, summed=True) for place in range(20)]
        told = [[min(row[2] for row in rows), max(row[2] for row in rows), min(row[3] for row in rows), max(row[3] for row in rows), sum(1 for row in rows if verdict(row[0], 3, TOLERANCE) == "stop")] for rows in (mean, summed)]
        self.assertEqual([told, sum(1 for place in range(20) if summed[place][2] > mean[place][2])], PINS["seeds"],
                         "in 20 seeded runs the mean ends at a held-out loss of 0.224 to 0.246 and is never stopped; the sum ends at 0.314 to 0.648, worse in all 20, and is stopped by its first loss in all 20")

    def test_other_faults_that_the_first_loss_shows_and_one_that_it_does_not(self):
        got = [run(scale=1.0), run(outputs=10), run(mixed=True)]
        self.assertEqual([got, [verdict(row[0], 3, TOLERANCE) for row in got], verdict(got[1][0], 10, TOLERANCE), round(math.log(10), 3)], PINS["runs"]["others"],
                         "a last layer that starts a hundred times too large begins at 5.721 and is stopped, though this small model gets over it; a last layer with ten outputs for three classes begins at 2.328, the logarithm of 10; "
                         "labels that were mixed up begin at 1.110 like a run that is right, and the first loss says nothing about them")

    def test_with_steps_the_way_adam_takes_them_the_sum_changes_the_log_and_not_the_run(self):
        mean, summed = run(adam=0.01), run(adam=0.01, summed=True)
        self.assertEqual([mean, summed, more(adam=0.01)[1] == more(adam=0.01, summed=True)[1], verdict(summed[0], 3, TOLERANCE)], PINS["adam"],
                         "a step that is divided by the recent size of the slope is the same for a slope that is 32 times as long: both runs end at the same held-out loss, "
                         "and only the number in the log is 32 times too high, which the check still stops")

    def test_with_steps_cut_to_a_length_of_1_the_sum_has_every_step_cut(self):
        mean, summed = [more(14300 + place, clip=1.0) for place in range(20)], [more(14300 + place, clip=1.0, summed=True) for place in range(20)]
        told = [[min(row[2] for row in rows), max(row[2] for row in rows), round(min(row[1] for row in rows), 3), round(max(row[1] for row in rows), 3)] for rows in (mean, summed)]
        self.assertEqual(told, PINS["clip"], "with the mean 4 to 6 of 400 steps are cut, and with the sum 399 or 400: the limit that was meant for a rare long step now sets the length of every step")

    def test_watching_the_loss_fall_finds_labels_that_were_mixed_up_and_does_not_find_the_sum(self):
        got = [[run(**how)[0], more(**how)[0]] for how in ({}, {"summed": True}, {"mixed": True})]
        self.assertEqual(got, PINS["falls"], "first loss, and the mean of the losses logged in steps 91 to 100: with the sum the loss falls from 36.025 to 6.236 and looks like fast progress; "
                                                 "with labels that were mixed up it stays where it began, which the first loss cannot show")

    def test_how_large_the_last_layer_may_start_before_the_first_loss_is_stopped(self):
        got = []
        for scale in (0.01, 0.03, 0.1, 1.0):
            firsts = [fresh_loss(loss, 14200 + place, tickets(), RUN["batch"], scale=scale) for place in range(50)]
            got.append([round(min(firsts), 3), round(max(firsts), 3), sum(1 for first in firsts if verdict(first, 3, TOLERANCE) == "stop")])
        self.assertEqual(got, PINS["sizes"], "of 50 fresh models with a last layer started at 0.01, none is stopped; at 0.03, a few; at 0.1, most; and at 1, nearly all")

    def test_with_classes_that_are_not_equally_common_one_batch_is_too_few_tickets(self):
        data = tickets(RUN["seed"], SHARES)
        bias = [math.log(share) for share in SHARES]
        wanted = practice_answer.expected_loss(list(SHARES))
        got = []
        for count in (32, 100, 400, 1600):
            firsts = [fresh_loss(loss, 14200 + place, data, count, bias) for place in range(50)]
            got.append([round(min(firsts), 3), round(max(firsts), 3), sum(1 for first in firsts if practice_answer.verdict(first, wanted, TOLERANCE) == "go"), sum(1 for first in firsts if verdict(first, 3, TOLERANCE) == "go")])
        part = data[RUN["held"]:]
        self.assertEqual([round(wanted, 3), [sum(1 for numbers, label in part if label == place) for place in range(3)], got], PINS["shares"],
                         "with shares of 0.7, 0.2, and 0.1 and a last layer that starts with them, the loss that is expected is 0.802; the first loss of 32 tickets is within a tenth of it for 26 of 50 fresh models, and of 400 tickets for 45")


class SeededProperties(unittest.TestCase):
    """The functions of the lesson against ones made another way, on seeded input."""

    def test_chances_and_loss_against_plain_formulas(self):
        rng = random.Random(1411)
        for round_ in range(300):
            scores = [rng.gauss(0, 3) for _ in range(1 + int(rng.random() * 6))]
            label = int(rng.random() * len(scores))
            total = sum(math.exp(score) for score in scores)
            got = chances(scores)
            self.assertTrue(all(abs(got[place] - math.exp(scores[place]) / total) < 1e-12 for place in range(len(scores))) and abs(sum(got) - 1) < 1e-12, f"round {round_}")
            self.assertAlmostEqual(loss(scores, label), math.log(total) - scores[label], places=10)
            self.assertTrue(loss(scores, label) >= 0)

    def test_a_shift_of_all_scores_changes_nothing_and_equal_scores_give_the_logarithm_of_their_number(self):
        rng = random.Random(1412)
        for round_ in range(200):
            count = 2 + int(rng.random() * 8)
            scores, shift = [rng.gauss(0, 2) for _ in range(count)], rng.gauss(0, 50)
            label = int(rng.random() * count)
            self.assertAlmostEqual(loss(scores, label), loss([score + shift for score in scores], label), places=9)
            self.assertAlmostEqual(loss([shift] * count, label), knows_nothing(count), places=9)

    def test_the_practice_answer_is_the_mean_loss_of_a_model_that_gives_every_class_its_share(self):
        rng = random.Random(1413)
        for round_ in range(200):
            raw = [rng.random() + 0.01 for _ in range(2 + int(rng.random() * 5))]
            shares = [value / sum(raw) for value in raw]
            scores = [math.log(share) for share in shares]
            weighed = sum(shares[place] * loss(scores, place) for place in range(len(shares)))
            self.assertAlmostEqual(practice_answer.expected_loss(shares), weighed, places=10)
            self.assertTrue(practice_answer.expected_loss(shares) <= knows_nothing(len(shares)) + 1e-12, "a model that knows the shares never starts over one that knows nothing")


if __name__ == "__main__":
    unittest.main()
