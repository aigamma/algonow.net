"""Seeded property checks, and the measurement of what shipped.

The properties compare the lesson's functions with the same means found
another way (lesson_support.py) on thousands of seeded random examples. The
measurement runs both ways of averaging on 1,000 simulated evaluation sets
in which short examples have the higher loss, and pins what the lesson page
reports."""
import math
import random
import unittest

from lesson_support import SIMULATION, mean_of_examples, random_examples, simulated_sets, token_by_token
from token_mean_loss import practice_answer
from token_mean_loss.solution import EXAMPLES, SIZES, batched, loss_by_tokens, loss_shipped


def mean(values):
    return math.fsum(values) / len(values)


class Properties(unittest.TestCase):
    def test_random_batches_have_the_mean_that_token_by_token_gives(self):
        rng = random.Random(5702)
        moved = 0
        for _ in range(3_000):
            examples = random_examples(rng)
            size = rng.randint(1, 6)
            batches = batched(examples, size)
            self.assertAlmostEqual(loss_by_tokens(batches), token_by_token(examples), places=9, msg=(examples, size))
            self.assertEqual(sum(tokens for tokens, loss in batches), sum(tokens for tokens, loss in examples), "no token is lost or counted twice")
            self.assertEqual(len(batches), math.ceil(len(examples) / size))
            moved += abs(loss_shipped(batches) - token_by_token(examples)) > 1e-9
        self.assertEqual(moved, 2_110, "what shipped differs from the mean of a token in seven sets of ten")

    def test_what_shipped_equals_the_rule_when_every_batch_has_the_same_tokens(self):
        rng = random.Random(5703)
        for _ in range(2_000):
            tokens = rng.choice([1, 8, 64, 512])
            batches = [(tokens, rng.choice([0.4, 1.0, 1.5, 2.25, 3.0])) for _ in range(rng.randint(1, 9))]
            self.assertAlmostEqual(loss_shipped(batches), loss_by_tokens(batches), places=9)

    def test_both_means_lie_between_the_lowest_and_the_highest_loss(self):
        rng = random.Random(5704)
        for _ in range(3_000):
            examples = random_examples(rng)
            batches = batched(examples, rng.randint(1, 6))
            lowest, highest = min(loss for tokens, loss in examples), max(loss for tokens, loss in examples)
            for value in (loss_shipped(batches), loss_by_tokens(batches)):
                self.assertTrue(lowest - 1e-9 <= value <= highest + 1e-9, (examples, value))

    def test_the_practice_answer_is_the_exponential_of_the_mean_of_a_token(self):
        rng = random.Random(5705)
        above = 0
        for _ in range(3_000):
            examples = random_examples(rng)
            batches = practice_answer.batched(examples, rng.randint(1, 6))
            self.assertAlmostEqual(practice_answer.perplexity(batches), math.exp(token_by_token(examples)), places=7, msg=examples)
            above += practice_answer.perplexity_shipped(batches) > practice_answer.perplexity(batches) + 1e-9
        self.assertEqual(above, 1_466)
        for _ in range(2_000):
            tokens = rng.choice([1, 8, 64])
            equal = [(tokens, rng.choice([0.4, 1.0, 1.5, 2.25, 3.0])) for _ in range(rng.randint(1, 9))]
            self.assertGreaterEqual(practice_answer.perplexity_shipped(equal) + 1e-9, practice_answer.perplexity(equal), "a mean of exponentials is never under the exponential of the mean")


