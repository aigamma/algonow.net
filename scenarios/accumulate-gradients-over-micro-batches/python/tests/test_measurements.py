"""Property checks and measurements behind the lesson page.

Seeded random examples and packings compare every update with a replay over
exact fractions, check that accumulating equals training on the large batch
for any equal packing, and that no example is ever dropped; the last group
measures the loop that shipped against the accumulated one on the lesson's own
ten examples. The random inputs are reproducible, so every expectation here
is stable."""
import random
import unittest

from gradient_accumulation import practice_answer
from gradient_accumulation.solution import ACCUMULATE, LEARNING_RATE, MICRO_BATCHES, shipped_epoch, train_epoch
from lesson_support import exact_run, groups_by_count, groups_by_examples, pack, random_examples, random_sizes

RATE = 0.02     # small enough that every seeded run stays bounded


class Properties(unittest.TestCase):
    def test_updates_match_the_exact_replay_on_seeded_random_packings(self):
        rng = random.Random(5)
        for _ in range(200):
            examples = random_examples(rng, rng.randint(1, 24))
            batches = pack(examples, random_sizes(rng, len(examples)))
            accumulate = rng.randint(1, 6)
            start = rng.choice([0.0, 1.0, 2.5])
            weight, updates = train_epoch(start, batches, RATE, accumulate)
            exact_weight, exact = exact_run(start, batches, RATE, groups_by_count(batches, accumulate))
            self.assertEqual([(u["step"], u["examples"]) for u in updates], [(u["step"], u["examples"]) for u in exact])
            for got, want in zip(updates, exact, strict=True):
                self.assertAlmostEqual(got["gradient"], float(want["gradient"]), places=10)
                self.assertAlmostEqual(got["weight"], float(want["weight"]), places=10)
            self.assertAlmostEqual(weight, float(exact_weight), places=10)
            self.assertEqual(sum(update["examples"] for update in updates), len(examples), "every example is in exactly one update")

    def test_accumulating_equals_the_large_batch_for_any_equal_packing(self):
        rng = random.Random(11)
        for _ in range(200):
            micro = rng.randint(1, 4)
            accumulate = rng.randint(1, 5)
            examples = random_examples(rng, micro * rng.randint(1, 12) + rng.randint(0, micro - 1))
            sizes = [micro] * (len(examples) // micro) + ([len(examples) % micro] if len(examples) % micro else [])
            small = pack(examples, sizes)
            large_size = micro * accumulate
            large_sizes = [large_size] * (len(examples) // large_size) + ([len(examples) % large_size] if len(examples) % large_size else [])
            large = pack(examples, large_sizes)
            accumulated, updates = train_epoch(0.0, small, RATE, accumulate)
            direct, direct_updates = train_epoch(0.0, large, RATE, 1)
            self.assertEqual(len(updates), len(direct_updates))
            self.assertAlmostEqual(accumulated, direct, places=12)

    def test_the_practice_answer_matches_the_exact_replay_and_drops_nothing(self):
        rng = random.Random(23)
        for _ in range(200):
            examples = random_examples(rng, rng.randint(1, 24))
            batches = pack(examples, random_sizes(rng, len(examples)))
            target = rng.randint(1, 9)
            weight, updates = practice_answer.train_epoch(0.0, batches, RATE, target)
            exact_weight, exact = exact_run(0.0, batches, RATE, groups_by_examples(batches, target))
            self.assertEqual([(u["step"], u["examples"]) for u in updates], [(u["step"], u["examples"]) for u in exact])
            self.assertAlmostEqual(weight, float(exact_weight), places=10)
            self.assertEqual(sum(update["examples"] for update in updates), len(examples))
            for update in updates[:-1]:
                self.assertGreaterEqual(update["examples"], target, "only the last update may be built from fewer examples")
                self.assertLess(update["examples"], target + 4, "and none waits longer than one micro-batch past the target")


class TheLoopThatShipped(unittest.TestCase):
    """The evaluation that separates the two loops, on the lesson's own ten
    examples at the lesson's learning rate."""

    def three_epochs(self, epoch, batches=MICRO_BATCHES):
        weight, weights = 0.0, []
        for _ in range(3):
            weight, updates = epoch(weight, batches, LEARNING_RATE, ACCUMULATE)
            weights.extend(update["weight"] for update in updates)
        return weights

    def test_its_first_step_is_four_times_too_large(self):
        _, ours = train_epoch(0.0, MICRO_BATCHES, LEARNING_RATE, ACCUMULATE)
        _, theirs = shipped_epoch(0.0, MICRO_BATCHES, LEARNING_RATE, ACCUMULATE)
        self.assertAlmostEqual(ours[0]["weight"], 1.9125, places=12)
        self.assertAlmostEqual(theirs[0]["weight"], 7.65, places=12)
        self.assertAlmostEqual(theirs[0]["weight"] / ours[0]["weight"], ACCUMULATE, places=12)

    def test_it_never_uses_the_last_micro_batch(self):
        changed = MICRO_BATCHES[:4] + [[(3, 30), (3, 30)]]
        self.assertEqual(shipped_epoch(0.0, changed, LEARNING_RATE, ACCUMULATE), shipped_epoch(0.0, MICRO_BATCHES, LEARNING_RATE, ACCUMULATE),
                         "replacing the fifth micro-batch changes nothing")
        self.assertNotEqual(train_epoch(0.0, changed, LEARNING_RATE, ACCUMULATE)[0], train_epoch(0.0, MICRO_BATCHES, LEARNING_RATE, ACCUMULATE)[0])
        self.assertEqual(len(shipped_epoch(0.0, MICRO_BATCHES, LEARNING_RATE, ACCUMULATE)[1]), 1, "one update an epoch")
        self.assertEqual(len(train_epoch(0.0, MICRO_BATCHES, LEARNING_RATE, ACCUMULATE)[1]), 2, "against two")

    def test_over_three_epochs_it_swings_further_out_while_the_accumulated_loop_settles(self):
        shipped = self.three_epochs(shipped_epoch)
        self.assertEqual([round(weight, 4) for weight in shipped], [7.65, -3.6338, 13.0098])
        distances = [abs(weight - 3.0) for weight in shipped]
        self.assertEqual(distances, sorted(distances), "each update lands further from 3 than the one before")
        self.assertEqual([round(distance, 2) for distance in distances], [4.65, 6.63, 10.01])
        accumulated = self.three_epochs(train_epoch)
        self.assertEqual(round(accumulated[-1], 4), 3.0049)
        self.assertLess(abs(accumulated[-1] - 117 / 38), 0.08, "within 0.08 of the least squares weight for the ten examples")
        self.assertLess(max(abs(weight - 3.0) for weight in accumulated[2:]), 0.21, "from the second epoch on it stays near 3")

    def test_a_learning_rate_four_times_smaller_would_have_hidden_the_first_bug_only(self):
        """With the rate divided by four the shipped loop's full steps are the
        right size, and it still never sees the last micro-batch."""
        weight, updates = shipped_epoch(0.0, MICRO_BATCHES, LEARNING_RATE / ACCUMULATE, ACCUMULATE)
        self.assertAlmostEqual(updates[0]["weight"], 1.9125, places=12)
        self.assertEqual(len(updates), 1)

    def test_packing_decides_how_many_examples_stand_behind_an_update(self):
        ragged = practice_answer.RAGGED
        by_count = lambda accumulate: [update["examples"] for update in train_epoch(0.0, ragged, LEARNING_RATE, accumulate)[1]]
        self.assertEqual(by_count(4), [8, 2])
        self.assertEqual(by_count(2), [5, 3, 2])
        by_examples = [update["examples"] for update in practice_answer.train_epoch(0.0, ragged, LEARNING_RATE, 4)[1]]
        self.assertEqual(by_examples, [5, 5])


if __name__ == "__main__":
    unittest.main()
