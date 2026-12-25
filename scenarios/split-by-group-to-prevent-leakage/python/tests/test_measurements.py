"""Property checks and measurements behind the lesson page.

Seeded random ticket sets check what must always hold: the split by customer
equals an independent walk and never leaks, the split by row keeps every
ticket and holds out exactly the target, and the hash split of the practice
variation never moves a customer when others arrive. The last group measures
what shipped, with a lookup table that reads no ticket as the probe.
Everything is seeded, so every expectation here is stable."""
import random
import unittest
from collections import Counter

from lesson_support import ids, leak_count, lookup_table_score, random_tickets, shuffled, walk
from group_split import practice_answer
from group_split.solution import SEED, SHARE, TICKETS, customers_of, leaked, split_by_customer, split_by_row

SHARES = [0.1, 0.2, 0.25, 0.3, 0.5]
UNEVEN = [{"id": f"u{number:02d}", "customer": name, "label": "bug"} for number, name in enumerate("a a a a a b b b b c c c d d e e".split())]


def moved_customers(before, after):
    """How many customers of the first split are on another side in the second."""
    sides = practice_answer.sides
    return len(practice_answer.moved(sides(before[0], before[1]), sides(after[0], after[1])))


class Properties(unittest.TestCase):
    def test_the_split_by_customer_matches_an_independent_walk_on_seeded_random_sets(self):
        rng = random.Random(311)
        refused = exact = 0
        for _ in range(300):
            tickets = random_tickets(rng, rng.randint(2, 30))
            share, seed = rng.choice(SHARES), rng.randint(0, 10 ** 6)
            target = round(share * len(tickets))
            _, walked_train, walked_valid = walk(tickets, shuffled(sorted(customers_of(tickets)), seed), target)
            if not walked_train or not walked_valid:
                with self.assertRaises(ValueError):
                    split_by_customer(tickets, share, seed)
                refused += 1
                continue
            train, valid = split_by_customer(tickets, share, seed)
            self.assertEqual((ids(train), ids(valid)), (walked_train, walked_valid))
            self.assertEqual(leak_count(train, valid), 0)
            self.assertEqual(sorted(ids(train) + ids(valid)), sorted(ids(tickets)))
            self.assertLessEqual(len(valid), target)
            exact += len(valid) == target
        self.assertEqual((refused, exact), (9, 275), "9 sets are refused for an empty side, and 275 of the other 291 reach the target exactly")

    def test_the_split_by_row_keeps_every_ticket_and_holds_out_exactly_the_target(self):
        rng = random.Random(313)
        for _ in range(300):
            tickets = random_tickets(rng, rng.randint(2, 30))
            share, seed = rng.choice(SHARES), rng.randint(0, 10 ** 6)
            train, valid = split_by_row(tickets, share, seed)
            self.assertEqual(sorted(ids(train) + ids(valid)), sorted(ids(tickets)))
            self.assertEqual(len(valid), round(share * len(tickets)))
            self.assertEqual(len(leaked(train, valid)), leak_count(train, valid))

    def test_the_hash_split_never_leaks_and_never_moves_a_customer_when_others_arrive(self):
        rng = random.Random(317)
        for _ in range(300):
            tickets = random_tickets(rng, rng.randint(4, 30))
            new = [{"id": f"n{number}", "customer": f"new{rng.randint(0, 5)}", "label": "bug"} for number in range(rng.randint(1, 6))]
            before = practice_answer.split_by_hash(tickets, 0.25)
            after = practice_answer.split_by_hash(tickets + new, 0.25)
            self.assertEqual(moved_customers(before, after), 0)
            self.assertEqual((leak_count(*before), leak_count(*after)), (0, 0))
            self.assertEqual(sorted(ids(after[0]) + ids(after[1])), sorted(ids(tickets + new)))
            fewer = [ticket for ticket in tickets if ticket["customer"] != tickets[0]["customer"]]
            self.assertEqual(moved_customers(practice_answer.split_by_hash(fewer, 0.25), before), 0, "nor when a customer leaves")

    def test_the_order_of_the_file_never_changes_a_split_by_customer(self):
        rng = random.Random(319)
        for _ in range(300):
            tickets = random_tickets(rng, rng.randint(4, 30))
            seed = rng.randint(0, 10 ** 6)
            try:
                _, valid = split_by_customer(tickets, 0.25, seed)
            except ValueError:
                continue
            _, again = split_by_customer(shuffled(tickets, seed + 1), 0.25, seed)
            self.assertEqual(customers_of(again), customers_of(valid))


