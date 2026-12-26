"""Seeded property checks, and the measurement of what shipped.

The properties compare the split by time with one made another way, on random
tickets with several on a day. The measurements use a simulated history of
tickets (lesson_support.simulated_tickets) in which one ticket in four
belongs to a burst that lasts a few days, and a router that looks phrases up:
it is trained and graded with the lesson's own functions, and then asked
about the thirty days after. The numbers on the lesson page are the ones
pinned here."""
import random
import unittest

from lesson_support import HISTORY, day, ids_of, lookup_router, random_tickets, right, simulated_tickets, split_another_way, with_a_new_phrase
from time_split import practice_answer
from time_split.solution import CUTOFF, SEED, SHARE, TICKETS, from_the_past, never_seen, split_by_time, split_shipped


class Properties(unittest.TestCase):
    def test_random_tickets_are_split_as_another_way_splits_them(self):
        rng = random.Random(5211)
        runs = from_the_past_as_shipped = day_on_both_sides = 0
        for _ in range(2000):
            tickets = random_tickets(rng)
            days = sorted({ticket["day"] for ticket in tickets})
            if len(days) < 2:
                continue
            cutoff = rng.choice(days[1:])
            train, evaluation = split_by_time(tickets, cutoff)
            other = split_another_way(tickets, cutoff)
            self.assertEqual((ids_of(train), ids_of(evaluation)), (ids_of(other[0]), ids_of(other[1])))
            self.assertEqual(sorted(ids_of(train) + ids_of(evaluation)), sorted(ids_of(tickets)), "every ticket is on one side")
            self.assertEqual(from_the_past(train, evaluation), 0)
            self.assertFalse({ticket["day"] for ticket in train} & {ticket["day"] for ticket in evaluation}, "no day is on both sides")
            runs += 1
            old_train, old_evaluation = split_shipped(tickets, 0.75, rng.randint(0, 999))
            from_the_past_as_shipped += 1 if from_the_past(old_train, old_evaluation) > 0 else 0
            day_on_both_sides += 1 if {ticket["day"] for ticket in old_train} & {ticket["day"] for ticket in old_evaluation} else 0
        self.assertEqual((runs, from_the_past_as_shipped, day_on_both_sides), (1996, 1886, 1545),
                         "runs with two days or more, and of those the ones in which the shuffle grades on the past, and cuts a day in two")

    def test_the_practice_answer_starts_evaluation_on_the_day_of_the_ticket_after_the_share(self):
        rng = random.Random(5212)
        checked = fewer = refused = 0
        for _ in range(2000):
            tickets = random_tickets(rng)
            share = rng.choice([0.5, 0.6, 0.7, 0.75, 0.8, 0.9])
            ordered = sorted(tickets, key=lambda ticket: (ticket["day"], ticket["id"]))
            place = round(len(ordered) * share)
            if not 0 < place < len(ordered):
                refused += 1
                with self.assertRaises(ValueError):
                    practice_answer.cutoff_for(tickets, share)
                continue
            cutoff = practice_answer.cutoff_for(tickets, share)
            self.assertEqual(cutoff, ordered[place]["day"])
            if cutoff == ordered[0]["day"]:
                continue
            train, evaluation = split_by_time(tickets, cutoff)
            checked += 1
            self.assertLessEqual(len(train), place, "training never gets more than the share")
            self.assertIn(ordered[place]["id"], ids_of(evaluation))
            fewer += 1 if len(train) < place else 0
        self.assertEqual((checked, fewer, refused), (1954, 631, 44), "splits made, the ones in which a day that is not cut in two costs training a ticket, and shares that leave a side empty")


