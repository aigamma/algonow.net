"""Property checks and measurements behind the lesson page.

Seeded random streams check what must always hold: a reservoir holds the
right number of items of the stream, costs one draw for every item after the
first k, and is exactly what an independent replay of those draws gives. Many
seeds check that no item is favored. The last group measures what shipped.
Everything is seeded, so every expectation here is stable."""
import random
import unittest
from collections import Counter

from lesson_support import Recording, random_stream, replay
from stream_sample import practice_answer
from stream_sample.solution import TICKETS, WANTED, first_lines, reservoir, stream


class Properties(unittest.TestCase):
    def test_a_reservoir_matches_a_replay_of_its_draws_on_seeded_random_streams(self):
        rng = random.Random(907)
        for _ in range(300):
            items = random_stream(rng)
            k = rng.randint(1, 10)
            recorder = Recording(rng.randint(0, 10 ** 6))
            sample = reservoir(iter(items), k, recorder)
            self.assertEqual(len(sample), min(k, len(items)))
            self.assertEqual(len(set(sample)), len(sample), "no item twice")
            self.assertTrue(all(item in items for item in sample))
            self.assertEqual([bound for bound, _ in recorder.draws], list(range(k + 1, len(items) + 1)), "one draw for every item after the first k")
            self.assertEqual(sample, replay(items, k, recorder.draws))

    def test_no_item_of_a_stream_of_twelve_is_favored_over_twenty_thousand_seeds(self):
        counts = [0] * 12
        for seed in range(20000):
            for item in reservoir(iter(range(12)), 3, random.Random(seed)):
                counts[item] += 1
        self.assertEqual((sum(counts), min(counts), max(counts)), (60000, 4893, 5129), "5,000 is one in four")
        spread = sum((count - 5000) ** 2 / 5000 for count in counts)
        self.assertEqual(round(spread, 2), 14.65, "far below what a favored item would give")

    def test_the_length_of_the_stream_is_never_asked_for(self):
        def endless_until(limit):
            number = 0
            while number < limit:
                yield number
                number += 1

        self.assertEqual(len(reservoir(endless_until(1000), 7, random.Random(1))), 7)
        self.assertEqual(sorted(reservoir(endless_until(4), 7, random.Random(1))), [0, 1, 2, 3])

    def test_a_reservoir_for_each_label_holds_what_that_label_has_on_seeded_random_streams(self):
        rng = random.Random(911)
        for _ in range(300):
            items = random_stream(rng)
            k = rng.randint(1, 4)
            count = Counter(label for _, _, label in items)
            samples = practice_answer.reservoir_by_label(iter(items), k, random.Random(rng.randint(0, 10 ** 6)))
            self.assertEqual(sorted(samples), sorted(count), "every label of the stream, and no other")
            for label, sample in samples.items():
                self.assertEqual(len(sample), min(k, count[label]))
                self.assertEqual(len(set(sample)), len(sample))
                self.assertTrue(all(item[2] == label and item in items for item in sample))


class WhatShipped(unittest.TestCase):
    """The evaluation that separates the two samples, on the lesson's own stream."""

    def test_what_shipped_takes_the_same_five_tickets_every_time_all_from_before_four(self):
        shipped = first_lines(stream(TICKETS), WANTED)
        self.assertEqual([ticket[0] for ticket in shipped], ["t01", "t02", "t03", "t04", "t05"])
        self.assertEqual(max(hour for _, hour, _ in shipped), 3)
        self.assertEqual(sum(1 for _, hour, _ in TICKETS if hour > 3), 15, "fifteen tickets it can never choose")

    def test_the_reservoir_sees_the_afternoon_in_nearly_every_sample(self):
        afternoon = 0
        for seed in range(10000):
            sample = reservoir(stream(TICKETS), WANTED, random.Random(seed))
            afternoon += any(hour >= 12 for _, hour, _ in sample)
        self.assertEqual(afternoon, 9668, "9,668 of 10,000 samples hold a ticket from noon on; what shipped holds none")

    def test_every_ticket_is_chosen_about_one_time_in_four(self):
        chosen = Counter()
        for seed in range(10000):
            chosen.update(ticket[0] for ticket in reservoir(stream(TICKETS), WANTED, random.Random(seed)))
        self.assertEqual((len(chosen), min(chosen.values()), max(chosen.values())), (20, 2425, 2597))
        self.assertEqual(chosen["t01"], 2451, "the first ticket is no more likely than any other")
        self.assertEqual(chosen["t20"], 2455, "and neither is the last")

    def test_a_single_reservoir_misses_a_rare_label_more_often_than_not(self):
        missed = by_label = 0
        for seed in range(10000):
            labels = {label for _, _, label in reservoir(stream(TICKETS), 8, random.Random(seed))}
            missed += len(labels) < 4
            by_label += len(practice_answer.reservoir_by_label(stream(TICKETS), 2, random.Random(seed))) < 4
        self.assertEqual((missed, by_label), (6044, 0), "8 tickets drawn evenly miss a label in 6,044 of 10,000 samples; 2 for each label never do")


if __name__ == "__main__":
    unittest.main()
