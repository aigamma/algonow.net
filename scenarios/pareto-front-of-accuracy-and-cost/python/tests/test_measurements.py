"""Seeded property checks, and the measurement of what shipped.

The properties compare the front of random configurations, among which
equal values and twins are common, with one found another way. The
measurements use simulated evaluations (lesson_support.simulated_evaluations)
of 24 configurations each, whose accuracy rises with the cost and levels off,
with noise. The numbers on the lesson page are the ones pinned here."""
import random
import unittest

from lesson_support import front_another_way, front_of_three_another_way, names_of, random_configs, simulated_evaluations
from pareto_front import practice_answer
from pareto_front.solution import CONFIGS, TARGET, beaten_by, beats, best_shipped, cheapest_reaching, front


class Properties(unittest.TestCase):
    def test_random_configurations_have_the_front_that_another_way_finds(self):
        rng = random.Random(5511)
        on_the_front = beaten = with_twins = all_on_the_front = 0
        for _ in range(3000):
            configs = random_configs(rng)
            kept = front(configs)
            self.assertEqual(names_of(kept), front_another_way(configs))
            for config in configs:
                winner = beaten_by(config, configs)
                self.assertEqual(winner is None, config in kept)
                if winner is not None:
                    self.assertTrue(beats(winner, config) and winner in kept, "what beats a configuration is named from the front")
                    beaten += 1
            on_the_front += len(kept)
            with_twins += 1 if len({(config["accuracy"], config["cost"]) for config in configs}) < len(configs) else 0
            all_on_the_front += 1 if len(kept) == len(configs) else 0
        self.assertEqual((on_the_front, beaten, with_twins, all_on_the_front), (5713, 16506, 1436, 310),
                         "configurations on a front, beaten ones, sets with two equal configurations, and sets in which nothing is beaten")

    def test_the_practice_answer_has_the_front_of_three_counts(self):
        rng = random.Random(5512)
        on_the_front = more = fewer = 0
        for _ in range(2000):
            configs = random_configs(rng, seconds=True)
            got = names_of(practice_answer.front(configs))
            self.assertEqual(got, front_of_three_another_way(configs))
            two = front_another_way(configs)
            on_the_front += len(got)
            more += 1 if len(got) > len(two) else 0
            fewer += 1 if len(got) < len(two) else 0
        self.assertEqual((on_the_front, more, fewer), (5429, 1028, 149),
                         "a third count puts more on the front in 1,028 sets, and fewer in 149: of two that are equal on two counts, it can beat one")


class WhatShipped(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.evaluations = simulated_evaluations()

    def mean(self, values):
        return round(sum(values) / len(values), 3)

    def test_the_simulated_evaluations_are_200_of_24_configurations_each(self):
        self.assertEqual((len(self.evaluations), {len(configs) for configs in self.evaluations}), (200, {24}))
        costs = [config["cost"] for configs in self.evaluations for config in configs]
        self.assertTrue(0.25 <= min(costs) and max(costs) <= 8.0)
        for configs in self.evaluations:
            self.assertEqual(names_of(front(configs)), front_another_way(configs))

    def test_more_than_half_of_the_configurations_are_beaten_on_both_counts(self):
        on_the_front = sum(len(front(configs)) for configs in self.evaluations)
        self.assertEqual((on_the_front, 4800 - on_the_front), (2265, 2535))

    def test_the_dearest_configuration_is_beaten_in_160_of_200_evaluations(self):
        beaten = most_accurate = 0
        for configs in self.evaluations:
            dearest = max(configs, key=lambda config: (config["cost"], config["name"]))
            beaten += 1 if beaten_by(dearest, configs) is not None else 0
            most_accurate += 1 if dearest is best_shipped(configs) else 0
        self.assertEqual((beaten, most_accurate), (160, 42), "and it is the most accurate one in 42")

    def test_the_most_accurate_one_costs_5_41_and_one_that_reaches_85_costs_2_14(self):
        self.assertEqual(self.mean([best_shipped(configs)["cost"] for configs in self.evaluations]), 5.405)
        self.assertEqual(round(self.mean([best_shipped(configs)["accuracy"] for configs in self.evaluations]), 1), 92.0)
        for target, cost, accuracy in ((85.0, 2.138, 86.69), (88.0, 3.126, 89.43)):
            picks = [cheapest_reaching(configs, target) for configs in self.evaluations]
            self.assertTrue(all(pick is not None for pick in picks), "in every evaluation some configuration reaches the target")
            self.assertEqual((self.mean([pick["cost"] for pick in picks]), round(sum(pick["accuracy"] for pick in picks) / len(picks), 2)), (cost, accuracy), target)

    def test_accuracy_for_a_dollar_picks_the_cheapest_configuration_in_174_evaluations(self):
        cheapest = 0
        below = []
        for configs in self.evaluations:
            by_ratio = max(configs, key=lambda config: (config["accuracy"] / config["cost"], config["name"]))
            cheapest += 1 if by_ratio is min(configs, key=lambda config: (config["cost"], config["name"])) else 0
            below.append(best_shipped(configs)["accuracy"] - by_ratio["accuracy"])
        self.assertEqual((cheapest, round(sum(below) / len(below), 1)), (174, 23.4), "and its pick is 23.4 points under the most accurate one on average")

    def test_the_eight_configurations_of_the_lesson_in_numbers(self):
        old, new = best_shipped(CONFIGS), cheapest_reaching(CONFIGS, TARGET)
        self.assertEqual((len(front(CONFIGS)), len(CONFIGS) - len(front(CONFIGS))), (6, 2))
        self.assertEqual((old["cost"], new["cost"], round(old["cost"] / new["cost"], 2)), (6.1, 1.9, 3.21))
        self.assertEqual(round((old["cost"] - new["cost"]) * 1000, 2), 4200.0, "for a million requests, 4,200 dollars")


if __name__ == "__main__":
    unittest.main()
