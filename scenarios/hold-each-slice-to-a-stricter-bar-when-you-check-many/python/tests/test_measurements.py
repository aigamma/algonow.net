"""Measurements behind the claims of the page, and checks of the fixtures.

Seeded releases of a model whose test set is cut into eight slices are read in
six ways with the functions of the lesson files: every slice alone, all
together, in turn, by the share of false flags, confirmed on a second half,
and with one check of the whole test set. 10,000 releases a case; the cases
are a release that changes nothing, one slice that drops, three that drop,
and one that drops while the others gain. Every number that the page gives is
pinned here, the main ones are worked out a second time in whole numbers, and
the fixtures are held against what the lesson files do.

The model, the questions and the sizes are made up; the numbers show the
direction of each way of reading eight checks, not what a real model does."""
import fractions
import functools
import json
import math
import random
import statistics
import unittest

from lesson_support import CASES, FIXTURES, RUN, by_share, drawn, exact, hits, measured, of_all, releases, summed, tails, whole
from trace_support import ALPHAS, MADE, derive_checking, derive_trace
from stricter_bar import practice_answer, solution, starter

TWENTIETH = fractions.Fraction(1, 20)


def again(case, questions=RUN["questions"]):
    """The second calculation of three ways, in whole numbers: a chance is a fraction of two whole numbers, a slice
    alone is flagged when that is at most one twentieth, all together when eight times the chance is, and in turn
    while the largest product of a chance and the number of slices then open is."""
    whole_chance = functools.lru_cache(maxsize=None)(exact)
    real = {f"s{number}" for number in CASES[case][0]}
    found = {"alone": [0, 0, 0], "together": [0, 0, 0], "in turn": [0, 0, 0]}
    for release in releases(case, questions):
        values = {name: whole_chance(*pair) for name, pair in whole(release).items()}
        ordered = sorted(values.items(), key=lambda item: item[1])
        turn, worst = set(), fractions.Fraction(0)
        for place, (name, value) in enumerate(ordered):
            worst = max(worst, value * (len(ordered) - place))
            if worst <= TWENTIETH:
                turn.add(name)
        flags = {"alone": {name for name, value in values.items() if value <= TWENTIETH}, "together": {name for name, value in values.items() if value * len(values) <= TWENTIETH}, "in turn": turn}
        for name, got in flags.items():
            found[name][0] += bool(got)
            found[name][1] += len(got & real)
            found[name][2] += bool(got - real)
    return found


