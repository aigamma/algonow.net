"""Seeded property checks, and the measurement of what shipped.

The properties compare the kept steps with ones found another way, on random
runs in which equal losses are common. The measurements use simulated
fine-tuning runs (lesson_support.simulated_runs) whose real loss falls,
turns, and rises, and is measured with some noise; the checkpoints are saved
and deleted with the lesson's own functions. The numbers on the lesson page
are the ones pinned here."""
import math
import random
import unittest

from lesson_support import SIMULATED, best_and_latest, left_at_the_end, lowest_by, random_run, simulated_runs, steps_of
from best_checkpoints import practice_answer
from best_checkpoints.solution import CHECKPOINTS, KEEP, kept, kept_shipped, run


class Properties(unittest.TestCase):
    def test_random_runs_keep_the_best_of_everything_saved_and_the_latest(self):
        rng = random.Random(5111)
        not_empty = differing = with_equal_losses = 0
        for _ in range(2000):
            checkpoints = random_run(rng)
            keep = rng.randint(1, 5)
            new, old = run(checkpoints, keep, kept), run(checkpoints, keep, kept_shipped)
            for count in range(1, len(checkpoints) + 1):
                self.assertEqual(new[count - 1], best_and_latest(checkpoints[:count], keep), "the best of everything saved so far, though the rule saw only what was on disk")
                self.assertEqual(old[count - 1], steps_of(checkpoints[:count])[-keep:])
                self.assertLessEqual(len(new[count - 1]), keep + 1)
            if checkpoints:
                not_empty += 1
                differing += 1 if old[-1] != new[-1] else 0
                with_equal_losses += 1 if len({checkpoint["loss"] for checkpoint in checkpoints}) < len(checkpoints) else 0
        self.assertEqual((not_empty, differing, with_equal_losses), (1876, 1402, 1504), "runs with a checkpoint, runs that end with other files on disk, and runs with two equal losses")

    def test_the_practice_answer_never_ranks_an_evaluation_that_failed(self):
        rng = random.Random(5112)
        with_a_failure = 0
        for _ in range(2000):
            checkpoints = random_run(rng, failed=0.2)
            keep = rng.randint(1, 5)
            on_disk = []
            for checkpoint in checkpoints:
                on_disk.append(checkpoint)
                steps = practice_answer.kept_usable(on_disk, keep)
                self.assertEqual(steps, best_and_latest(on_disk, keep))
                on_disk = [saved for saved in on_disk if saved["step"] in steps]
            self.assertEqual(steps_of(on_disk), best_and_latest(checkpoints, keep), "saved and deleted one by one, the same files are left as with every checkpoint still at hand")
            with_a_failure += 1 if any(math.isnan(checkpoint["loss"]) for checkpoint in checkpoints) else 0
        self.assertEqual(with_a_failure, 1346)


class WhatShipped(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.runs = simulated_runs()

    def measured(self, rule, keep):
        """Over the simulated runs: in how many the checkpoint with the lowest
        measured loss is on disk at the end, in how many the one with the
        lowest real loss is, the mean real loss of the best one left above
        that of the best one of the run, and the most files on disk at once."""
        has_measured = has_real = most_ever = 0
        gap = 0.0
        for checkpoints in self.runs:
            left, most = left_at_the_end(checkpoints, keep, rule)
            steps = set(steps_of(left))
            has_measured += 1 if lowest_by(checkpoints, "loss")["step"] in steps else 0
            has_real += 1 if lowest_by(checkpoints, "real")["step"] in steps else 0
            gap += lowest_by(left, "real")["real"] - lowest_by(checkpoints, "real")["real"]
            most_ever = max(most_ever, most)
        return has_measured, has_real, round(gap / len(self.runs), 4), most_ever

    def test_the_simulated_runs_turn_between_evaluations_5_and_16(self):
        self.assertEqual((len(self.runs), {len(checkpoints) for checkpoints in self.runs}), (1000, {20}))
        turns = [lowest_by(checkpoints, "real")["step"] // SIMULATED["every"] for checkpoints in self.runs]
        self.assertEqual((min(turns), max(turns), round(sum(turns) / len(turns), 2)), (5, 16, 10.69))
        self.assertEqual(sum(1 for turn in turns if turn >= 18), 0, "in no run is the real loss lowest at one of the last three evaluations")
        seen = [lowest_by(checkpoints, "loss")["step"] // SIMULATED["every"] for checkpoints in self.runs]
        self.assertEqual(sum(1 for one, other in zip(turns, seen) if one == other), 447, "the measured loss is lowest at the evaluation where the real one is, in fewer than half of the runs")
        above = [checkpoints[-1]["real"] - lowest_by(checkpoints, "real")["real"] for checkpoints in self.runs]
        self.assertEqual(round(sum(above) / len(above), 4), 0.2422, "how far the last checkpoint of a run is above its best one, in real loss")

    def test_as_shipped_the_best_checkpoint_is_on_disk_at_the_end_of_7_of_1000_runs(self):
        self.assertEqual(self.measured(kept_shipped, 3), (7, 0, 0.1849, 3))

    def test_with_the_rule_it_is_on_disk_at_the_end_of_every_run(self):
        self.assertEqual(self.measured(kept, 3), (1000, 838, 0.0012, 4))

    def test_with_room_for_one_the_truly_best_checkpoint_is_kept_in_447_runs(self):
        self.assertEqual(self.measured(kept, 1), (1000, 447, 0.0072, 2))
        self.assertEqual(self.measured(kept, 2), (1000, 678, 0.0027, 3), "two best and the latest: the three files that shipped had")
        self.assertEqual(self.measured(kept, 5), (1000, 968, 0.0001, 6))

    def test_more_of_the_latest_checkpoints_do_not_help(self):
        self.assertEqual(self.measured(kept_shipped, 4), (19, 0, 0.1568, 4), "the four latest: the disk that the rule uses")
        self.assertEqual(self.measured(kept_shipped, 10), (512, 510, 0.0313, 10), "half of a run on disk, and the best checkpoint is there half of the time")

    def test_the_two_rules_part_between_the_sixth_and_the_eighteenth_save(self):
        parted = []
        for checkpoints in self.runs:
            old, new = run(checkpoints, 3, kept_shipped), run(checkpoints, 3, kept)
            self.assertEqual(old[:3], new[:3], "with three files or fewer, nothing is deleted either way")
            parted.append(next(place + 1 for place in range(len(checkpoints)) if old[place] != new[place]))
        self.assertEqual((min(parted), max(parted)), (6, 18))

    def test_the_ten_checkpoints_of_the_lesson_in_numbers(self):
        old, new = run(CHECKPOINTS, KEEP, kept_shipped), run(CHECKPOINTS, KEEP, kept)
        self.assertEqual([len(steps) for steps in old], [1, 2, 3, 3, 3, 3, 3, 3, 3, 3])
        self.assertEqual([len(steps) for steps in new], [1, 2, 3, 3, 3, 3, 4, 4, 4, 4])
        self.assertEqual(next(place + 1 for place in range(10) if old[place] != new[place]), 7)
        self.assertEqual((old[-1], new[-1]), ([8000, 9000, 10000], [4000, 5000, 6000, 10000]))


if __name__ == "__main__":
    unittest.main()
