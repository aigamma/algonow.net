"""Property checks and measurements behind the lesson page.

Seeded random settings for a run check what must always hold: a run resumed
from a complete checkpoint, written after any step, ends in exactly the state
of the uninterrupted run, and a checkpoint survives its trip through text
with every digit. The last group measures what shipped. Everything is seeded,
so every expectation here is stable."""
import json
import random
import unittest
from unittest import mock

from lesson_support import random_settings, replay
from resume_checkpoint import practice_answer, solution
from resume_checkpoint.solution import BATCH_NOISE, CHECKPOINT_AT, STEPS, TARGET, learning_rate, load, load_weights_only, save, train


def fresh():
    return {"w": 0.0, "velocity": 0.0, "step": 0}


class Properties(unittest.TestCase):
    def test_a_resumed_run_is_the_uninterrupted_run_on_seeded_random_settings(self):
        rng = random.Random(811)
        for _ in range(100):
            settings = random_settings(rng)
            with mock.patch.multiple(solution, **settings):
                steps = settings["STEPS"]
                whole = fresh()
                train(whole, steps)
                weight, _ = replay(settings, 0.0, 0.0, range(steps))
                self.assertAlmostEqual(whole["w"], weight, places=7)
                for position in (0, 1, rng.randint(1, steps - 1), steps - 1, steps):
                    first = fresh()
                    train(first, position)
                    resumed = load(save(first))
                    train(resumed, steps)
                    self.assertEqual(resumed, whole, (settings, position))

    def test_a_checkpoint_survives_its_trip_through_text_with_every_digit(self):
        rng = random.Random(821)
        for _ in range(300):
            state = {"w": rng.uniform(-1e6, 1e6) * 10 ** rng.randint(-12, 3), "velocity": rng.gauss(0, 1) / 3, "step": rng.randint(0, 10 ** 6)}
            self.assertEqual(load(save(state)), state)
            self.assertEqual(json.loads(save(state)), state)

    def test_stopping_after_any_step_and_going_on_changes_nothing(self):
        rng = random.Random(823)
        for _ in range(100):
            settings = random_settings(rng)
            with mock.patch.multiple(solution, **settings):
                steps = settings["STEPS"]
                whole = fresh()
                train(whole, steps)
                pieces = fresh()
                stops = sorted(rng.sample(range(1, steps), k=min(3, steps - 1))) + [steps]
                weights = []
                for stop in stops:
                    weights += train(pieces, stop)
                self.assertEqual((pieces, len(weights)), (whole, steps))

    def test_the_generator_goes_on_where_it_stopped_for_any_seed_and_any_step(self):
        rng = random.Random(827)
        for _ in range(100):
            seed, position = rng.randint(0, 10 ** 6), rng.randint(0, STEPS)
            whole = fresh()
            practice_answer.train_noisy(whole, random.Random(seed), STEPS)
            first, generator = fresh(), random.Random(seed)
            practice_answer.train_noisy(first, generator, position)
            resumed, restored = practice_answer.load_with_rng(practice_answer.save_with_rng(first, generator))
            practice_answer.train_noisy(resumed, restored, STEPS)
            self.assertEqual(resumed, whole, (seed, position))


class WhatShipped(unittest.TestCase):
    """The evaluation that separates the two ways of resuming, on the lesson's own run and beyond."""

    def setUp(self):
        self.whole = fresh()
        train(self.whole, STEPS)
        self.first = fresh()
        train(self.first, CHECKPOINT_AT)
        self.shipped = load_weights_only(save(self.first))
        self.weights = train(self.shipped, STEPS - CHECKPOINT_AT)

    def test_what_shipped_ends_far_from_where_the_uninterrupted_run_ends(self):
        self.assertEqual((round(self.shipped["w"], 4), round(self.whole["w"], 4)), (2.1461, 3.0199))
        self.assertEqual(round(abs(self.shipped["w"] - self.whole["w"]), 4), 0.8738)
        self.assertEqual((round((self.shipped["w"] - TARGET) ** 2, 4), round((self.whole["w"] - TARGET) ** 2, 4)), (0.7291, 0.0004), "the loss at the end: 0.7291 against 0.0004")

    def test_after_the_restart_the_learning_rate_is_more_than_twice_what_was_due(self):
        used = sum(learning_rate(step) for step in range(STEPS - CHECKPOINT_AT))
        due = sum(learning_rate(step) for step in range(CHECKPOINT_AT, STEPS))
        self.assertEqual((round(used, 3), round(due, 3), round(used / due, 1)), (1.815, 0.825, 2.2))
        self.assertEqual((round(learning_rate(0), 3), round(learning_rate(CHECKPOINT_AT), 3)), (0.06, 0.15), "0.060 at the restart, where 0.150 was due")

    def test_what_shipped_never_reads_the_batches_that_were_left(self):
        swapped = BATCH_NOISE[:CHECKPOINT_AT] + [1000.0] * (STEPS - CHECKPOINT_AT)
        with mock.patch.object(solution, "BATCH_NOISE", swapped):
            again = load_weights_only(save(self.first))
            train(again, STEPS - CHECKPOINT_AT)
        self.assertEqual(again, self.shipped, "the last ten batches can hold anything: they are never trained on")

    def test_the_step_is_the_piece_that_costs_the_most(self):
        no_velocity = {"w": self.first["w"], "velocity": 0.0, "step": CHECKPOINT_AT}
        train(no_velocity, STEPS)
        no_step = {"w": self.first["w"], "velocity": self.first["velocity"], "step": 0}
        train(no_step, STEPS - CHECKPOINT_AT)
        self.assertEqual((round(abs(no_velocity["w"] - self.whole["w"]), 4), round(abs(no_step["w"] - self.whole["w"]), 4)), (0.0078, 0.873))

    def test_on_seeded_random_runs_a_weights_only_resume_is_always_another_run(self):
        rng = random.Random(811)
        another = farther = 0
        apart = []
        for _ in range(100):
            settings = random_settings(rng)
            with mock.patch.multiple(solution, **settings):
                steps = settings["STEPS"]
                whole = fresh()
                train(whole, steps)
                position = rng.randint(1, steps - 1)
                first = fresh()
                train(first, position)
                shipped = load_weights_only(save(first))
                train(shipped, steps - position)
            another += shipped["w"] != whole["w"]
            farther += abs(shipped["w"] - settings["TARGET"]) > abs(whole["w"] - settings["TARGET"])
            apart.append(abs(shipped["w"] - whole["w"]))
        self.assertEqual((another, farther), (100, 60), "another number every time, and farther from the target in 60 of 100")
        self.assertEqual((round(sorted(apart)[50], 3), round(max(apart), 2)), (0.134, 2.2))


if __name__ == "__main__":
    unittest.main()