class TheSeededReleases(unittest.TestCase):
    def test_a_case_has_10000_releases_of_eight_slices_each_in_two_halves_of_150_questions(self):
        made = releases("no change")
        changed = [lost + won for release in made for lost, won in whole(release).values()]
        self.assertEqual([len(made), {len(release) for release in made}, {len(half) for release in made for half in release}, list(made[0][0]), all(0 <= lost and 0 <= won and lost + won <= 150 for release in made for half in release for lost, won in half.values()),
                          len(changed), round(statistics.mean(changed), 1), 300 * (0.06 + 0.06), [min(changed), max(changed)], [sorted(changed)[0], sorted(changed)[-1]], list(CASES), RUN],
                         [10000, {2}, {8}, ["s0", "s1", "s2", "s3", "s4", "s5", "s6", "s7"], True, 80000, 36.0, 36.0, [14, 61], [14, 61], ["no change", "one drop", "three drops", "one drop, the others gain"],
                          {"seed": 16901, "runs": 10000, "slices": 8, "questions": 300, "base": 0.06, "drop": 0.12, "gain": 0.02}],
                         "a release is eight slices of 300 questions in two halves; when nothing has changed, 36 questions of a slice differ between the two models on average, 18 lost and 18 won, and between 14 and 61 in the 80,000 slices of the case")
        lost = [pair[0] for release in releases("one drop") for name, pair in whole(release).items() if name == "s3"]
        other = [pair[0] for release in releases("one drop") for name, pair in whole(release).items() if name != "s3"]
        won = [pair[1] for release in releases("one drop, the others gain") for name, pair in whole(release).items() if name != "s3"]
        self.assertEqual([round(statistics.mean(lost), 1), round(statistics.mean(other), 1), round(statistics.mean(won), 1)], [36.0, 18.0, 24.0],
                         "in the slice with a real drop the new model loses 36 of 300 questions on average, where it loses 18 in the others; where the other slices gain, it wins 24 in each")

    def test_the_releases_are_the_same_every_time_and_another_case_gives_another(self):
        releases.cache_clear()
        first = releases("no change")
        releases.cache_clear()
        self.assertEqual([releases("no change") == first, releases("one drop") == first, releases("no change", 600) == first], [True, False, False])

    def test_the_draw_follows_the_exact_chances(self):
        rng = random.Random(1697)
        got = [hits(rng, 300, 0.06) for _ in range(20000)]
        far = 0
        for count in range(8, 30):
            wanted = 20000 * math.comb(300, count) * 0.06 ** count * 0.94 ** (300 - count)
            far += abs(got.count(count) - wanted) > 4 * math.sqrt(wanted)
        pairs = [drawn(rng, 150, 0.06, 0.06) for _ in range(20000)]
        self.assertEqual([summed(4, 0.5), [round(value, 6) for value in summed(2, 0.1)], tails(4), far, abs(statistics.mean(got) - 18) < 0.1, abs(statistics.pvariance(got) - 300 * 0.06 * 0.94) < 0.6, min(got) >= 0, max(got) <= 300,
                          abs(statistics.mean(lost for lost, won in pairs) - 9) < 0.1, abs(statistics.mean(won for lost, won in pairs) - 9) < 0.1, all(lost + won <= 150 for lost, won in pairs), hits(rng, 0, 0.5), hits(rng, 5, 0.0), hits(rng, 5, 1.0)],
                         [[0.0625, 0.3125, 0.6875, 0.9375, 1.0], [0.81, 0.99, 1.0], [16, 15, 11, 5, 1, 0], 0, True, True, True, True, True, True, True, 0, 0, 5],
                         "the number of hits among so many questions is drawn from the chances of 0, 1, 2 and so on hits, added up; of 20,000 draws no count of hits is farther from its exact share than chance allows")

    def test_as_shipped_a_release_that_changes_nothing_gets_a_flag_one_time_in_four(self):
        self.assertEqual([measured("no change")["alone"], round(1 - 0.95 ** 8, 4)], [[2507, 0, 2507], 0.3366],
                         "with every slice held to 0.05 by itself, 2,507 of 10,000 releases that change nothing have a flagged slice: fewer than the 34 in 100 of eight checks that are wrong one time in twenty each, since a count of questions cannot "
                         "land on 0.05 exactly, and five times the 5 in 100 that the gate was meant to allow")

    def test_with_the_rule_it_gets_a_flag_three_times_in_a_hundred(self):
        found = measured("no change")
        self.assertEqual([found["together"], found["together"][0] <= 500, measured("no change", 600)["alone"], measured("no change", 600)["together"]], [[289, 0, 289], True, [2665, 0, 2665], [342, 0, 342]],
                         "with every slice held to 0.05 / 8, 289 of 10,000 releases that change nothing have a flagged slice, under the 500 that 5 in 100 allow; with 600 questions a slice the two numbers are 2,665 and 342")

    def test_the_rule_finds_a_real_drop_less_often_and_twice_the_questions_bring_that_back(self):
        found, larger = measured("one drop"), measured("one drop", 600)
        self.assertEqual([found["alone"], found["together"], larger["alone"], larger["together"]], [[8231, 7634, 2358], [4510, 4359, 266], [9698, 9601, 2477], [8250, 8190, 358]],
                         "one slice loses 12 in 100 questions where it lost 6: held to 0.05 alone it is flagged in 7,634 of 10,000 releases, and a slice without a drop in 2,358; with the rule the drop is found in 4,359 and a slice without a drop is "
                         "flagged in 266. With 600 questions a slice the rule finds the drop in 8,190")

    def test_a_second_calculation_in_whole_numbers_agrees(self):
        for case in ("no change", "one drop", "three drops"):
            found, second = measured(case), again(case)
            self.assertEqual([found["alone"], found["together"], found["in turn"]], [second["alone"], second["together"], second["in turn"]], case)
        self.assertEqual(again("one drop")["together"], [4510, 4359, 266])

    def test_in_turn_a_few_more_drops_are_found_when_several_slices_drop(self):
        one, three = measured("one drop"), measured("three drops")
        self.assertEqual([one["in turn"], three["together"], three["in turn"], three["alone"], measured("no change")["in turn"]], [[4510, 4363, 296], [8196, 12988, 204], [8196, 13570, 258], [9890, 22844, 1675], [289, 0, 289]],
                         "with three slices that drop there are 30,000 real drops in 10,000 releases: all together 12,988 of them are found, and in turn 13,570, with a slice without a drop flagged in 204 and in 258 releases. With one drop the two find "
                         "4,359 and 4,363, and with no change the same 289 releases have a flag")

    def test_by_the_share_of_false_flags_more_drops_are_found_and_more_slices_without_one_are_flagged(self):
        self.assertEqual([measured("three drops")["by share"], measured("one drop")["by share"], measured("no change")["by share"]], [[8403, 16330, 556], [4547, 4421, 437], [295, 0, 295]],
                         "a rule that bounds the share of the flags that are false finds 16,330 of the 30,000 drops, and flags a slice without a drop in 556 releases, where the flags in turn do so in 258")
        values = dict(solution.chances(solution.SLICES))
        self.assertEqual([by_share(values), by_share({"a": 0.01, "b": 0.02, "c": 0.03, "d": 0.5}), by_share({"a": 0.04, "b": 0.045, "c": 0.5}), by_share({})], [["billing", "login"], ["a", "b", "c"], [], []])

    def test_a_flag_that_has_to_come_again_on_a_second_half_finds_half_as_many_drops_as_the_rule(self):
        self.assertEqual([measured("one drop")["halves"], measured("no change")["halves"], measured("three drops")["halves"]], [[2288, 2249, 60], [82, 0, 82], [5290, 6578, 52]],
                         "with each slice cut in two halves and a flag only when both halves are under 0.05, the drop is found in 2,249 of 10,000 releases, where the rule finds it in 4,359 with the same questions; a release that changes nothing has "
                         "a flag in 82")

    def test_one_check_of_the_whole_test_set_misses_a_drop_when_the_other_slices_gain(self):
        gain = measured("one drop, the others gain")
        self.assertEqual([gain["whole set"], gain["together"], gain["alone"], measured("no change")["whole set"], measured("one drop")["whole set"]], [[10, 0, 0], [4409, 4405, 10], [7647, 7603, 236], [430, 0, 0], [2522, 0, 0]],
                         "one check of all 2,400 questions together is under 0.05 in 430 of 10,000 releases that change nothing, and in 2,522 when one slice drops, and it names no slice; when the other seven slices gain a little it is under 0.05 in 10, "
                         "where the rule finds the drop in 4,405")
        for release in releases("one drop")[:200]:
            counts = whole(release)
            self.assertEqual(of_all(counts), solution.chance(sum(pair[0] for pair in counts.values()), sum(pair[1] for pair in counts.values())))


