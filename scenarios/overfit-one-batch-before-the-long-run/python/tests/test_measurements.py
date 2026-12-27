"""The measurement of the check, on seeded batches.

A seeded world (lesson_support.py): 100 batches of 8 examples that a working
loop can learn, and loops and batches that are broken in known ways. The
check of the lesson is run on each: 300 steps on one batch, and a bar of 0.10
for the loss. The model is the small one of the lesson, with three weights,
and the batches are made up, so the numbers show what this check sees and
does not see here; a larger model can learn things by heart that this one
cannot. Every number below was produced by running the lesson's own
functions."""
import random
import unittest

from lesson_support import RUN, batches, broken_batches, broken_steps, loss_another_way, slopes_another_way
from one_batch import practice_answer
from one_batch.solution import BAR, STEPS, loss_of, overfit, slopes_of, step, step_as_shipped

BATCHES = batches()
WORKING = [overfit(step, batch, 1000) for batch in BATCHES]
BROKEN_STEPS = broken_steps(step, slopes_of)
BROKEN_BATCHES = broken_batches()


def stopped(step_of, change=None, bar=BAR, steps=STEPS):
    """In how many of the batches the check says stop; and the lowest and the
    highest loss at the end, to three places."""
    lasts = [overfit(step_of, change(batch) if change else batch, steps)[-1] for batch in BATCHES]
    return [sum(1 for last in lasts if not last < bar), round(min(lasts), 3), round(max(lasts), 3)]


class Measurements(unittest.TestCase):
    def test_the_world_is_100_seeded_batches_that_a_working_loop_can_learn(self):
        ones = [sum(label for features, label in batch) for batch in BATCHES]
        self.assertEqual([RUN["seed"], len(BATCHES), {len(batch) for batch in BATCHES}, min(ones), max(ones), all(abs(first - second) > RUN["margin"] and label == (first > second) for batch in BATCHES for (first, second), label in batch)],
                         [11101, 100, {8}, 1, 7, True], "every batch has both labels, and the two numbers of an example lie more than 0.2 apart")
        self.assertTrue(batches() == BATCHES and batches(seed=11102) != BATCHES, "the same seed gives the same batches")

    def test_on_the_seeded_batches_the_loss_and_its_slopes_are_the_ones_made_another_way(self):
        rng = random.Random(11103)
        for batch in BATCHES:
            weights = [round(rng.uniform(-4, 4), 3) for _ in range(3)]
            self.assertAlmostEqual(loss_of(weights, batch), loss_another_way(weights, batch), places=9)
            for ours, measured in zip(slopes_of(weights, batch), slopes_another_way(weights, batch)):
                self.assertAlmostEqual(ours, measured, places=6)

    def test_a_working_loop_gets_under_the_bar_in_99_of_100_batches(self):
        counts = [practice_answer.needed(step, batch, 1000) for batch in BATCHES]
        self.assertEqual([stopped(step), min(counts), sorted(counts)[len(counts) // 2], max(counts), sum(1 for count in counts if count > STEPS)], [[1, 0.019, 0.102], 55, 125, 310, 1],
                         "the repaired step ends between 0.019 and 0.102: in one batch of 100 it needs 310 steps and the check of 300 says stop, a false alarm; half of the batches are learned within 125 steps")
        self.assertEqual(counts, [next(count for count, loss in enumerate(losses) if loss < BAR) for losses in WORKING], "the count of the practice answer is the first step under the bar")

    def test_the_check_stops_five_loops_that_cannot_learn_in_every_batch(self):
        rows = [stopped(step_as_shipped)] + [stopped(BROKEN_STEPS[name]) for name in ("the rate stays at zero", "the sign of the step is turned", "only the last weight is trained", "the rate is a thousandth")]
        self.assertEqual(rows, [[100, 0.693, 0.693], [100, 0.693, 0.693], [100, 13.816, 24.177], [100, 0.377, 0.693], [100, 0.627, 0.688]],
                         "the step that shipped, a rate that stays at zero, a step with its sign turned, a loop that trains only its last weight, and a rate a thousand times too small: stop in 100 of 100 batches each")

    def test_the_check_stops_a_batch_whose_inputs_are_all_zero(self):
        self.assertEqual(stopped(step, BROKEN_BATCHES["every input is zero"]), [100, 0.377, 0.693], "with nothing to tell the examples apart, the loss cannot get under the share of the labels: stop in 100 of 100")

    def test_the_check_cannot_see_labels_that_are_all_the_same(self):
        self.assertEqual(stopped(step, BROKEN_BATCHES["every label is 1"]), [0, 0.002, 0.003], "a batch whose labels are all 1 is learned in every case: the check says go 100 times for data that is wrong")

    def test_shifted_labels_are_caught_only_because_this_model_is_small(self):
        self.assertEqual(stopped(step, BROKEN_BATCHES["the labels are shifted by one example"]), [96, 0.034, 0.692],
                         "labels that belong to the example before: stop in 96 of 100 batches, since three weights cannot learn eight arbitrary labels by heart; in 4 batches the shifted labels happen to be learnable, and a large model learns any labels of one batch")

    def test_a_shorter_check_or_a_lower_bar_raises_false_alarms(self):
        by_steps = [sum(1 for losses in WORKING if not losses[steps] < BAR) for steps in (100, 200, 300, 500, 1000)]
        by_bar = [[sum(1 for losses in WORKING if not losses[STEPS] < bar), stopped(step, BROKEN_BATCHES["the labels are shifted by one example"], bar=bar)[0], stopped(BROKEN_STEPS["only the last weight is trained"], bar=bar)[0]] for bar in (0.05, 0.1, 0.2, 0.3)]
        self.assertEqual([by_steps, by_bar], [[78, 10, 1, 0, 0], [[45, 98, 100], [1, 96, 100], [0, 95, 100], [0, 84, 100]]],
                         "with 100, 200, 300, 500, and 1,000 steps the working loop is stopped in 78, 10, 1, 0, and 0 batches; with bars of 0.05, 0.1, 0.2, and 0.3 in 45, 1, 0, and 0, while shifted labels are caught in 98, 96, 95, and 84")


if __name__ == "__main__":
    unittest.main()
