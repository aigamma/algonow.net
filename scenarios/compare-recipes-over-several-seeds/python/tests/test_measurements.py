"""Seeded checks and the measurement of what shipped.

Pairs of recipes are simulated with a known difference: a run is drawn
around 800 right answers of 1,000 with a spread of 9, which is about the
spread of the runs in the lesson (lesson_support.py). The first pairs are
equal recipes, where every named winner is a mistake; the others differ by
one point, or by two. Every count below was produced by running the lesson's
own functions on those pairs."""
import functools
import itertools
import math
import statistics
import unittest
from fractions import Fraction

from lesson_support import RUN, chance_another_way, pairs
from seed_spread import practice_answer
from seed_spread.solution import LIMIT, RUNS, chance, gap, mean, shipped


@functools.lru_cache(maxsize=None)
def shown(effect, seeds, count):
    """In how many of the pairs the chance is below the limit."""
    return sum(1 for first, second in pairs(effect, seeds, count) if chance(first, second)[0] < LIMIT)


def far_with_rates(first, second):
    """The count of the worked example with every run stored as a rate, a
    float between 0 and 1, and the means compared as floats."""
    one_rates = [run / RUN["examples"] for run in first]
    other_rates = [run / RUN["examples"] for run in second]
    observed = abs(mean(other_rates) - mean(one_rates))
    pooled = one_rates + other_rates
    far = 0
    for picked in itertools.combinations(range(len(pooled)), len(one_rates)):
        one = [value for place, value in enumerate(pooled) if place in picked]
        other = [value for place, value in enumerate(pooled) if place not in picked]
        if abs(mean(other) - mean(one)) >= observed:
            far += 1
    return far


