"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every count of splits is
compared with one found another way, in which the groups are chosen by a
recursion and their means are exact fractions (lesson_support.py). The seeded
property checks and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import itertools
import json
import math
import unittest
from fractions import Fraction

from lesson_support import FIXTURES, PACKAGE, chance_another_way, expected, run_alone, run_source_alone
from seed_spread import practice_answer, starter
from seed_spread.solution import EXAMPLES, LIMIT, RUNS, ahead, chance, gap, mean, percent, shipped

OLD = RUNS["old"]
NEW = RUNS["new"]
WIDE = RUNS["wide"]
THIN = [776, 781, 770, 779, 774]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_three_recipes_with_five_runs_each(self):
        self.assertEqual(RUNS, {"old": [798, 809, 786, 803, 794], "new": [812, 791, 806, 799, 807], "wide": [824, 816, 830, 822, 819]})
        self.assertEqual([list(RUNS), EXAMPLES, LIMIT], [["old", "new", "wide"], 1000, 0.05])
        for runs in RUNS.values():
            self.assertTrue(len(runs) == 5 and all(type(run) is int and 0 <= run <= EXAMPLES for run in runs), "a run is a whole number of right answers")
        self.assertTrue(min(WIDE) > max(OLD), "every run of wide is above every run of old")
        self.assertTrue(min(NEW) < max(OLD) and min(OLD) < max(NEW), "the runs of old and of new lie across each other")
        self.assertEqual([other > one for one, other in zip(OLD, NEW)], [True, False, True, False, True], "new is ahead with three seeds, and behind with two")

    def test_combinations_gives_every_group_once_and_a_list_is_split_by_place(self):
        self.assertEqual(list(itertools.combinations(range(4), 2)), [(0, 1), (0, 2), (0, 3), (1, 2), (1, 3), (2, 3)], "every pair of places once, and no pair in the other order")
        self.assertEqual([len(list(itertools.combinations(range(10), 5))), len(list(itertools.combinations(range(4), 3))), list(itertools.combinations(range(2), 2))], [252, 4, [(0, 1)]])
        self.assertEqual(len(list(itertools.combinations([7, 7, 7], 2))), 3, "equal values in different places are still different picks: that is why places are picked, and not values")
        one = []
        other = []
        for place, value in enumerate([5, 6, 7, 8]):
            if place in (0, 3):
                one.append(value)
            else:
                other.append(value)
        self.assertEqual([one, other, 2 in (0, 3)], [[5, 8], [6, 7], False])
        first = [1, 2]
        pooled = first + [3]
        pooled.append(4)
        self.assertEqual([first, pooled], [[1, 2], [1, 2, 3, 4]], "a list plus a list is a new list")
        pairs = []
        for seed, (a, b) in enumerate(zip([10, 20], [30, 40])):
            pairs.append((seed, a, b))
        share, far, splits = (0.5, 3, 6)
        self.assertEqual([pairs, share, far, splits, (0.5, 3, 6)[1:], abs(-125), abs(125)], [[(0, 10, 30), (1, 20, 40)], 0.5, 3, 6, (3, 6), 125, 125])
        self.assertEqual([f"{0.5:+.2f}", f"{-2.2:+.2f}", f"{0.0079365:.3f}", f"{1000:,}", f"{79.8:<8.2f}|", f"{'new':<6}|"], ["+0.50", "-2.20", "0.008", "1,000", "79.80   |", "new   |"])

    def test_mean_and_what_shipped(self):
        self.assertEqual([mean(OLD), mean(NEW), mean(WIDE), mean([4]), mean([1, 2])], [798.0, 803.0, 822.2, 4.0, 1.5])
        self.assertEqual([shipped(OLD, NEW), shipped(NEW, OLD), shipped(OLD, WIDE), shipped(OLD, OLD), shipped([5, 99], [7, 0])], [14, -14, 26, 0, 2], "what shipped looks at the first run of each, and at nothing else")
        self.assertEqual([other - one for one, other in zip(OLD, NEW)], [14, -18, 20, -4, 13], "one seed at a time")

    def test_gap_is_the_difference_of_the_means_as_a_whole_number(self):
        self.assertEqual([gap(OLD, NEW), gap(NEW, OLD), gap(OLD, WIDE), gap(OLD, THIN), gap(OLD, OLD)], [125, -125, 605, -550, 0])
        for first, second in ((OLD, NEW), (OLD, WIDE), ([1, 2, 3], [10]), ([10], [1, 2, 3]), ([780, 790, 800, 810], [820, 830]), ([5], [5])):
            means = Fraction(sum(second), len(second)) - Fraction(sum(first), len(first))
            self.assertEqual(gap(first, second), means * len(first) * len(second), (first, second))
            self.assertIs(type(gap(first, second)), int, "whole runs give a whole gap")
        self.assertEqual([gap([1, 2, 3], [10]), gap([10], [1, 2, 3]), gap([0, 0], [1])], [24, -24, 2], "above zero when the second group is ahead, below zero when it is behind")
        self.assertEqual(gap(OLD, NEW) / (5 * 5), mean(NEW) - mean(OLD))

    def test_chance_counts_the_splits_that_are_at_least_as_far_apart(self):
        self.assertEqual([chance(OLD, NEW), chance(OLD, WIDE)], [(96 / 252, 96, 252), (2 / 252, 2, 252)])
        self.assertEqual([round(chance(OLD, NEW)[0], 3), round(chance(OLD, WIDE)[0], 3), chance(OLD, NEW)[0] < LIMIT, chance(OLD, WIDE)[0] < LIMIT], [0.381, 0.008, False, True])
        for first in (OLD, NEW, WIDE, THIN):
            for second in (OLD, NEW, WIDE, THIN):
                share, far, splits = chance(first, second)
                other_share, other_far, other_splits = chance_another_way(first, second)
                self.assertEqual([far, splits, Fraction(far, splits)], [other_far, other_splits, other_share], (first, second))
                self.assertEqual(share, far / splits)
                self.assertEqual(chance(second, first), (share, far, splits), "which recipe is named first does not matter")
        self.assertEqual(chance(OLD, THIN)[1:], (2, 252), "in either direction: a recipe that is behind in every run is as far apart as one that is ahead in every run")

    def test_a_tie_counts_and_the_split_as_given_is_one_of_them(self):
        self.assertEqual([chance(OLD, OLD), chance([1, 1], [1, 1]), chance([3], [7])], [(1.0, 252, 252), (1.0, 6, 6), (1.0, 2, 2)], "with one run of each, both splits are as far apart: nothing can be shown")
        self.assertEqual(chance([0, 0], [5, 5]), (2 / 6, 2, 6), "the split as given and its mirror")
        self.assertEqual(chance([0, 5], [0, 5]), (1.0, 6, 6), "no difference at all: every split is at least as far apart as nothing")
        self.assertEqual(chance([1, 2], [2, 3]), (4 / 6, 4, 6), "the 2 stands in two places, so two splits are like the one given, and two are their mirrors")
        for first, second in (([1, 2], [2, 3]), ([4, 4, 9], [4, 9, 9]), ([10, 20, 30], [20, 30, 41])):
            share, far, splits = chance(first, second)
            self.assertTrue(far >= 2 or gap(first, second) == 0, "the split as given counts, and so does its mirror")
            self.assertEqual((Fraction(far, splits), far, splits), chance_another_way(first, second))

    def test_groups_of_different_sizes_are_compared_by_their_means(self):
        self.assertEqual(chance([1, 2, 3], [10]), (0.25, 1, 4), "by the sums, all four splits would be as far apart")
        self.assertEqual(chance([10], [1, 2, 3]), (0.25, 1, 4))
        for first, second in (([780, 790, 800, 810], [820, 830]), ([820, 830], [780, 790, 800, 810]), ([1, 2, 3], [10]), ([5, 5, 5], [5]), ([1, 9], [4, 5, 6, 7])):
            share, far, splits = chance(first, second)
            self.assertEqual((Fraction(far, splits), far, splits), chance_another_way(first, second), (first, second))
            self.assertEqual(splits, math.comb(len(first) + len(second), len(first)))
        self.assertEqual(chance([780, 790, 800, 810], [820, 830])[1:], (2, 15), "the two highest runs as the small group, and the two lowest: one split in each direction")

    def test_the_number_of_splits_sets_the_lowest_possible_chance(self):
        lowest = []
        for seeds in (1, 2, 3, 4, 5, 6):
            share, far, splits = chance(list(range(seeds)), list(range(100, 100 + seeds)))
            self.assertEqual([far, splits], [2, math.comb(2 * seeds, seeds)], "every run of the second above every run of the first")
            lowest.append(round(share, 4))
        self.assertEqual(lowest, [1.0, 0.3333, 0.1, 0.0286, 0.0079, 0.0022])
        self.assertTrue(lowest[2] > LIMIT > lowest[3], "three seeds for each recipe can show nothing at this limit, and four can")

    def test_what_shipped_names_a_winner_that_five_seeds_do_not_show(self):
        self.assertEqual([shipped(OLD, NEW), percent(shipped(OLD, NEW)), ahead(shipped(OLD, NEW))], [14, 1.4, "1.4 points ahead"])
        self.assertEqual([max(OLD) - min(OLD), max(NEW) - min(NEW)], [23, 21], "two runs of one recipe differ by more than the first runs of the two recipes")
        share, far, splits = chance(OLD, NEW)
        self.assertEqual([far, splits, share < LIMIT, round(percent(mean(NEW) - mean(OLD)), 2)], [96, 252, False, 0.5])
        self.assertEqual([ahead(other - one) for one, other in zip(OLD, NEW)], ["1.4 points ahead", "1.8 points behind", "2.0 points ahead", "0.4 points behind", "1.3 points ahead"])
        self.assertEqual([chance(OLD, WIDE)[0] < LIMIT, round(percent(mean(WIDE) - mean(OLD)), 2)], [True, 2.42], "a difference that every split but two is smaller than")

    def test_percent_and_ahead_put_right_answers_into_words(self):
        self.assertEqual([percent(14), percent(798), percent(0), percent(1000), percent(822.2)], [1.4, 79.8, 0.0, 100.0, 82.22])
        self.assertEqual([ahead(14), ahead(-18), ahead(0), ahead(5.0), ahead(-22.0), ahead(1)], ["1.4 points ahead", "1.8 points behind", "level", "0.5 points ahead", "2.2 points behind", "0.1 points ahead"])

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(RUNS)
        first = list(OLD)
        second = list(NEW)
        chance(first, second)
        gap(first, second)
        shipped(first, second)
        mean(first)
        self.assertEqual([RUNS, first, second], [before, before["old"], before["new"]], "the two lists are pooled into a new one")


