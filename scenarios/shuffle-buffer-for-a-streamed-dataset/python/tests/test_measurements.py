"""Seeded property checks of the worked example, and the measurement of what
shipped: three files of a thousand tickets, one label in each, cut into
batches of 32, read in order, through buffers of four sizes, and in turn.
Every number the lesson page quotes about them is pinned here, over twenty
seeds."""
import collections
import random
import unittest

from lesson_support import LARGE, Recording, counting, first_batch_with, in_turn, large_files, replayed
from shuffle_buffer import practice_answer
from shuffle_buffer.solution import BATCH, BUFFER, FILES, batches, in_order, labels_of, shuffled, single_label_batches


def three_label_batches(stream, size):
    return sum(1 for batch in batches(stream, size) if len(labels_of(batch)) == 3)


class Properties(unittest.TestCase):
    def test_random_streams_come_out_complete_and_never_more_than_size_minus_one_places_early(self):
        rng = random.Random(4001)
        moved_any = 0
        for _ in range(600):
            items = list(range(rng.randint(0, 40)))
            size = rng.randint(1, 50)
            pulled = [0]
            received = 0
            mixed = []
            for item in shuffled(counting(items, pulled), size, random.Random(rng.randrange(10 ** 6))):
                received += 1
                mixed.append(item)
                self.assertLessEqual(pulled[0] - received, size, "the buffer never holds more than its size")
            self.assertEqual(sorted(mixed), items)
            for place, item in enumerate(mixed):
                self.assertGreaterEqual(place, item - (size - 1), (items, size))
            moved_any += mixed != items
        self.assertGreater(moved_any, 500)

    def test_random_streams_equal_their_draws_replayed_another_way(self):
        rng = random.Random(4002)
        for _ in range(600):
            items = [f"t{number}" for number in range(rng.randint(0, 40))]
            size = rng.randint(1, 50)
            seed = rng.randrange(10 ** 6)
            recording = Recording(seed)
            mixed = list(shuffled(items, size, recording))
            self.assertEqual(mixed, list(shuffled(items, size, random.Random(seed))))
            self.assertEqual(mixed, replayed(items, size, recording.spots, recording.order))
            self.assertEqual(len(recording.spots), max(0, len(items) - size))

    def test_every_ticket_within_reach_is_equally_likely_to_come_first(self):
        whole = collections.Counter(next(shuffled(list("abcdef"), 6, random.Random(seed))) for seed in range(6000))
        self.assertEqual(sorted(whole), list("abcdef"))
        self.assertTrue(all(900 < count < 1100 for count in whole.values()), whole)
        part = collections.Counter(next(shuffled(list(range(10)), 3, random.Random(seed))) for seed in range(6000))
        self.assertEqual(sorted(part), [0, 1, 2], "and a ticket out of reach never does")
        self.assertTrue(all(1900 < count < 2100 for count in part.values()), part)

    def test_the_practice_answer_reads_random_files_in_turn(self):
        rng = random.Random(4003)
        for _ in range(600):
            files = [[f"f{index}-{number}" for number in range(rng.randint(0, 9))] for index in range(rng.randint(0, 6))]
            before = [list(file) for file in files]
            turn = list(practice_answer.interleaved(files))
            self.assertEqual(turn, in_turn(files))
            self.assertEqual(files, before)
            self.assertEqual(sorted(turn), sorted(ticket for file in files for ticket in file))

    def test_batches_of_random_streams_are_the_stream_cut_up(self):
        rng = random.Random(4004)
        for _ in range(300):
            items = list(range(rng.randint(0, 60)))
            size = rng.randint(1, 12)
            cut = list(batches(items, size))
            self.assertEqual([item for batch in cut for item in batch], items)
            self.assertTrue(all(len(batch) == size for batch in cut[:-1]) and all(0 < len(batch) <= size for batch in cut))
            self.assertEqual(len(cut), -(-len(items) // size))


class WhatShipped(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.files = large_files()
        cls.plain = list(in_order(cls.files))
        cls.size = LARGE["batch"]

    def measured(self, source, buffer):
        """Over the seeds: the batches with one label, the first batch with a
        refund ticket, and the batches with all three labels, each as its
        smallest and largest value."""
        single, first, three = [], [], []
        for seed in range(LARGE["seeds"]):
            mixed = list(shuffled(source(self.files), buffer, random.Random(seed)))
            self.assertEqual(sorted(mixed), sorted(self.plain))
            single.append(single_label_batches(mixed, self.size))
            first.append(first_batch_with("r", mixed, self.size, batches, labels_of))
            three.append(three_label_batches(mixed, self.size))
        return (min(single), max(single)), (min(first), max(first)), (min(three), max(three))

    def test_as_shipped_92_of_the_94_batches_hold_one_label(self):
        self.assertEqual((len(self.plain), len(list(batches(self.plain, self.size)))), (3000, 94))
        self.assertEqual(single_label_batches(self.plain, self.size), 92)
        self.assertEqual(first_batch_with("r", self.plain, self.size, batches, labels_of), 63)
        self.assertEqual(three_label_batches(self.plain, self.size), 0)

    def test_a_buffer_much_smaller_than_a_file_changes_almost_nothing(self):
        self.assertEqual(self.measured(in_order, 10), ((89, 92), (63, 63), (0, 0)))

    def test_a_buffer_of_a_tenth_of_a_file_still_leaves_two_thirds_of_the_batches_with_one_label(self):
        self.assertEqual(self.measured(in_order, 100), ((64, 71), (60, 61), (0, 1)))

    def test_a_buffer_as_large_as_a_file_mixes_each_file_with_the_next_only(self):
        self.assertEqual(self.measured(in_order, 1000), ((0, 2), (32, 34), (59, 63)))

    def test_a_buffer_as_large_as_the_dataset_is_a_full_shuffle(self):
        self.assertEqual(self.measured(in_order, 3000), ((0, 0), (1, 1), (94, 94)))

    def test_files_read_in_turn_need_only_a_small_buffer(self):
        self.assertEqual(self.measured(practice_answer.interleaved, 100), ((0, 0), (1, 1), (94, 94)))
        turn = list(practice_answer.interleaved(self.files))
        self.assertEqual((single_label_batches(turn, self.size), three_label_batches(turn, self.size)), (0, 94))
        self.assertEqual(turn[:6], ["b0", "o0", "r0", "b1", "o1", "r1"], "in turn alone the order is the same in every epoch, which is why the buffer stays")

    def test_the_lesson_example_over_a_thousand_seeds(self):
        counts = collections.Counter()
        for seed in range(1000):
            mixed = list(shuffled(in_order(FILES), BUFFER, random.Random(seed)))
            counts[single_label_batches(mixed, BATCH)] += 1
            self.assertNotIn("r", labels_of(mixed[:BATCH]), "the first batch never holds a refund ticket")
        self.assertEqual(dict(counts), {0: 825, 1: 168, 3: 7})


if __name__ == "__main__":
    unittest.main()
