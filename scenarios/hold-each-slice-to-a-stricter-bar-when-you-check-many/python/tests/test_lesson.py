"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the eight slices of the lesson, by hand, and on counts and chances
made for one purpose each; the chance of a slice is held against a count of
every way the questions could have fallen, and the flags against a second
calculation in whole numbers. The same functions on seeded releases, with and
without a real drop, are measured in test_measurements.py."""
import fractions
import itertools
import math
import random
import unittest

from lesson_support import PACKAGE, exact, expected, run_alone, run_source_alone
from stricter_bar import practice_answer, starter
from stricter_bar.solution import ALPHA, SLICES, all_together, chance, chances, each_alone, flagged

STUB = (PACKAGE / "starter.py").read_text(encoding="utf-8")
SHIPPED = STUB[STUB.index("def in_turn(values, alpha=ALPHA):"):STUB.index('if __name__ == "__main__":')]
FIRST = "NOT OK: in_turn flags {}; once billing is flagged, seven slices are open, so login is held to 0.05 / 7, and its chance of 0.0065 is under that\n"
SECOND = "NOT OK: in_turn flags {} of the chances 0.001, 0.03, 0.035 and 0.04; b is over its bar of 0.05 / 3, and that ends it: no slice after b is flagged\n"
THIRD = "NOT OK: in_turn flags {} of the chances 0.014, 0.5, 0.6 and 0.7; nothing is settled before the smallest, so it is held to 0.05 / 4, which is 0.0125\n"
FOURTH = "NOT OK: in_turn flags {} of late with 0.03 and early with 0.001; take the smallest chance first, whatever the order of the dictionary: then both pass\n"
FIFTH = "NOT OK: in_turn flags {} of the chances 0.001, 0.02 and 0.04; the bar gets looser with every slice that is flagged, and the last is held to 0.05 / 1\n"
VALUES = chances(SLICES)


def edited(body):
    """The starter with another body of in_turn."""
    assert STUB.count(SHIPPED) == 1
    return STUB.replace(SHIPPED, f"def in_turn(values, alpha=ALPHA):\n{body}\n\n\n")


def counted(lost, won):
    """The second calculation of a chance, for few questions: every way the changed questions could have fallen is
    gone through, and those with at least so many losses are counted."""
    ways = [way for way in itertools.product((0, 1), repeat=lost + won) if sum(way) >= lost]
    return len(ways) / 2 ** (lost + won)


def in_whole_numbers(values, alpha):
    """The second calculation of the flags in turn: each chance is multiplied by the number of slices that were open
    when its turn came, the largest product so far is kept, and a slice is flagged while that is at most alpha."""
    ordered = sorted(values.items(), key=lambda item: item[1])
    worst, names = fractions.Fraction(0), []
    for place, (name, value) in enumerate(ordered):
        worst = max(worst, fractions.Fraction(value) * (len(ordered) - place))
        if worst <= fractions.Fraction(alpha):
            names.append(name)
    return names


def seeded_values(rng):
    """A list of slices with chances of counts that a release could have, in a shuffled order."""
    pairs = [(f"s{number}", chance(rng.randint(3, 16), rng.randint(0, 6))) for number in range(rng.randint(1, 8))]
    rng.shuffle(pairs)
    return dict(pairs)


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_eight_slices_with_the_questions_that_the_new_model_lost_and_won(self):
        self.assertEqual([list(SLICES), list(SLICES.values()), sum(lost for lost, won in SLICES.values()), sum(won for lost, won in SLICES.values()), ALPHA, min(lost + won for lost, won in SLICES.values()), max(lost + won for lost, won in SLICES.values())],
                         [["billing", "returns", "login", "shipping", "invoices", "account", "refunds", "other"], [(15, 2), (5, 6), (12, 2), (9, 3), (7, 7), (9, 2), (4, 8), (6, 5)], 67, 35, 0.05, 11, 17],
                         "eight slices; in each, between 11 and 17 questions changed, 67 lost and 35 won in all")

    def test_the_python_constructs_do_what_the_page_says(self):
        pairs = []
        for name, (lost, won) in {"one": (3, 1), "two": (0, 5)}.items():
            pairs.append([name, lost, won])
        marks = {"b": 0.5, "a": 0.1, "c": 0.1}
        self.assertEqual([math.comb(4, 2), math.comb(5, 0), math.comb(5, 5), math.comb(3, 5), list(range(3, 6)), list(range(4, 4)), 2 ** 10, 6 / 2 ** 3, pairs, sorted(marks, key=marks.get), not {}, not {"a": 1}, f"{0.0064697265625:<8.4f}|", f"{15:>4}|",
                          f"{2:>5}|", "flagged" if "a" in ["a"] else "-", "flagged" if "b" in ["a"] else "-", str(0.05 / 8), f"{0.05 / 7:<9.5f}|", ", ".join(["billing", "login"]), repr({"a": (1, 2)})],
                         [6, 1, 1, 0, [3, 4, 5], [], 1024, 0.75, [["one", 3, 1], ["two", 0, 5]], ["a", "c", "b"], True, False, "0.0065  |", "  15|", "    2|", "flagged", "-", "0.00625", "0.00714  |", "billing, login", "{'a': (1, 2)}"],
                         "comb counts the ways to choose; range with two ends stops before the second; a slash between whole numbers gives a number with a fraction; sorted with the get of a dictionary as its key puts the names in the order of their values, "
                         "and equal values stay in the order of the dictionary")
        with self.assertRaises(ValueError):
            math.comb(3, -1)

    def test_chance_is_the_share_of_the_ways_with_at_least_so_many_losses(self):
        self.assertEqual([chance(3, 0), chance(1, 1), chance(0, 3), chance(0, 0), chance(2, 0), chance(2, 1), chance(1, 0), chance(0, 1), chance(15, 2), chance(12, 2), chance(9, 2), chance(9, 3), chance(6, 5), chance(7, 7), chance(5, 6), chance(4, 8)],
                         [1 / 8, 3 / 4, 1.0, 1.0, 1 / 4, 4 / 8, 1 / 2, 1.0, 154 / 131072, 106 / 16384, 67 / 2048, 299 / 4096, 1024 / 2048, 9908 / 16384, 1486 / 2048, 3797 / 4096],
                         "three losses in three tosses are one way in eight; at least fifteen losses among seventeen changed questions are 136 + 17 + 1 ways of 131,072")
        self.assertEqual([math.comb(17, 15), math.comb(17, 16), math.comb(14, 12), math.comb(14, 13), math.comb(11, 9), math.comb(11, 10), math.comb(12, 9), math.comb(12, 10), math.comb(12, 11), 2 ** 17, 2 ** 14, 2 ** 11, 2 ** 12],
                         [136, 17, 91, 14, 55, 11, 220, 66, 12, 131072, 16384, 2048, 4096])
        rng = random.Random(1692)
        for _ in range(300):
            lost, won = rng.randint(0, 30), rng.randint(0, 30)
            self.assertEqual(chance(lost, won), float(exact(lost, won)), (lost, won))
            if lost + won <= 50:
                self.assertEqual(fractions.Fraction(chance(lost, won)), exact(lost, won), (lost, won))
        for lost in range(7):
            for won in range(7):
                self.assertEqual(chance(lost, won), counted(lost, won), (lost, won))
        self.assertIsInstance(chance(3, 1), float)

    def test_chance_falls_as_the_losses_grow_and_adds_up_to_one_with_its_mirror(self):
        self.assertEqual([[chance(lost, 12 - lost) for lost in range(13)] == sorted([chance(lost, 12 - lost) for lost in range(13)], reverse=True), len({chance(lost, 12 - lost) for lost in range(13)}), chance(9, 3) + chance(4, 8), chance(15, 2) + chance(3, 14),
                          chance(6, 5), chance(5, 6) + chance(7, 4), chance(12, 0), chance(0, 12)],
                         [True, 13, 1.0, 1.0, 0.5, 1.0, 1 / 4096, 1.0],
                         "with twelve changed questions every loss more makes the chance smaller; at least nine losses and at most three are all the ways there are, so the two chances add up to one")
        rng = random.Random(1693)
        for _ in range(200):
            lost, won = rng.randint(1, 20), rng.randint(0, 20)
            self.assertEqual(chance(lost, won) + chance(won + 1, lost - 1), 1.0, (lost, won))
            self.assertLess(chance(lost + 1, won), chance(lost, won + 1), (lost, won))

    def test_chance_refuses_a_negative_count(self):
        for given in ((-1, 3), (3, -1), (-1, -1), (-5, 2)):
            with self.assertRaises(ValueError) as caught:
                chance(*given)
            self.assertEqual(str(caught.exception), "a count of questions cannot be negative", given)
        with self.assertRaises(TypeError):
            chance(1.5, 2)

    def test_chances_gives_each_slice_its_chance_by_its_name(self):
        slices = {"b": (3, 0), "a": (1, 1), "none": (0, 0)}
        got = chances(slices)
        self.assertEqual([got, list(got), chances({}), list(VALUES), VALUES == {name: chance(lost, won) for name, (lost, won) in SLICES.items()}, chances(slices) is not chances(slices), slices],
                         [{"b": 0.125, "a": 0.75, "none": 1.0}, ["b", "a", "none"], {}, list(SLICES), True, True, {"b": (3, 0), "a": (1, 1), "none": (0, 0)}],
                         "the chances come under the names of the slices, in the order of the slices, in a new dictionary")

    def test_flagged_gives_the_slices_at_or_under_the_bar_the_smallest_first(self):
        values = {"d": 0.5, "a": 0.03, "c": 0.03, "b": 0.001, "e": 0.0}
        self.assertEqual([flagged(values, 0.05), flagged(values, 0.03), flagged(values, 0.0299), flagged(values, 0.0), flagged(values, 1.0), flagged(values, -0.1), flagged({}, 0.05), flagged({"only": 0.05}, 0.05), flagged({"only": 0.0500001}, 0.05), values],
                         [["e", "b", "a", "c"], ["e", "b", "a", "c"], ["e", "b"], ["e"], ["e", "b", "a", "c", "d"], [], [], ["only"], [], {"d": 0.5, "a": 0.03, "c": 0.03, "b": 0.001, "e": 0.0}],
                         "a chance that is the bar is flagged; the names come from the smallest chance on, and two equal chances in the order of the dictionary")

    def test_as_shipped_three_of_eight_slices_are_flagged_each_held_to_five_in_a_hundred(self):
        self.assertEqual([each_alone(VALUES), [round(VALUES[name], 4) for name in each_alone(VALUES)], round(VALUES["shipping"], 4), each_alone(VALUES, 0.1), each_alone(VALUES, 0.03), each_alone(VALUES, 0.001), each_alone({}), each_alone(VALUES) == flagged(VALUES, 0.05),
                          sorted(VALUES, key=VALUES.get)],
                         [["billing", "login", "account"], [0.0012, 0.0065, 0.0327], 0.073, ["billing", "login", "account", "shipping"], ["billing", "login"], [], [], True,
                          ["billing", "login", "account", "shipping", "other", "invoices", "returns", "refunds"]],
                         "billing, login and account are each under 0.05 by themselves, and shipping with 0.073 is not")

    def test_with_the_rule_one_of_eight_slices_is_flagged_each_held_to_five_in_a_hundred_over_eight(self):
        self.assertEqual([all_together(VALUES), 0.05 / 8, VALUES["billing"] <= 0.00625, VALUES["login"] > 0.00625, round(VALUES["login"] - 0.00625, 5), all_together(VALUES, 0.4), all_together(VALUES, 0.0516), all_together(VALUES, 0.0518), all_together(VALUES, 0.009),
                          all_together({}), all_together({"only": 0.05}), all_together({"only": 0.0500001}), all_together({"a": 0.025, "b": 0.0250001})],
                         [["billing"], 0.00625, True, True, 0.00022, ["billing", "login", "account"], ["billing"], ["billing", "login"], [], [], ["only"], [], ["a"]],
                         "the bar is 0.05 / 8 = 0.00625: billing with 0.0012 is under it, and login with 0.0065 is over it by 0.0002; one slice alone is held to the whole 0.05")
        rng = random.Random(1694)
        for _ in range(300):
            values, alpha = seeded_values(rng), rng.choice([0.05, 0.1, 0.01, 0.2])
            got = all_together(values, alpha)
            self.assertEqual(got, flagged(values, alpha / len(values)), (values, alpha))
            self.assertEqual(sorted(got), sorted(name for name, value in values.items() if fractions.Fraction(value) * len(values) <= fractions.Fraction(alpha)), (values, alpha))
            self.assertTrue(set(got) <= set(each_alone(values, alpha)), (values, alpha))

    def test_eight_bars_of_the_rule_add_up_to_five_in_a_hundred_and_eight_bars_as_shipped_to_forty(self):
        self.assertEqual([8 * (0.05 / 8), round(8 * 0.05, 10), round(1 - 0.95 ** 8, 4), round(1 - (1 - 0.05 / 8) ** 8, 4), round(1 - 0.95 ** 20, 4), 1 - 0.95 ** 1 < 0.0500001],
                         [0.05, 0.4, 0.3366, 0.0489, 0.6415, True],
                         "if each of eight checks is wrong one time in twenty and the slices have nothing to do with each other, at least one is wrong in 34 of 100 releases; with each held to 0.05 / 8 the eight chances add up to 0.05, so that at least one is "
                         "wrong in 5 of 100 at most, whatever the slices have to do with each other")

    def test_inputs_are_not_modified(self):
        before = repr(SLICES)
        values = chances(SLICES)
        kept = repr(values)
        each_alone(values)
        all_together(values)
        flagged(values, 0.5).append("more")
        self.assertEqual([repr(SLICES), repr(values), flagged(values, 0.5), each_alone(values) is not each_alone(values)], [before, kept, ["billing", "login", "account", "shipping", "other"], True])


class PracticeVariation(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), FIRST.format("['billing']"))

    def test_starter_as_shipped_flags_as_the_worked_example_flags(self):
        self.assertEqual([list(starter.SLICES.items()), starter.ALPHA, list(practice_answer.SLICES.items()), practice_answer.ALPHA, starter.in_turn(starter.chances(starter.SLICES)), starter.in_turn({}), practice_answer.in_turn({})],
                         [list(SLICES.items()), ALPHA, list(SLICES.items()), ALPHA, ["billing"], [], []],
                         "the practice file has the slices of the worked example, in their order; as shipped in_turn flags billing alone, as the rule of the worked example does")
        rng = random.Random(1695)
        compared = 0
        for module in (starter, practice_answer):
            for _ in range(150):
                lost, won = rng.randint(-1, 20), rng.randint(-1, 20)
                told = []
                for function in (chance, module.chance):
                    try:
                        told.append(function(lost, won))
                    except ValueError as error:
                        told.append(str(error))
                self.assertEqual(told[0], told[1], (module.__name__, lost, won))
                values, alpha = seeded_values(rng), rng.choice([0.05, 0.1, 0.01, 0.2])
                slices = {name: (rng.randint(0, 9), rng.randint(0, 9)) for name in values}
                self.assertEqual(module.chances(slices), chances(slices), (module.__name__, slices))
                if module is starter:
                    self.assertEqual(module.in_turn(values, alpha), all_together(values, alpha), (values, alpha))
                compared += 1
        self.assertEqual(compared, 300)

    def test_starter_check_catches_a_version_that_does_not_stop_at_the_first_slice_over_its_bar(self):
        body = "    names = []\n    for place, name in enumerate(sorted(values, key=values.get)):\n        if values[name] <= alpha / (len(values) - place):\n            names.append(name)\n    return names"
        result = run_source_alone(edited(body))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", SECOND.format("['a', 'd']")])

    def test_starter_check_catches_a_version_whose_first_bar_is_too_loose_and_one_whose_bars_get_stricter(self):
        loose = ("    names = []\n    for name in sorted(values, key=values.get):\n        if values[name] > alpha / (len(values) - len(names) - 1):\n            break\n        names.append(name)\n    return names")
        result = run_source_alone(edited(loose))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", THIRD.format("['a']")])
        stricter = "    names = []\n    for name in sorted(values, key=values.get):\n        if values[name] > alpha / (len(names) + 1):\n            break\n        names.append(name)\n    return names"
        result = run_source_alone(edited(stricter))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", THIRD.format("['a']")])

    def test_starter_check_catches_a_version_that_goes_in_the_order_of_the_dictionary(self):
        body = "    names = []\n    for name in values:\n        if values[name] <= alpha / (len(values) - len(names)):\n            names.append(name)\n    return names"
        result = run_source_alone(edited(body))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", FOURTH.format("['early']")])

    def test_starter_check_catches_a_version_that_loosens_the_bar_once_and_not_again(self):
        body = ("    names = []\n    bar = alpha / len(values)\n    for name in sorted(values, key=values.get):\n        if values[name] > bar:\n            break\n        names.append(name)\n        bar = alpha / (len(values) - 1)\n    return names")
        result = run_source_alone(edited(body))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", FIFTH.format("['a', 'b']")])

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        counted_places = "    names = []\n    for place, name in enumerate(sorted(values, key=values.get)):\n        if values[name] > alpha / (len(values) - place):\n            break\n        names.append(name)\n    return names"
        no_break = "    names = []\n    for name in sorted(values, key=values.get):\n        if values[name] <= alpha / (len(values) - len(names)):\n            names.append(name)\n    return names"
        with_while = ("    ordered = sorted(values, key=values.get)\n    place = 0\n    while place < len(ordered) and values[ordered[place]] <= alpha / (len(ordered) - place):\n        place += 1\n    return ordered[:place]")
        for body in (counted_places, no_break, with_while):
            result = run_source_alone(edited(body))
            self.assertEqual([result.returncode, result.stderr], [0, ""], result.stdout)
            self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))
        self.assertEqual(expected("expected-practice-output.txt").splitlines()[-2:], ["flagged in turn: billing, login", "OK"])
        self.assertIn("Expected:   flagged in turn: billing, login\n", STUB)

    def test_answer_flags_in_turn_each_slice_held_to_five_in_a_hundred_over_the_slices_still_open(self):
        turn = practice_answer.in_turn
        self.assertEqual([turn(VALUES), [0.05 / 8 < VALUES["login"] <= 0.05 / 7, VALUES["account"] > 0.05 / 6], turn({"a": 0.001, "b": 0.03, "c": 0.035, "d": 0.04}), turn({"a": 0.014, "b": 0.5, "c": 0.6, "d": 0.7}), turn({"late": 0.03, "early": 0.001}),
                          turn({"a": 0.001, "b": 0.02, "c": 0.04}), turn({}), turn({"only": 0.05}), turn({"only": 0.0500001}), turn({"first": 0.02, "second": 0.02}), turn({"first": 0.03, "second": 0.03}), turn(VALUES, 0.4), turn(VALUES, 0.01), turn(VALUES, 0.009),
                          turn({"x": 0.012, "y": 0.0166, "z": 0.0251, "w": 0.04}), turn({"x": 0.012, "y": 0.0166, "z": 0.025, "w": 0.06})],
                         [["billing", "login"], [True, True], ["a"], [], ["early", "late"], ["a", "b", "c"], [], ["only"], [], ["first", "second"], [], ["billing", "login", "account", "shipping"], ["billing"], [],
                          ["x", "y"], ["x", "y", "z"]],
                         "billing is held to 0.05 / 8 and flagged; login is then held to 0.05 / 7 = 0.00714 and flagged; account is held to 0.05 / 6 and ends it. Of two equal chances of 0.03 neither is under 0.05 / 2")
        rng = random.Random(1696)
        more, again = 0, 0
        for _ in range(300):
            values, alpha = seeded_values(rng), rng.choice([0.05, 0.1, 0.01, 0.2])
            got = turn(values, alpha)
            self.assertEqual(got, in_whole_numbers(values, alpha), (values, alpha))
            self.assertTrue(set(all_together(values, alpha)) <= set(got) <= set(each_alone(values, alpha)), (values, alpha))
            self.assertEqual(got, sorted(values, key=values.get)[:len(got)], (values, alpha))
            more += len(got) > len(all_together(values, alpha))
            again += len(in_whole_numbers(values, alpha)) > sum(1 for value in values.values() if fractions.Fraction(value) * len(values) <= fractions.Fraction(alpha))
        self.assertEqual([more, again], [46, 46], "in 46 of the 300 seeded lists the slices flagged in turn are more than those flagged all together, by both calculations, and never fewer")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        head, rest = answer.split("# --- answer begins ---\n")
        region, tail = rest.split("# --- answer ends ---\n")
        stub_head, stub_rest = STUB.split("def in_turn(values, alpha=ALPHA):")
        stub_tail = stub_rest[stub_rest.index('if __name__ == "__main__":'):]
        self.assertEqual(head.split('"""', 2)[2], stub_head.split('"""', 2)[2])
        self.assertEqual(tail.lstrip("\n"), stub_tail)
        self.assertIn("def in_turn(values, alpha=ALPHA):", region)
        self.assertIn("break", region)
        self.assertNotIn("break", SHIPPED)


if __name__ == "__main__":
    unittest.main()
