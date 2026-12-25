"""Property checks and measurements behind the lesson page.

Seeded random loss curves compare the stopping rule with the same rule
written as a list of record epochs and check what must always hold: the epoch
kept is the lowest loss among the epochs that were run, and more patience
never keeps a worse one. The last group measures what shipped on the
lesson's own ten losses. The random curves are reproducible, so every
expectation here is stable."""
import random
import unittest

from lesson_support import by_records, counted, random_curve
from early_stopping import practice_answer
from early_stopping.solution import LOSSES, PATIENCE, early_stopping, last_checkpoint


class Properties(unittest.TestCase):
    def test_the_rule_matches_its_record_formulation_on_seeded_random_curves(self):
        rng = random.Random(21)
        stopped_early = 0
        for _ in range(300):
            losses = random_curve(rng)
            patience = rng.randint(1, 5)
            result = early_stopping(losses, patience)
            self.assertEqual(result, by_records(losses, patience))
            feed, read = counted(losses)
            early_stopping(feed, patience)
            self.assertEqual(len(read), result["epochs_run"], "it reads exactly the epochs it reports")
            stopped_early += result["epochs_run"] < len(losses)
        self.assertEqual(stopped_early, 162, "162 of these 300 curves are stopped before their last epoch")

    def test_the_epoch_kept_is_the_first_lowest_loss_among_the_epochs_run(self):
        rng = random.Random(33)
        for _ in range(300):
            losses = random_curve(rng)
            result = early_stopping(losses, rng.randint(1, 5))
            seen = losses[:result["epochs_run"]]
            self.assertEqual(result["loss"], min(seen))
            self.assertEqual(result["keep"], seen.index(min(seen)) + 1, "the first epoch that reached it")

    def test_more_patience_never_runs_fewer_epochs_and_never_keeps_a_worse_loss(self):
        rng = random.Random(45)
        improved = 0
        for _ in range(300):
            losses = random_curve(rng)
            results = [early_stopping(losses, patience) for patience in range(1, 8)]
            for less, more in zip(results, results[1:]):
                self.assertLessEqual(less["epochs_run"], more["epochs_run"])
                self.assertLessEqual(more["loss"], less["loss"])
            improved += results[-1]["loss"] < results[0]["loss"]
            everything = early_stopping(losses, len(losses))
            self.assertEqual((everything["epochs_run"], everything["loss"]), (len(losses), min(losses)), "patience as long as the run sees every epoch")
        self.assertEqual(improved, 145, "in 145 of 300 curves a patience of 7 keeps a lower loss than a patience of 1")

    def test_a_minimum_improvement_matches_its_record_formulation_on_seeded_random_curves(self):
        rng = random.Random(57)
        for _ in range(300):
            losses = random_curve(rng)
            patience = rng.randint(1, 5)
            min_delta = rng.choice([0.0, 0.01, 0.03, 0.1])
            result = practice_answer.early_stopping_min_delta(losses, patience, min_delta)
            self.assertEqual(result, by_records(losses, patience, min_delta))
            self.assertGreaterEqual(result["loss"], min(losses[:result["epochs_run"]]), "it can keep a little more than the lowest loss it saw")


class WhatShipped(unittest.TestCase):
    """The evaluation that separates the two choices, on the lesson's own ten losses."""

    def test_what_shipped_keeps_a_fifth_more_loss_after_three_more_epochs(self):
        shipped = last_checkpoint(LOSSES)
        chosen = early_stopping(LOSSES, PATIENCE)
        self.assertEqual((shipped["loss"], chosen["loss"]), (0.66, 0.55))
        self.assertAlmostEqual(shipped["loss"] / chosen["loss"], 1.2, places=12)
        self.assertEqual(shipped["epochs_run"] - chosen["epochs_run"], 3)

    def test_every_epoch_after_the_fifth_is_worse_than_the_fifth(self):
        self.assertTrue(all(loss > LOSSES[4] for loss in LOSSES[5:]))
        self.assertEqual(LOSSES[5:], [0.57, 0.56, 0.58, 0.61, 0.66])
        self.assertLess(LOSSES[6], LOSSES[5], "epoch 7 is better than epoch 6 and still not a new best")

    def test_too_little_patience_is_worse_than_what_shipped(self):
        hasty = early_stopping(LOSSES, 1)
        self.assertEqual(hasty, {"keep": 2, "loss": 0.71, "epochs_run": 3})
        self.assertGreater(hasty["loss"], last_checkpoint(LOSSES)["loss"], "0.71 against 0.66")

    def test_running_everything_and_keeping_the_best_finds_the_same_epoch_three_epochs_later(self):
        best_of_all = early_stopping(LOSSES, len(LOSSES))
        self.assertEqual(best_of_all, {"keep": 5, "loss": 0.55, "epochs_run": 10})
        self.assertEqual(best_of_all["keep"], early_stopping(LOSSES, PATIENCE)["keep"])

    def test_a_second_dip_is_only_found_by_running_on(self):
        double_dip = [0.90, 0.70, 0.72, 0.73, 0.60]
        self.assertEqual(early_stopping(double_dip, 2), {"keep": 2, "loss": 0.70, "epochs_run": 4})
        self.assertEqual(early_stopping(double_dip, 3), {"keep": 5, "loss": 0.60, "epochs_run": 5})
        self.assertEqual(early_stopping(double_dip, len(double_dip))["loss"], 0.60)


if __name__ == "__main__":
    unittest.main()