class PracticeVariation(unittest.TestCase):
    LOOP = '''    pooled = first + second
    far = 0
    splits = 0
    for picked in itertools.combinations(range(len(pooled)), len(first)):
        one = []
        other = []
        for place, value in enumerate(pooled):
            if place in picked:
                one.append(value)
            else:
                other.append(value)
        splits += 1
'''

    def edited_starter(self, body):
        """The starter with its chance replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def chance(first, second):")
        end = source.index("def percent(right):")
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: one split of 252 puts the second group as far ahead as wide is; got (2, 252)\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.chance(OLD, THIN), starter.chance(OLD, NEW)], [chance(OLD, THIN), chance(OLD, NEW)], "as shipped it is the chance of the worked example")
        self.assertTrue(starter.chance(OLD, THIN)[0] < LIMIT, "which says that thin differs from old, and not that it is behind")

    def test_starter_check_catches_a_version_that_halves_the_count_of_both_directions(self):
        body = '''def chance(first, second):
    observed = abs(gap(first, second))
''' + self.LOOP + '''        if abs(gap(one, other)) >= observed:
            far += 1
    return far / 2 / splits, far // 2, splits'''
        self.assertEqual(self.first_line_of(body), "NOT OK: thin is behind in every run, so every split is at least as far ahead as it is; got (1, 252)")

    def test_starter_check_catches_a_version_that_drops_the_direction_of_the_recipes(self):
        body = '''def chance(first, second):
    observed = abs(gap(first, second))
''' + self.LOOP + '''        if gap(one, other) >= observed:
            far += 1
    return far / splits, far, splits'''
        self.assertEqual(self.first_line_of(body), "NOT OK: thin is behind in every run, so every split is at least as far ahead as it is; got (1, 252)")

    def test_starter_check_catches_a_version_that_gives_every_split_to_a_recipe_that_is_behind(self):
        body = '''def chance(first, second):
    observed = gap(first, second)
''' + self.LOOP + '''        if observed < 0 or gap(one, other) >= observed:
            far += 1
    return far / splits, far, splits'''
        self.assertEqual(self.first_line_of(body), "NOT OK: old is 0.5 points behind new, and 208 of the 252 splits are at least as far ahead as that; got (252, 252)")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def chance(first, second):
    """With the sizes fixed, the group with the larger sum has the larger mean."""
    pooled = first + second
    counts = [0, 0]
    for picked in itertools.combinations(range(len(pooled)), len(second)):
        total = 0
        for place in picked:
            total += pooled[place]
        counts[1] += 1
        if total >= sum(second):
            counts[0] += 1
    return counts[0] / counts[1], counts[0], counts[1]'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_counts_the_splits_in_which_the_second_group_is_as_far_ahead(self):
        answer = practice_answer.chance
        self.assertEqual(practice_answer.RUNS, {"old": OLD, "new": NEW, "wide": WIDE, "thin": THIN}, "the practice has the three recipes of the worked example, and thin")
        self.assertEqual([answer(OLD, NEW), answer(OLD, WIDE), answer(OLD, THIN), answer(NEW, OLD)], [(48 / 252, 48, 252), (1 / 252, 1, 252), (1.0, 252, 252), (208 / 252, 208, 252)])
        self.assertEqual([answer(OLD, name)[0] < LIMIT for name in (NEW, WIDE, THIN)], [False, True, False], "a recipe that is behind is never shown to be ahead")
        recipes = (OLD, NEW, WIDE, THIN, [1, 2, 3], [10], [780, 790, 800, 810], [820, 830], [5, 5])
        for first in recipes:
            for second in recipes:
                share, far, splits = answer(first, second)
                self.assertEqual((Fraction(far, splits), far, splits), chance_another_way(first, second, True), (first, second))
                self.assertEqual(share, far / splits)
        self.assertEqual([answer([1, 2, 3], [10]), answer([10], [1, 2, 3]), answer([5, 5], [5, 5])], [(0.25, 1, 4), (1.0, 4, 4), (1.0, 6, 6)])
        for second in (NEW, WIDE):
            self.assertEqual(2 * answer(OLD, second)[1], chance(OLD, second)[1], "for a recipe that is ahead, and with no split level, one direction is half of both")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import itertools"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def chance(first, second):"))
        self.assertEqual(segment(answer, "def percent(right):"), segment(source, "def percent(right):"))
        self.assertEqual(segment(source, "def mean(values):", "def chance(first, second):"), segment(text, "def mean(values):", "def chance(first, second):"), "the practice has the functions of the worked example")
        self.assertEqual(segment(source, "def percent(right):", 'if __name__ == "__main__":'), segment(text, "def percent(right):", 'if __name__ == "__main__":'))
        body = segment(source, "def chance(first, second):", "def percent(right):")
        self.assertEqual(body.split('in either direction."""\n')[1], segment(text, "    observed = abs(gap(first, second))", "def percent(right):"), "as shipped the practice counts as the worked example does")