class WhatShipped(unittest.TestCase):
    """The evaluation that separates the two splits, on the lesson's own tickets and beyond."""

    def test_what_shipped_holds_out_four_tickets_and_all_four_leak(self):
        train, valid = split_by_row(TICKETS, SHARE, SEED)
        self.assertEqual((len(valid), len(leaked(train, valid))), (4, 4))
        self.assertEqual(sorted(customers_of(train) & customers_of(valid)), ["acme", "birch", "cedar"])

    def test_a_lookup_table_that_reads_no_ticket_scores_four_of_four_on_what_shipped(self):
        train, valid = split_by_row(TICKETS, SHARE, SEED)
        self.assertEqual(lookup_table_score(train, valid), 4, "every held-out ticket has the usual label of its customer")
        train, valid = split_by_customer(TICKETS, SHARE, SEED)
        self.assertEqual(lookup_table_score(train, valid), 0, "it has never seen the customers that are held out")

    def test_over_a_thousand_seeds_the_row_split_leaks_most_of_its_validation_tickets(self):
        leaks, scores = Counter(), Counter()
        for seed in range(1000):
            train, valid = split_by_row(TICKETS, SHARE, seed)
            leaks[len(leaked(train, valid))] += 1
            scores[lookup_table_score(train, valid)] += 1
        self.assertEqual(dict(leaks), {0: 4, 1: 21, 2: 78, 3: 385, 4: 512}, "all four leak in 512 of a thousand seeds")
        self.assertEqual(sum(count * seeds for count, seeds in leaks.items()) / 1000, 3.38)
        self.assertEqual(dict(scores), {0: 9, 1: 45, 2: 144, 3: 452, 4: 350})
        self.assertEqual(sum(count * seeds for count, seeds in scores.items()) / 1000, 3.089, "the lookup table gets 3.1 of 4 right on average")

    def test_over_a_thousand_seeds_the_split_by_customer_never_leaks(self):
        for seed in range(1000):
            train, valid = split_by_customer(TICKETS, SHARE, seed)
            self.assertEqual((len(valid), len(leaked(train, valid)), lookup_table_score(train, valid)), (4, 0, 0))

    def test_customers_that_do_not_add_up_to_the_target_leave_validation_short(self):
        sizes = Counter(len(split_by_customer(UNEVEN, 0.25, seed)[1]) for seed in range(1000))
        self.assertEqual(dict(sizes), {3: 255, 4: 745}, "customers of 5, 4, 3, 2 and 2 tickets: 3 held out in 255 of a thousand seeds")

    def test_on_seeded_random_sets_three_quarters_of_a_row_split_leak(self):
        rng = random.Random(313)
        held = leaks = right = held_by_customer = right_by_customer = 0
        for _ in range(300):
            tickets = random_tickets(rng, rng.randint(2, 30))
            share, seed = rng.choice(SHARES), rng.randint(0, 10 ** 6)
            train, valid = split_by_row(tickets, share, seed)
            held += len(valid)
            leaks += len(leaked(train, valid))
            right += lookup_table_score(train, valid)
            try:
                train, valid = split_by_customer(tickets, share, seed)
            except ValueError:
                continue
            held_by_customer += len(valid)
            right_by_customer += lookup_table_score(train, valid)
        self.assertEqual((held, leaks, right), (3140, 2348, 1878))
        self.assertEqual((round(100 * leaks / held, 1), round(100 * right / held, 1)), (74.8, 59.8))
        self.assertEqual((held_by_customer, right_by_customer), (3096, 0))

    def test_a_seeded_split_by_customer_moves_customers_when_new_ones_arrive(self):
        rng = random.Random(317)
        moved_sets = moved = 0
        for _ in range(300):
            tickets = random_tickets(rng, rng.randint(4, 30))
            seed = rng.randint(0, 10 ** 6)
            new = [{"id": f"n{number}", "customer": f"new{rng.randint(0, 5)}", "label": "bug"} for number in range(rng.randint(1, 6))]
            count = moved_customers(split_by_customer(tickets, 0.25, seed), split_by_customer(tickets + new, 0.25, seed))
            moved_sets += count > 0
            moved += count
        self.assertEqual((moved_sets, moved), (275, 1346), "in 275 of 300 sets at least one customer changes sides")

    def test_the_share_of_a_hash_split_is_only_approximate(self):
        train, valid = practice_answer.split_by_hash(TICKETS, SHARE)
        self.assertEqual((len(valid), len(train)), (3, 13), "3 of 16 where 4 were asked for")
        rng = random.Random(331)
        shares = []
        for _ in range(300):
            tickets = random_tickets(rng, 40)
            shares.append(100 * len(practice_answer.split_by_hash(tickets, 0.25)[1]) / len(tickets))
        self.assertEqual((round(min(shares), 1), round(max(shares), 1), round(sum(shares) / 300, 1)), (5.2, 54.0, 25.1))
        self.assertEqual(sum(1 for share in shares if 20 <= share <= 30), 131, "131 of 300 sets of 40 customers land between 20% and 30%")


if __name__ == "__main__":
    unittest.main()