class WhatShipped(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tickets = simulated_tickets()
        cls.on_hand = [ticket for ticket in cls.tickets if ticket["day"] < day(HISTORY["on_hand"])]
        cls.after = [ticket for ticket in cls.tickets if ticket["day"] >= day(HISTORY["on_hand"])]

    def test_the_simulated_history_is_15000_tickets_of_which_one_in_four_belongs_to_a_burst(self):
        self.assertEqual((len(self.tickets), len(self.on_hand), len(self.after)), (15000, 12000, 3000))
        self.assertEqual((self.tickets[0]["day"], self.tickets[-1]["day"], day(96), day(120)), ("2026-01-05", "2026-06-03", "2026-04-11", "2026-05-05"))
        phrases = {ticket["phrase"] for ticket in self.tickets}
        self.assertEqual((len(phrases), sum(1 for phrase in phrases if phrase[0] == "b")), (178, 138), "forty phrases that are always there, and 138 bursts")
        self.assertEqual(sum(1 for ticket in self.tickets if ticket["phrase"][0] == "b"), 3809)

    def test_as_shipped_the_router_is_right_for_2280_of_2400_evaluation_tickets(self):
        train, evaluation = split_shipped(self.on_hand, 0.8, SEED)
        router = lookup_router(train)
        self.assertEqual((len(train), len(evaluation), right(router, evaluation)), (9600, 2400, 2280))
        self.assertEqual(from_the_past(train, evaluation), 2385, "nearly every evaluation ticket is older than the newest training ticket")
        self.assertEqual(with_a_new_phrase(train, evaluation), 0, "and not one has a phrase that training did not have")

    def test_by_time_it_is_right_for_1848_of_2400(self):
        train, evaluation = split_by_time(self.on_hand, day(96))
        router = lookup_router(train)
        self.assertEqual((len(train), len(evaluation), right(router, evaluation)), (9600, 2400, 1848))
        self.assertEqual((from_the_past(train, evaluation), with_a_new_phrase(train, evaluation)), (0, 492))

    def test_in_the_thirty_days_after_it_is_right_for_2315_of_3000(self):
        router = lookup_router(self.on_hand)
        self.assertEqual(right(router, self.after), 2315, "trained on everything on hand: 77.2 percent, where the shuffle had said 95.0 and the split by time 77.0")
        self.assertEqual(with_a_new_phrase(self.on_hand, self.after), 693)
        self.assertEqual([round(count / total, 3) for count, total in ((2280, 2400), (1848, 2400), (2315, 3000))], [0.95, 0.77, 0.772])

    def test_the_first_week_after_the_cutoff_is_the_easiest(self):
        train, evaluation = split_by_time(self.on_hand, day(96))
        router = lookup_router(train)
        first_week = [ticket for ticket in evaluation if ticket["day"] < day(103)]
        rest = [ticket for ticket in evaluation if ticket["day"] >= day(103)]
        self.assertEqual((right(router, first_week), len(first_week), right(router, rest), len(rest)), (573, 700, 1275, 1700),
                         "81.9 percent while the bursts that began before the cutoff are still going on, and 75.0 percent after")

    def test_no_seed_of_the_shuffle_tells_the_truth(self):
        promised = []
        for seed in (1, 2, 3, 5):
            train, evaluation = split_shipped(self.on_hand, 0.8, seed)
            promised.append(right(lookup_router(train), evaluation))
        self.assertEqual(promised, [2303, 2289, 2297, 2298], "between 95 and 96 percent of 2,400, whatever the seed")

    def test_the_practice_answer_finds_the_cutoff_of_the_measurement_from_a_share(self):
        self.assertEqual(practice_answer.cutoff_for(self.on_hand, 0.8), day(96))
        self.assertEqual([practice_answer.cutoff_for(self.on_hand, share) for share in (0.5, 0.75, 0.9)], ["2026-03-06", "2026-04-05", "2026-04-23"])

    def test_the_twenty_tickets_of_the_lesson_in_numbers(self):
        old_train, old_evaluation = split_shipped(TICKETS, SHARE, SEED)
        train, evaluation = split_by_time(TICKETS, CUTOFF)
        self.assertEqual((from_the_past(old_train, old_evaluation), len(old_evaluation), never_seen(old_train, old_evaluation)), (5, 5, []))
        self.assertEqual((from_the_past(train, evaluation), len(evaluation), never_seen(train, evaluation)), (0, 5, ["passkey"]))
        self.assertEqual(sum(1 for ticket in evaluation if ticket["topic"] == "passkey"), 3, "three of the five evaluation tickets are of the topic that training never saw")


if __name__ == "__main__":
    unittest.main()
