"""Property checks and measurements behind the lesson page.

Seeded random runs check what must always hold: the count equals the steps a
walked training loop takes, for a loop that keeps what is left over and for
one that drops it, and the schedule built from the count ends exactly at the
last step of the run. The last group measures what shipped: how far through
the schedule the run got, how much of the run was warmup, and at what
learning rate it trained. Everything is seeded, so every expectation here is
stable."""
import random
import unittest

from lesson_support import random_run, walk
from step_count import practice_answer
from step_count.solution import ACCUMULATE, BATCH_SIZE, EPOCHS, EXAMPLES, WARMUP_SHARE, groups, learning_rate, optimizer_steps, shipped_steps

RUN = (EXAMPLES, BATCH_SIZE, ACCUMULATE, EPOCHS)


def rates(total, run):
    warmup = round(WARMUP_SHARE * total)
    return [learning_rate(step, total, warmup) for step in range(run)]


class Properties(unittest.TestCase):
    def test_the_count_is_what_a_walked_loop_takes_on_seeded_random_runs(self):
        rng = random.Random(1401)
        for _ in range(500):
            run = random_run(rng)
            steps, used, last_batch, last_group = walk(*run)
            self.assertEqual(optimizer_steps(*run), steps, run)
            examples, batch_size, accumulate, epochs = run
            self.assertEqual(used, groups(examples, batch_size) * epochs)
            self.assertEqual(last_batch, examples % batch_size or batch_size)
            self.assertEqual(last_group, groups(examples, batch_size) % accumulate or accumulate)

    def test_the_count_for_a_loop_that_drops_is_what_a_walked_loop_takes(self):
        rng = random.Random(1409)
        differ = none = 0
        for _ in range(500):
            run = random_run(rng)
            dropped = practice_answer.optimizer_steps_dropping(*run)
            self.assertEqual(dropped, walk(*run, drop=True)[0], run)
            self.assertLessEqual(dropped, optimizer_steps(*run))
            self.assertLessEqual(optimizer_steps(*run) - dropped, run[3], "at most one step in an epoch is lost")
            differ += dropped != optimizer_steps(*run)
            none += dropped == 0
        self.assertGreater(differ, 400, "most runs leave something over")
        self.assertGreater(none, 20, "and some small runs never fill a group")

    def test_more_examples_or_more_epochs_never_mean_fewer_steps(self):
        rng = random.Random(1423)
        for _ in range(300):
            examples, batch_size, accumulate, epochs = random_run(rng)
            steps = optimizer_steps(examples, batch_size, accumulate, epochs)
            self.assertLessEqual(steps, optimizer_steps(examples + 1, batch_size, accumulate, epochs))
            self.assertLess(steps, optimizer_steps(examples, batch_size, accumulate, epochs + 1))
            self.assertGreaterEqual(steps, optimizer_steps(examples, batch_size, accumulate + 1, epochs))
            self.assertGreaterEqual(steps, epochs, "every epoch of a loop that keeps the leftovers has at least one step")

    def test_a_schedule_built_from_the_count_ends_at_the_last_step_of_the_run(self):
        rng = random.Random(1427)
        for _ in range(300):
            run = random_run(rng)
            steps = optimizer_steps(*run)
            warmup = round(WARMUP_SHARE * steps)
            taken = [learning_rate(step, steps, warmup) for step in range(walk(*run)[0])]
            self.assertEqual(len(taken), steps)
            self.assertTrue(all(0 < rate <= 1 for rate in taken))
            with self.assertRaises(ValueError):
                learning_rate(steps, steps, warmup)
            if steps - warmup > 1:
                self.assertLess(taken[-1], taken[warmup])


class WhatShipped(unittest.TestCase):
    """The evaluation that separates a schedule built for the wrong number of steps from one that fits the run."""

    def test_the_schedule_that_shipped_was_four_times_too_long(self):
        steps, planned = optimizer_steps(*RUN), shipped_steps(EXAMPLES, BATCH_SIZE, EPOCHS)
        self.assertEqual((steps, planned), (936, 3739))
        self.assertEqual(round(planned / steps, 2), 3.99)
        self.assertEqual(round(steps / planned, 2), 0.25, "the run got a quarter of the way through it")

    def test_warmup_took_forty_percent_of_the_run_and_the_rate_never_came_down(self):
        steps = optimizer_steps(*RUN)
        shipped = rates(3739, steps)
        self.assertEqual((round(374 / steps, 4), round(shipped[-1], 4), round(min(shipped[374:]), 4)), (0.3996, 0.933, 0.933))
        counted = rates(steps, steps)
        self.assertEqual((round(94 / steps, 4), round(counted[-1], 4)), (0.1004, 0.0))

    def test_the_run_trained_at_a_higher_rate_than_the_schedule_was_designed_for(self):
        steps = optimizer_steps(*RUN)
        self.assertEqual((round(sum(rates(3739, steps)) / steps, 4), round(sum(rates(steps, steps)) / steps, 4)), (0.7872, 0.5011))

    def test_the_count_that_shipped_ignores_the_accumulation(self):
        counts = {accumulate: optimizer_steps(EXAMPLES, BATCH_SIZE, accumulate, EPOCHS) for accumulate in (1, 2, 4, 8, 16)}
        self.assertEqual(counts, {1: 3741, 2: 1872, 4: 936, 8: 468, 16: 234})
        self.assertEqual(shipped_steps(EXAMPLES, BATCH_SIZE, EPOCHS), 3739, "the same for every one of them")

    def test_a_count_that_is_two_steps_short_makes_the_schedule_refuse_the_last_steps(self):
        planned = shipped_steps(EXAMPLES, BATCH_SIZE, EPOCHS)
        real = optimizer_steps(EXAMPLES, BATCH_SIZE, 1, EPOCHS)
        self.assertEqual(real - planned, 2, "without accumulation the count that shipped is short by two")
        warmup = round(WARMUP_SHARE * planned)
        learning_rate(planned - 1, planned, warmup)
        with self.assertRaises(ValueError) as caught:
            learning_rate(planned, planned, warmup)
        self.assertEqual(str(caught.exception), "the schedule has 3739 steps, and step 3739 is not one of them")

    def test_a_loop_that_drops_what_is_left_over_takes_three_steps_fewer(self):
        dropping = practice_answer.optimizer_steps_dropping
        self.assertEqual((optimizer_steps(*RUN), dropping(*RUN)), (936, 933))
        self.assertEqual((optimizer_steps(30, 8, 4, 2), dropping(30, 8, 4, 2)), (2, 0), "30 examples train in one loop and not at all in the other")
        with self.assertRaises(ValueError):
            learning_rate(933, dropping(*RUN), 93)

    def test_one_long_stream_would_give_the_same_count_here_by_chance_and_not_in_general(self):
        stream = lambda examples, batch_size, accumulate, epochs: groups(groups(examples, batch_size) * epochs, accumulate)
        self.assertEqual((stream(*RUN), optimizer_steps(*RUN)), (936, 936))
        self.assertEqual((stream(9, 8, 4, 3), optimizer_steps(9, 8, 4, 3)), (2, 3), "six micro-batches are two groups in a stream, and three steps when every epoch ends with one")


if __name__ == "__main__":
    unittest.main()