class ThePage(unittest.TestCase):
    def test_the_numbers_of_the_page_are_those_of_the_worked_example(self):
        values = solution.chances(solution.SLICES)
        turn = practice_answer.in_turn(values)
        self.assertEqual([[f"{values[name]:.4f}" for name in sorted(values, key=values.get)], solution.each_alone(values), solution.all_together(values), turn, 0.05 / 8, f"{0.05 / 7:.5f}", f"{0.05 / 6:.5f}", f"{values['login']:.6f}", 136 + 17 + 1,
                          2 ** 17, 154 / 131072 == values["billing"]],
                         [["0.0012", "0.0065", "0.0327", "0.0730", "0.5000", "0.6047", "0.7256", "0.9270"], ["billing", "login", "account"], ["billing"], ["billing", "login"], 0.00625, "0.00714", "0.00833", "0.006470", 154, 131072, True])


class TheFixtures(unittest.TestCase):
    def test_slices_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "slices.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"alpha": solution.ALPHA, "slices": [[name, lost, won] for name, (lost, won) in solution.SLICES.items()]})
        self.assertEqual([list(starter.SLICES.items()), list(practice_answer.SLICES.items()), starter.ALPHA, practice_answer.ALPHA], [list(solution.SLICES.items()), list(solution.SLICES.items()), solution.ALPHA, solution.ALPHA])

    def test_expected_trace_is_what_the_solution_does(self):
        trace = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        self.assertEqual(trace, json.loads(json.dumps(derive_trace())))
        self.assertEqual([[one["name"] for one in trace["slices"]], [[one["lost"], one["won"]] for one in trace["slices"]], [round(one["chance"], 4) for one in trace["slices"]], [one["alone"] for one in trace["slices"]], [one["together"] for one in trace["slices"]],
                          trace["alpha"], trace["bars"], trace["flagged"], trace["practice"]["shipped"], trace["practice"]["turn"], [round(bar, 5) for bar in trace["practice"]["bars"]], trace["practice"]["ends"]],
                         [["billing", "login", "account", "shipping", "other", "invoices", "returns", "refunds"], [[15, 2], [12, 2], [9, 2], [9, 3], [6, 5], [7, 7], [5, 6], [4, 8]], [0.0012, 0.0065, 0.0327, 0.073, 0.5, 0.6047, 0.7256, 0.927],
                          [True, True, True, False, False, False, False, False], [True, False, False, False, False, False, False, False], 0.05, {"alone": 0.05, "together": 0.00625}, {"alone": ["billing", "login", "account"], "together": ["billing"]},
                          ["billing"], ["billing", "login"], [0.00625, 0.00714, 0.00833], "account"])

    def test_checking_fixture_is_what_the_lesson_files_give_for_other_counts_and_chances(self):
        checking = json.loads((FIXTURES / "checking.json").read_text(encoding="utf-8"))
        self.assertEqual(checking, json.loads(json.dumps(derive_checking())))
        cases = checking["cases"]
        self.assertEqual([[lost, won] for lost, won, shown in checking["shown"]], [[lost, won] for lost, won, value in checking["chances"]])
        self.assertEqual([row for row in checking["shown"] if row[:2] in ([5, 0], [3, 3], [1, 4], [0, 0], [12, 0], [40, 0])], [[0, 0, "1.0000"], [1, 4, "0.9688"], [3, 3, "0.6562"], [5, 0, "0.0312"], [12, 0, "0.0002"], [40, 0, "0.0000"]],
                         "a chance of 1 / 32 lies just between 0.0312 and 0.0313, and Python prints the even one")
        self.assertEqual([len(checking["chances"]), max(lost + won for lost, won, value in checking["chances"]), len(cases), len(MADE) * len(ALPHAS), sum(1 for row in cases if row[2] != row[3]), sum(1 for row in cases if row[3] != row[5]),
                          sum(1 for row in cases if row[4] != row[3]), sum(1 for row in cases[-40:] if row[3] != row[5]), checking["refused"]],
                         [177, 40, 85, 45, 35, 13, 0, 5, [[[-1, 3], {"error": "ValueError"}], [[3, -1], {"error": "ValueError"}], [[-1, -1], {"error": "ValueError"}]]])


if __name__ == "__main__":
    unittest.main()
