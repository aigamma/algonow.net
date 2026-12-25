"""Property checks and measurements behind the lesson page.

Seeded random sets of lengths check what must always hold: every example
lands in exactly one batch, the padding count agrees with rows that are
really padded, the sorted batches pad the least of all splits when the batch
size divides the count, and the bucketed batches of the practice variation
sit between the full sort and a plain shuffle. The last group measures what
shipped. Everything is seeded, so every expectation here is stable."""
import random
import unittest

from lesson_support import flatten, least_padding, padded_rows, random_lengths
from length_batches import practice_answer
from length_batches.solution import BATCH_SIZE, LENGTHS, batches_by_length, batches_in_file_order, cut, padding_report, width_of


def shuffled(count, seed):
    order = list(range(count))
    random.Random(seed).shuffle(order)
    return order


class Properties(unittest.TestCase):
    def test_every_example_is_batched_once_and_the_counts_agree_on_seeded_random_sets(self):
        rng = random.Random(211)
        leftover = 0
        for _ in range(300):
            lengths = random_lengths(rng, rng.randint(1, 40))
            size = rng.randint(1, 8)
            for batches in (batches_in_file_order(lengths, size), batches_by_length(lengths, size)):
                self.assertEqual(sorted(flatten(batches)), list(range(len(lengths))))
                self.assertTrue(all(len(batch) == size for batch in batches[:-1]) and 1 <= len(batches[-1]) <= size)
                report = padding_report(batches, lengths)
                self.assertEqual(report, padded_rows(batches, lengths))
                self.assertEqual(report[1], sum(lengths), "the real tokens are the same however they are batched")
            leftover += len(lengths) % size != 0
        self.assertEqual(leftover, 196, "196 of these 300 sets end in a short batch")

    def test_sorted_batches_pad_the_least_of_all_splits_when_the_size_divides_the_count(self):
        rng = random.Random(223)
        better = 0
        for _ in range(300):
            size = rng.randint(1, 3)
            lengths = [rng.randint(1, 12) for _ in range(size * rng.randint(1, 3))]
            least, _ = least_padding(lengths, size)
            self.assertEqual(padding_report(batches_by_length(lengths, size), lengths)[2], least, (lengths, size))
            better += padding_report(batches_in_file_order(lengths, size), lengths)[2] > least
        self.assertEqual(better, 109, "in 109 of these 300 small sets file order pads more than the least")

    def test_the_order_of_the_file_does_not_change_what_the_sorted_batches_pad(self):
        rng = random.Random(227)
        for _ in range(300):
            lengths = random_lengths(rng, rng.randint(1, 40))
            size = rng.randint(1, 8)
            moved = lengths[:]
            rng.shuffle(moved)
            batches = batches_by_length(moved, size)
            self.assertEqual(padding_report(batches, moved), padding_report(batches_by_length(lengths, size), lengths))
            widths = [width_of(batch, moved) for batch in batches]
            self.assertEqual(widths, sorted(widths), "the batches get wider, never narrower")

    def test_bucketed_batches_sit_between_the_full_sort_and_a_plain_shuffle(self):
        rng = random.Random(229)
        for _ in range(300):
            size = rng.randint(1, 6)
            count = size * rng.randint(1, 8)
            lengths = random_lengths(rng, count)
            per_bucket, seed = rng.randint(1, 4), rng.randint(0, 10 ** 6)
            batches = practice_answer.batches_in_buckets(lengths, size, per_bucket, seed)
            self.assertEqual(sorted(flatten(batches)), list(range(count)))
            self.assertTrue(all(len(batch) == size for batch in batches))
            full = padding_report(batches_by_length(lengths, size), lengths)[2]
            plain = padding_report(cut(shuffled(count, seed), size), lengths)[2]
            self.assertTrue(full <= padding_report(batches, lengths)[2] <= plain, (lengths, size, per_bucket, seed))


class WhatShipped(unittest.TestCase):
    """The evaluation that separates the two ways of batching, on the lesson's own twelve examples and beyond."""

    def test_in_file_order_256_of_596_positions_are_padding(self):
        positions, real, padding = padding_report(batches_in_file_order(LENGTHS, BATCH_SIZE), LENGTHS)
        self.assertEqual((positions, real, padding), (596, 340, 256))
        self.assertEqual(f"{100 * padding / positions:.1f}", "43.0")

    def test_every_batch_in_file_order_mixes_a_short_example_with_a_long_one(self):
        for batch in batches_in_file_order(LENGTHS, BATCH_SIZE):
            lengths = [LENGTHS[index] for index in batch]
            self.assertLessEqual(min(lengths), 11)
            self.assertGreaterEqual(max(lengths), 48)

    def test_sorted_first_the_same_tokens_take_212_fewer_positions(self):
        positions, real, padding = padding_report(batches_by_length(LENGTHS, BATCH_SIZE), LENGTHS)
        self.assertEqual((positions, real, padding), (384, 340, 44))
        self.assertEqual(f"{100 * padding / positions:.1f}", "11.5")
        self.assertEqual(596 - positions, 212)

    def test_a_shuffle_alone_does_not_fix_the_padding(self):
        padding = [padding_report(cut(shuffled(12, seed), BATCH_SIZE), LENGTHS)[2] for seed in range(1000)]
        self.assertEqual((min(padding), max(padding)), (52, 256), "over a thousand seeds, never under 52, and never worse than file order")
        self.assertEqual(round(sum(padding) / 1000, 1), 218.2)

    def test_bucketed_batches_over_a_thousand_seeds(self):
        batches = [practice_answer.batches_in_buckets(LENGTHS, BATCH_SIZE, 2, seed) for seed in range(1000)]
        padding = [padding_report(each, LENGTHS)[2] for each in batches]
        self.assertEqual((min(padding), max(padding)), (44, 184))
        self.assertEqual(round(sum(padding) / 1000, 1), 136.8)
        self.assertEqual(len({str(each) for each in batches}), 431, "the batches change with the seed: 431 arrangements in a thousand seeds")

    def test_on_larger_seeded_sets_sorting_halves_the_positions(self):
        rng = random.Random(233)
        positions = {"file order": 0, "sorted": 0}
        padding = {"file order": 0, "sorted": 0}
        for _ in range(300):
            lengths = random_lengths(rng, 64)
            for name, batches in (("file order", batches_in_file_order(lengths, 8)), ("sorted", batches_by_length(lengths, 8))):
                report = padding_report(batches, lengths)
                positions[name] += report[0]
                padding[name] += report[2]
        self.assertEqual(round(100 * padding["file order"] / positions["file order"], 1), 60.3)
        self.assertEqual(round(100 * padding["sorted"] / positions["sorted"], 1), 23.1)
        self.assertEqual(round(100 * positions["sorted"] / positions["file order"], 1), 51.6)

    def test_with_a_leftover_batch_sorting_is_now_and_then_worse_than_file_order(self):
        rng = random.Random(239)
        worse = 0
        for _ in range(300):
            size = rng.randint(2, 8)
            count = rng.randint(size + 1, 40)
            while count % size == 0:
                count += 1
            lengths = random_lengths(rng, count)
            in_order = padding_report(batches_in_file_order(lengths, size), lengths)[2]
            worse += padding_report(batches_by_length(lengths, size), lengths)[2] > in_order
        self.assertEqual(worse, 3, "3 of 300 seeded sets with a leftover batch")


if __name__ == "__main__":
    unittest.main()
