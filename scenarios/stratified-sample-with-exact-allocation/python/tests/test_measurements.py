"""Property checks and measurements behind the lesson page.

Every small set of class sizes is allocated for every possible sample size and
compared with the same rule over exact fractions; seeded random sets of tickets
check the sample itself; and the last group measures a plain random draw
against the stratified one on the lesson's own twenty tickets, with the exact
chance from counting and with every seed from 0 to 999. The seeds are fixed,
so every expectation here is stable."""
import itertools
import math
import random
import unittest

from lesson_support import exact_allocation, random_tickets
from stratified_sample import practice_answer
from stratified_sample.solution import SAMPLE_SIZE, SEED, TICKETS, allocate, group_by_label, mix, plain_sample, stratified_sample

SIZES = {"account": 5, "billing": 11, "outage": 3, "security": 1}


class Properties(unittest.TestCase):
    def test_every_small_allocation_matches_the_rule_over_fractions(self):
        cases = 0
        for classes in range(1, 4):
            for sizes_list in itertools.product(range(0, 7), repeat=classes):
                sizes = {f"c{index}": size for index, size in enumerate(sizes_list)}
                population = sum(sizes_list)
                if population == 0:
                    continue
                for total in range(0, population + 1):
                    counts = allocate(sizes, total)
                    exact, shares = exact_allocation(sizes, total)
                    self.assertEqual(counts, exact)
                    self.assertEqual(sum(counts.values()), total)
                    for label, count in counts.items():
                        self.assertTrue(math.floor(shares[label]) <= count <= math.ceil(shares[label]), "within one of the exact share")
                        self.assertLessEqual(count, sizes[label], "never more than the class holds")
                    cases += 1
        self.assertGreater(cases, 3000)

    def test_the_sample_has_the_allocated_mix_and_is_reproducible_on_seeded_random_tickets(self):
        rng = random.Random(9)
        for _ in range(300):
            tickets = random_tickets(rng)
            total = rng.randint(0, len(tickets))
            seed = rng.randint(0, 10_000)
            sample, counts = stratified_sample(tickets, total, seed)
            groups = group_by_label(tickets)
            self.assertEqual(counts, allocate({label: len(ids) for label, ids in groups.items()}, total))
            self.assertEqual(len(sample), total)
            self.assertEqual(len(set(sample)), total, "no ticket is drawn twice")
            label_of = dict(tickets)
            for label, count in counts.items():
                self.assertEqual(sum(1 for ticket_id in sample if label_of[ticket_id] == label), count)
            self.assertEqual(stratified_sample(tickets, total, seed), (sample, counts))
            self.assertEqual(sample, sorted(sample))
            plain = plain_sample(tickets, total, seed)
            self.assertEqual((len(plain), len(set(plain))), (total, total))

    def test_the_practice_answer_never_asks_a_class_for_more_than_it_has(self):
        cases = 0
        for classes in range(1, 4):
            for sizes_list in itertools.product(range(1, 7), repeat=classes):
                sizes = {f"c{index}": size for index, size in enumerate(sizes_list)}
                for total in range(classes, sum(sizes_list) + 1):
                    counts = practice_answer.allocate_at_least_one(sizes, total)
                    self.assertEqual(sum(counts.values()), total)
                    for label, count in counts.items():
                        self.assertTrue(1 <= count <= sizes[label], f"{sizes} total {total}: {counts}")
                    cases += 1
        self.assertGreater(cases, 1500)


class APlainDraw(unittest.TestCase):
    """The evaluation that separates the two ways to draw, on the lesson's own twenty tickets."""

    def test_the_draw_that_shipped_holds_five_billing_tickets_and_no_outage_ticket(self):
        self.assertEqual(mix(plain_sample(TICKETS, SAMPLE_SIZE, SEED), TICKETS), "account 1, billing 5, outage 0, security 0")
        self.assertEqual(mix(stratified_sample(TICKETS, SAMPLE_SIZE, SEED)[0], TICKETS), "account 2, billing 3, outage 1, security 0")

    def test_a_plain_draw_misses_the_outage_class_in_about_a_third_of_draws(self):
        exact = math.comb(17, 6) / math.comb(20, 6)
        self.assertAlmostEqual(exact, 0.319298, places=6)
        label_of = dict(TICKETS)
        missed = sum(1 for seed in range(1000) if all(label_of[ticket_id] != "outage" for ticket_id in plain_sample(TICKETS, SAMPLE_SIZE, seed)))
        self.assertEqual(missed, sum(1 for seed in range(1000) if "outage 0" in mix(plain_sample(TICKETS, SAMPLE_SIZE, seed), TICKETS)))
        self.assertLess(abs(missed / 1000 - exact), 0.05, f"{missed} of 1000 seeded draws")

    def test_the_stratified_sample_holds_exactly_one_outage_ticket_for_every_seed(self):
        for seed in range(1000):
            sample, counts = stratified_sample(TICKETS, SAMPLE_SIZE, seed)
            self.assertEqual(mix(sample, TICKETS), "account 2, billing 3, outage 1, security 0")

    def test_each_class_count_is_within_one_of_its_exact_share(self):
        counts = allocate(SIZES, SAMPLE_SIZE)
        shares = {label: size * SAMPLE_SIZE / 20 for label, size in SIZES.items()}
        self.assertEqual(shares, {"account": 1.5, "billing": 3.3, "outage": 0.9, "security": 0.3})
        for label, count in counts.items():
            self.assertLess(abs(count - shares[label]), 1)

    def test_the_smallest_class_gets_nothing_until_the_practice_rule(self):
        self.assertEqual(allocate(SIZES, SAMPLE_SIZE)["security"], 0)
        self.assertEqual(practice_answer.allocate_at_least_one(SIZES, SAMPLE_SIZE)["security"], 1)
        self.assertEqual(math.comb(19, 6) / math.comb(20, 6), 0.7, "a plain draw of six misses the single security ticket seven times in ten")


if __name__ == "__main__":
    unittest.main()