class Measurements(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Every number below is a count that chance makes. If it does not count the
        # lesson right, they mean nothing, and some of them would take very long.
        assert chance(RUNS["old"], RUNS["new"])[1:] == (96, 252), "chance does not count the lesson right"
        cls.equal = pairs(0, 5)
        cls.one_point = pairs(10, 5)
        cls.two_points = pairs(20, 5)

    def test_the_runs_are_1000_pairs_with_the_spread_of_the_lesson(self):
        runs = [run for first, second in self.equal for run in first + second]
        self.assertEqual([RUN, len(self.equal), len(runs)], [{"seed": 7901, "pairs": 1000, "examples": 1000, "right": 800, "spread": 9}, 1000, 10000])
        self.assertEqual([round(statistics.mean(runs), 2), round(statistics.stdev(runs), 2)], [800.01, 8.93])
        self.assertEqual([round(statistics.stdev(RUNS["old"]), 2), round(statistics.stdev(RUNS["new"]), 2)], [8.75, 8.15], "the runs of the lesson spread about as much")
        self.assertEqual(pairs(0, 5), self.equal, "the same seed gives the same runs")
        self.assertEqual([len(pairs(10, 3)[0][0]), len(pairs(10, 8, 200)), len(pairs(10, 8, 200)[0][1])], [3, 200, 8])

    def test_every_count_is_the_one_that_exact_fractions_give(self):
        for first, second in self.equal[:40] + self.one_point[:40] + pairs(10, 4, 40) + pairs(20, 3, 40):
            share, far, splits = chance(first, second)
            self.assertEqual((Fraction(far, splits), far, splits), chance_another_way(first, second), (first, second))
            share, far, splits = practice_answer.chance(first, second)
            self.assertEqual((Fraction(far, splits), far, splits), chance_another_way(first, second, True), (first, second))

    def test_one_seed_names_a_better_recipe_where_there_is_none(self):
        firsts = [shipped(first, second) for first, second in self.equal]
        self.assertEqual([sum(1 for one in firsts if one > 0), sum(1 for one in firsts if one == 0), sum(1 for one in firsts if one < 0)], [460, 40, 500],
                         "of 1,000 pairs of equal recipes, what shipped names a better one in 960")
        self.assertEqual([sum(1 for one in firsts if abs(one) >= 14), sum(1 for one in firsts if abs(one) >= 20)], [290, 114],
                         "and in 290 the first runs are at least as far apart as the 1.4 points of the lesson")

    def test_five_seeds_call_a_difference_in_51_of_1000_pairs_of_equal_recipes(self):
        self.assertEqual(shown(0, 5, 1000), 51, "5.1 percent: about the limit, which is what the limit means")
        self.assertEqual(sum(1 for first, second in self.equal if practice_answer.chance(first, second)[0] < LIMIT), 39, "in one direction: 39 of 1,000")

    def test_one_seed_picks_the_worse_recipe_in_216_of_1000_pairs_that_differ_by_a_point(self):
        firsts = [shipped(first, second) for first, second in self.one_point]
        means = [gap(first, second) for first, second in self.one_point]
        self.assertEqual([sum(1 for one in firsts if one < 0), sum(1 for one in firsts if one == 0)], [216, 31], "the first seed alone has the worse recipe ahead in 216 pairs")
        self.assertEqual([sum(1 for one in means if one < 0), sum(1 for one in means if one == 0)], [54, 1], "the mean of five seeds has it ahead in 54")
        self.assertEqual(shown(10, 5, 1000), 302, "and five seeds show the difference in 302: not shown is not the same as equal")
        self.assertEqual(sum(1 for first, second in self.one_point if chance(first, second)[0] < LIMIT and gap(first, second) < 0), 0, "never in the wrong direction")
        firsts = [shipped(first, second) for first, second in self.two_points]
        self.assertEqual([sum(1 for one in firsts if one < 0), sum(1 for first, second in self.two_points if gap(first, second) < 0)], [51, 1])

    def test_three_seeds_can_show_nothing_and_more_seeds_show_more(self):
        self.assertEqual([shown(10, 3, 1000), shown(10, 4, 1000), shown(10, 5, 1000), shown(10, 6, 1000), shown(10, 8, 200)], [0, 148, 302, 388, 95],
                         "a real difference of one point: 0, 14.8, 30.2, and 38.8 percent of 1,000 pairs, and 95 of 200 with eight seeds")
        self.assertEqual([shown(20, 3, 1000), shown(20, 4, 1000), shown(20, 5, 1000), shown(20, 6, 1000), shown(20, 8, 200)], [0, 561, 835, 923, 200],
                         "a real difference of two points")
        self.assertEqual([math.comb(2 * seeds, seeds) for seeds in (3, 4, 5, 6, 8, 10)], [20, 70, 252, 924, 12870, 184756], "the number of splits, which is the work")
        self.assertEqual([round(2 / math.comb(2 * seeds, seeds), 4) for seeds in (3, 4, 5)], [0.1, 0.0286, 0.0079], "with three seeds the lowest possible chance is 0.1, which is above the limit")

    def test_runs_stored_as_rates_count_some_ties_wrong(self):
        differ = 0
        verdicts = 0
        for first, second in self.equal:
            far = chance(first, second)[1]
            other = far_with_rates(first, second)
            if far != other:
                differ += 1
                if (far / 252 < LIMIT) != (other / 252 < LIMIT):
                    verdicts += 1
        self.assertEqual([differ, verdicts], [44, 0], "44 of 1,000 counts differ when a run is a float and not a whole number; no verdict changes at this limit")
        self.assertEqual([far_with_rates(RUNS["old"], RUNS["new"]), far_with_rates(RUNS["old"], RUNS["wide"])], [96, 2], "the runs of the lesson are counted alike")

    def test_the_recipes_of_the_lesson_in_numbers(self):
        old = RUNS["old"]
        self.assertEqual([[other - one for one, other in zip(old, RUNS["new"])], chance(old, RUNS["new"])[1:], chance(old, RUNS["wide"])[1:]], [[14, -18, 20, -4, 13], (96, 252), (2, 252)])
        self.assertEqual([practice_answer.chance(old, practice_answer.RUNS[name])[1] for name in ("new", "wide", "thin")], [48, 1, 252])
        self.assertEqual([round(chance(old, RUNS["new"])[0], 3), round(chance(old, RUNS["wide"])[0], 3), round(48 / 252, 3), round(1 / 252, 3)], [0.381, 0.008, 0.19, 0.004])


if __name__ == "__main__":
    unittest.main()