class Measurement(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sets = simulated_sets()
        cls.true = [token_by_token(examples) for examples in cls.sets]

    def gaps(self, size, sets=None):
        sets = self.sets if sets is None else sets
        return [loss_shipped(batched(examples, size)) - true for examples, true in zip(sets, self.true)]

    def test_the_simulated_sets_are_1_000_of_200_examples_sorted_by_length(self):
        self.assertEqual(SIMULATION, {"seed": 5701, "sets": 1_000, "examples": 200})
        self.assertEqual([len(self.sets), {len(examples) for examples in self.sets}], [1_000, {200}])
        self.assertTrue(all(examples == sorted(examples) for examples in self.sets), "a loader that sorts by length: shortest first")
        tokens = [sum(count for count, loss in examples) for examples in self.sets]
        self.assertEqual([round(mean(tokens), 1), min(min(count for count, loss in examples) for examples in self.sets), max(max(count for count, loss in examples) for examples in self.sets)], [20_898.8, 4, 512])
        self.assertEqual([round(mean(self.true), 4), round(min(self.true), 4), round(max(self.true), 4)], [1.7084, 1.6396, 1.783])
        self.assertEqual(round(mean([mean_of_examples(examples) for examples in self.sets]), 4), 2.1634, "the mean over examples is another number altogether")
        self.assertEqual(self.sets, simulated_sets(), "the same seed gives the same sets")

    def test_with_a_loader_that_sorts_by_length_what_shipped_is_too_high_in_every_set(self):
        table = []
        for size in (8, 16, 32, 64, 200):
            gaps = self.gaps(size)
            table.append((size, round(mean(gaps), 4), round(min(gaps), 4), round(max(gaps), 4), sum(1 for gap in gaps if gap > 1e-9)))
        self.assertEqual(table, [(8, 0.452, 0.3574, 0.5527, 1_000), (16, 0.4278, 0.3374, 0.5229, 1_000), (32, 0.3802, 0.297, 0.4659, 1_000), (64, 0.2881, 0.2117, 0.3669, 1_000), (200, 0.0, 0.0, 0.0, 0)])
        self.assertEqual(round(100 * 0.3802 / 1.7084, 1), 22.3, "with batches of 32 the loss is reported 22 percent too high")

    def test_the_rule_gives_the_same_loss_for_every_batch_size(self):
        worst = 0.0
        for size in (1, 8, 16, 32, 64, 200):
            for examples, true in zip(self.sets, self.true):
                worst = max(worst, abs(loss_by_tokens(batched(examples, size)) - true))
        self.assertLess(worst, 1e-12)

    def test_with_a_shuffled_loader_the_gap_is_smaller_and_still_there(self):
        rng = random.Random(5702)
        table = []
        for size in (8, 32):
            mixed = []
            for examples in self.sets:
                one = list(examples)
                rng.shuffle(one)
                mixed.append(one)
            gaps = self.gaps(size, mixed)
            table.append((size, round(mean(gaps), 4), round(max(abs(gap) for gap in gaps), 4), sum(1 for gap in gaps if gap > 0)))
        self.assertEqual(table, [(8, 0.0383, 0.1003, 1_000), (32, 0.0109, 0.1471, 743)])

    def test_a_better_checkpoint_looks_worse_when_its_batches_are_smaller(self):
        other_size = same_size = by_tokens = 0
        for examples in self.sets:
            better = [(count, round(loss - 0.03, 4)) for count, loss in examples]
            self.assertLess(token_by_token(better), token_by_token(examples))
            other_size += loss_shipped(batched(better, 8)) > loss_shipped(batched(examples, 32))
            same_size += loss_shipped(batched(better, 32)) > loss_shipped(batched(examples, 32))
            by_tokens += loss_by_tokens(batched(better, 8)) > loss_by_tokens(batched(examples, 32))
        self.assertEqual([other_size, same_size, by_tokens], [1_000, 0, 0], "better by 0.03 on every token, and worse on the report in every set")

    def test_perplexity_as_shipped_is_far_above_the_exponential_of_the_mean_loss(self):
        table = []
        for size in (8, 32):
            old = [practice_answer.perplexity_shipped(batched(examples, size)) for examples in self.sets]
            new = [practice_answer.perplexity(batched(examples, size)) for examples in self.sets]
            table.append((size, round(mean(old), 3), round(mean(new), 3), sum(1 for one, other in zip(old, new) if one > other)))
        self.assertEqual(table, [(8, 9.831, 5.522, 1_000), (32, 9.154, 5.522, 1_000)])

    def test_the_ten_examples_of_the_lesson_in_numbers(self):
        tokens = sum(count for count, loss in EXAMPLES)
        self.assertEqual([tokens, round(loss_by_tokens(EXAMPLES), 4), round(mean_of_examples(EXAMPLES), 4)], [650, 2.0334, 2.43])
        self.assertEqual([round(loss_shipped(batched(EXAMPLES, size)), 4) for size in SIZES], [2.43, 2.2943, 2.0334])
        self.assertEqual(sum(count for count, loss in EXAMPLES[-2:]), 380, "the two longest examples hold 380 of the 650 tokens")
        self.assertEqual(round(100 * 380 / 650), 58)
        self.assertEqual([round(practice_answer.perplexity_shipped(batched(EXAMPLES, 4)), 2), round(practice_answer.perplexity(EXAMPLES), 2)], [10.9, 7.64])


if __name__ == "__main__":
    unittest.main()