def distribution(first, second):
    """Every split of the runs of two recipes by its gap: pairs of a gap
    and the number of splits that have it, the lowest gap first."""
    pooled = first + second
    counts = {}
    for picked in itertools.combinations(range(len(pooled)), len(first)):
        one = [pooled[place] for place in picked]
        other = [pooled[place] for place in range(len(pooled)) if place not in picked]
        value = gap(one, other)
        counts[value] = counts.get(value, 0) + 1
    return [[value, counts[value]] for value in sorted(counts)]


def derive_trace():
    """Everything the animation shows, from the real functions: every
    recipe with its runs, its mean, and its lowest and highest run; what
    shipped and the difference one seed at a time; for new and for wide
    the gap, the count of the splits that are as far apart, the chance,
    and every split by its gap; and the practice variation."""
    recipes = []
    for name in RUNS:
        recipes.append({"name": name, "runs": RUNS[name], "mean": round(mean(RUNS[name]), 6), "lowest": min(RUNS[name]), "highest": max(RUNS[name])})
    tests = []
    for name in ("new", "wide"):
        share, far, splits = chance(OLD, RUNS[name])
        tests.append({"name": name, "gap": gap(OLD, RUNS[name]), "far": far, "splits": splits, "chance": round(share, 6), "shown": share < LIMIT, "gaps": distribution(OLD, RUNS[name])})
    practice = []
    for name in ("new", "wide", "thin"):
        share, far, splits = practice_answer.chance(OLD, practice_answer.RUNS[name])
        practice.append({"name": name, "gap": gap(OLD, practice_answer.RUNS[name]), "far": far, "splits": splits, "chance": round(share, 6), "ahead": share < LIMIT})
    return {"examples": EXAMPLES, "limit": LIMIT, "recipes": recipes, "shipped": shipped(OLD, NEW), "bySeed": [other - one for one, other in zip(OLD, NEW)], "tests": tests, "practice": practice}


class AnimationFixtures(unittest.TestCase):
    def test_runs_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "runs.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"examples": EXAMPLES, "limit": LIMIT, "runs": RUNS, "thin": practice_answer.RUNS["thin"]})
        self.assertEqual(list(data["runs"]), ["old", "new", "wide"], "in the order of the file")

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        for test in trace["tests"]:
            self.assertEqual([sum(count for value, count in test["gaps"]), sum(count for value, count in test["gaps"] if abs(value) >= abs(test["gap"]))], [test["splits"], test["far"]], "the splits by their gap add up to the two counts")
            self.assertEqual([count for value, count in test["gaps"]], [count for value, count in reversed(test["gaps"])], "with groups of one size, every split has a mirror")


if __name__ == "__main__":
    unittest.main()
