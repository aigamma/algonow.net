"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every front is compared with
one found another way, by sorting once and walking the costs upward
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, front_another_way, front_of_three_another_way, names_of, run_alone, run_source_alone
from pareto_front import practice_answer
from pareto_front.solution import CONFIGS, TARGET, beaten_by, beats, best_shipped, cheapest_reaching, front

BY_NAME = {config["name"]: config for config in CONFIGS}
FRONT = ["small", "small-rag", "small-rag-8k", "medium", "medium-rag", "large-rag"]


def config(name, accuracy, cost):
    return {"name": name, "accuracy": accuracy, "cost": cost}


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_eight_configurations_in_order_of_cost(self):
        self.assertEqual(names_of(CONFIGS), ["small", "small-rag", "small-rag-8k", "medium", "medium-rag", "medium-rag-8k", "large", "large-rag"])
        costs = [each["cost"] for each in CONFIGS]
        accuracies = [each["accuracy"] for each in CONFIGS]
        self.assertEqual(costs, sorted(costs), "written from the cheapest to the dearest")
        self.assertEqual(len(set(costs)), 8)
        self.assertNotEqual(accuracies, sorted(accuracies), "and the accuracy does not rise all the way with the cost")
        self.assertEqual([name for name, each in BY_NAME.items() if each["accuracy"] < max(other["accuracy"] for other in CONFIGS if other["cost"] < each["cost"] or other is each)],
                         ["medium-rag-8k", "large"], "two configurations are less accurate than a cheaper one")
        self.assertEqual(TARGET, 85.0)

    def test_a_pair_of_numbers_is_compared_from_the_left(self):
        self.assertLess((1.9, -86.0), (2.6, -85.5), "the cost decides first")
        self.assertLess((1.9, -86.0), (1.9, -85.0), "and of two equal costs the higher accuracy, written with a minus sign, comes first")
        self.assertFalse((1.9, -86.0) < (1.9, -86.0))
        self.assertIs(86.0 >= 85.5 and 1.9 <= 2.6, True)
        self.assertIs(86.0 > 86.0 or 1.9 < 1.9, False)
        self.assertEqual(sorted([config("b", 1, 2.0), config("a", 1, 2.0), config("c", 1, 1.0)], key=lambda each: (each["cost"], each["name"]))[0]["name"], "c")

    def test_beats_needs_no_worse_on_both_counts_and_better_on_one(self):
        base = config("base", 80.0, 2.0)
        self.assertTrue(beats(config("x", 81.0, 1.5), base), "better on both counts")
        self.assertTrue(beats(config("x", 80.0, 1.5), base), "as accurate, and cheaper")
        self.assertTrue(beats(config("x", 81.0, 2.0), base), "as costly, and more accurate")
        self.assertFalse(beats(config("x", 80.0, 2.0), base), "a twin does not beat its twin")
        self.assertFalse(beats(base, base))
        self.assertFalse(beats(config("x", 85.0, 2.5), base), "more accurate and dearer: neither beats the other")
        self.assertFalse(beats(base, config("x", 85.0, 2.5)))
        self.assertFalse(beats(config("x", 79.0, 1.0), base), "cheaper and less accurate")
        self.assertFalse(beats(config("x", 79.0, 2.5), base), "worse on both counts")
        self.assertTrue(beats(BY_NAME["medium-rag"], BY_NAME["large"]) and beats(BY_NAME["medium-rag"], BY_NAME["medium-rag-8k"]))
        self.assertFalse(beats(BY_NAME["large-rag"], BY_NAME["medium-rag"]) or beats(BY_NAME["medium-rag"], BY_NAME["large-rag"]))
        for one in CONFIGS:
            for other in CONFIGS:
                self.assertFalse(beats(one, other) and beats(other, one), "never both ways")

    def test_what_shipped_is_the_most_accurate_one_whatever_it_costs(self):
        self.assertEqual(best_shipped(CONFIGS)["name"], "large-rag")
        self.assertEqual(best_shipped(CONFIGS[:5])["name"], "medium-rag")
        self.assertEqual(best_shipped([config("a", 80.0, 9.0), config("b", 80.0, 1.0)])["name"], "a", "of two equal accuracies the first in the list, though it costs nine times as much")
        dear = [config("a", 80.0, 1.0), config("b", 80.1, 1000.0)]
        self.assertEqual(best_shipped(dear)["name"], "b", "a tenth of a point is worth any price to it")
        self.assertIs(best_shipped(CONFIGS), CONFIGS[7])

    def test_beaten_by_names_the_cheapest_configuration_that_beats_one(self):
        self.assertEqual({each["name"]: (beaten_by(each, CONFIGS) or {"name": None})["name"] for each in CONFIGS},
                         {"small": None, "small-rag": None, "small-rag-8k": None, "medium": None, "medium-rag": None, "medium-rag-8k": "medium-rag", "large": "medium-rag", "large-rag": None})
        some = [config("x", 70.0, 5.0), config("a", 75.0, 3.0), config("b", 90.0, 4.0), config("c", 72.0, 1.0)]
        self.assertEqual(beaten_by(some[0], some)["name"], "c", "three configurations beat x, and c is the cheapest of them")
        same_cost = [config("x", 70.0, 5.0), config("a", 75.0, 3.0), config("b", 90.0, 3.0)]
        self.assertEqual(beaten_by(same_cost[0], same_cost)["name"], "b", "of two that cost the same, the more accurate one")
        self.assertEqual(beaten_by(same_cost[0], list(reversed(same_cost)))["name"], "b")
        self.assertIsNone(beaten_by(same_cost[2], same_cost))
        self.assertIsNone(beaten_by(some[0], []))
        self.assertIs(beaten_by(BY_NAME["large"], CONFIGS), BY_NAME["medium-rag"], "the configuration itself comes back, not a copy")

    def test_the_front_is_what_no_other_configuration_beats(self):
        kept = front(CONFIGS)
        self.assertEqual(names_of(kept), FRONT)
        self.assertEqual(names_of(kept), front_another_way(CONFIGS))
        self.assertEqual([each["cost"] for each in kept], sorted(each["cost"] for each in kept), "cheapest first")
        self.assertEqual([each["accuracy"] for each in kept], sorted(each["accuracy"] for each in kept), "and along the front, more money always buys more accuracy")
        for each in CONFIGS:
            self.assertEqual(each in kept, beaten_by(each, CONFIGS) is None)
        for count in range(9):
            self.assertEqual(names_of(front(CONFIGS[:count])), front_another_way(CONFIGS[:count]))
        self.assertEqual(front([]), [])
        self.assertEqual(names_of(front(CONFIGS[6:7])), ["large"], "alone, anything is on the front")

    def test_twins_stay_together_and_equal_accuracy_keeps_the_cheapest(self):
        twins = [config("b", 80.0, 2.0), config("a", 80.0, 2.0), config("c", 70.0, 1.0)]
        self.assertEqual(names_of(front(twins)), ["c", "a", "b"], "neither twin beats the other, so both stay, in the order of their names")
        flat = [config("a", 80.0, 3.0), config("b", 80.0, 1.0), config("c", 80.0, 2.0)]
        self.assertEqual(names_of(front(flat)), ["b"], "of equal accuracies only the cheapest is left")
        level = [config("a", 70.0, 2.0), config("b", 80.0, 2.0), config("c", 90.0, 2.0)]
        self.assertEqual(names_of(front(level)), ["c"], "and of equal costs only the most accurate")
        for some in (twins, flat, level, twins + flat, flat + level + twins):
            renamed = [config(f"n{place}", each["accuracy"], each["cost"]) for place, each in enumerate(some)]
            self.assertEqual(names_of(front(renamed)), front_another_way(renamed))

    def test_the_order_of_the_list_does_not_matter(self):
        mixed = list(CONFIGS)
        random.Random(11).shuffle(mixed)
        self.assertNotEqual(names_of(mixed), names_of(CONFIGS))
        self.assertEqual(names_of(front(mixed)), FRONT)
        self.assertEqual(names_of(front(list(reversed(CONFIGS)))), FRONT)
        self.assertEqual(cheapest_reaching(mixed, TARGET)["name"], "medium-rag")

    def test_the_cheapest_configuration_that_is_accurate_enough(self):
        picks = {target: (cheapest_reaching(CONFIGS, target) or {"name": None})["name"] for target in (0.0, 70.0, 71.0, 71.1, 79.0, 80.0, 85.0, 85.5, 86.0, 86.1, 86.4, 86.5, 100.0)}
        self.assertEqual(picks, {0.0: "small", 70.0: "small", 71.0: "small", 71.1: "small-rag", 79.0: "small-rag-8k", 80.0: "medium", 85.0: "medium-rag", 85.5: "medium-rag",
                                 86.0: "medium-rag", 86.1: "large-rag", 86.4: "large-rag", 86.5: None, 100.0: None})
        self.assertEqual(cheapest_reaching(CONFIGS, 84.0)["name"], "medium-rag", "large reaches 84.0 too, and is never picked: it is not on the front")
        self.assertIsNone(cheapest_reaching([], 50.0))
        self.assertIs(cheapest_reaching(CONFIGS, TARGET), BY_NAME["medium-rag"])

    def test_the_two_choices_are_both_on_the_front_and_4_20_apart(self):
        old, new = best_shipped(CONFIGS), cheapest_reaching(CONFIGS, TARGET)
        self.assertEqual((old["name"], new["name"]), ("large-rag", "medium-rag"))
        self.assertEqual((round(old["accuracy"] - new["accuracy"], 1), round(old["cost"] - new["cost"], 2)), (0.4, 4.2))
        self.assertTrue(old in front(CONFIGS) and new in front(CONFIGS))
        self.assertGreater(old["cost"] / new["cost"], 3.2, "more than three times the cost")
        by_ratio = max(CONFIGS, key=lambda each: each["accuracy"] / each["cost"])
        self.assertEqual((by_ratio["name"], by_ratio["accuracy"]), ("small", 71.0), "accuracy for a dollar would pick the cheapest one, fourteen points under the target")

    def test_inputs_are_not_modified_and_every_call_returns_a_new_list(self):
        configs = copy.deepcopy(CONFIGS)
        first, second = front(CONFIGS), front(CONFIGS)
        self.assertEqual(first, second)
        self.assertIsNot(first, second)
        self.assertIs(first[0], CONFIGS[0], "the configurations themselves are handed on")
        best_shipped(CONFIGS)
        cheapest_reaching(CONFIGS, TARGET)
        beaten_by(CONFIGS[6], CONFIGS)
        practice_answer.front(practice_answer.CONFIGS)
        self.assertEqual(CONFIGS, configs)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its beats replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def beats(one, other):")
        end = starter.index("def beaten_by(config, configs):")
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def version(self, no_worse, better):
        return f'''def beats(one, other):
    no_worse = {no_worse}
    better = {better}
    return no_worse and better'''

    THREE = 'one["accuracy"] >= other["accuracy"] and one["cost"] <= other["cost"] and one["seconds"] <= other["seconds"]'
    ONE = 'one["accuracy"] > other["accuracy"] or one["cost"] < other["cost"] or one["seconds"] < other["seconds"]'

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: large takes 0.8 seconds, less than every configuration that is as accurate, so nothing beats it on all three; on the front: small small-rag small-rag-8k medium medium-rag large-rag\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_wants_the_winner_better_on_all_three(self):
        strict = self.version('one["accuracy"] > other["accuracy"] and one["cost"] < other["cost"] and one["seconds"] < other["seconds"]', "True")
        self.assertEqual(self.first_line_of(strict), "NOT OK: equal in accuracy and cost, the one that takes 1.0 seconds beats the one that takes 1.4, and not the other way round")

    def test_starter_check_catches_a_version_that_takes_more_seconds_for_better(self):
        slow = self.version(self.THREE.replace('one["seconds"] <= other["seconds"]', 'one["seconds"] >= other["seconds"]'), self.ONE.replace('one["seconds"] < other["seconds"]', 'one["seconds"] > other["seconds"]'))
        self.assertTrue(self.first_line_of(slow).startswith("NOT OK: large takes 0.8 seconds"))

    def test_starter_check_catches_a_version_that_counts_the_seconds_only_as_a_way_to_be_better(self):
        half = self.version('one["accuracy"] >= other["accuracy"] and one["cost"] <= other["cost"]', self.ONE)
        self.assertTrue(self.first_line_of(half).startswith("NOT OK: large takes 0.8 seconds"))

    def test_starter_check_catches_a_version_that_counts_the_seconds_only_as_a_way_to_be_worse(self):
        other_half = self.version(self.THREE, 'one["accuracy"] > other["accuracy"] or one["cost"] < other["cost"]')
        self.assertEqual(self.first_line_of(other_half), "NOT OK: equal in accuracy and cost, the one that takes 1.0 seconds beats the one that takes 1.4, and not the other way round")

    def test_starter_check_catches_a_version_in_which_one_good_count_is_enough(self):
        loose = self.version(self.THREE.replace(" and ", " or "), self.ONE)
        self.assertTrue(self.first_line_of(loose).startswith("NOT OK: large takes 0.8 seconds") or self.first_line_of(loose).startswith("NOT OK: seven are on the front"))

    def test_starter_check_catches_a_version_in_which_a_configuration_beats_its_equal(self):
        self.assertEqual(self.first_line_of(self.version(self.THREE, "True")),
                         "NOT OK: large takes 0.8 seconds, less than every configuration that is as accurate, so nothing beats it on all three; on the front: ",
                         "every configuration is its own equal, so each one beats itself and the front is empty")

    def test_a_version_that_compares_three_numbers_at_once_also_prints_the_expected_output(self):
        other = '''def beats(one, other):
    mine = (-one["accuracy"], one["cost"], one["seconds"])
    theirs = (-other["accuracy"], other["cost"], other["seconds"])
    for place in range(3):
        if mine[place] > theirs[place]:
            return False
    return mine != theirs'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_counts_the_seconds_as_a_third_thing_to_be_better_or_worse_on(self):
        three, both = practice_answer.CONFIGS, practice_answer.beats
        self.assertEqual([{key: value for key, value in each.items() if key != "seconds"} for each in three], CONFIGS, "the practice has the eight configurations of the worked example")
        self.assertEqual([each["seconds"] for each in three], [0.4, 0.6, 0.9, 0.7, 1.0, 1.5, 0.8, 1.2])
        kept = practice_answer.front(three)
        self.assertEqual(names_of(kept), ["small", "small-rag", "small-rag-8k", "medium", "medium-rag", "large", "large-rag"])
        self.assertEqual(names_of(kept), front_of_three_another_way(three))
        self.assertEqual(practice_answer.beaten_by(three[5], three)["name"], "medium-rag")
        self.assertIsNone(practice_answer.beaten_by(three[6], three), "large is back: every configuration that is as accurate takes longer")
        fast = {"name": "f", "accuracy": 80.0, "cost": 2.0, "seconds": 1.0}
        for accuracy, cost, seconds, verdict in ((80.0, 2.0, 1.0, False), (80.0, 2.0, 1.4, True), (80.0, 2.0, 0.9, False), (79.0, 2.0, 1.0, True), (81.0, 2.0, 1.4, False), (79.0, 2.5, 1.4, True), (80.0, 1.9, 1.4, False)):
            self.assertIs(both(fast, {"name": "o", "accuracy": accuracy, "cost": cost, "seconds": seconds}), verdict, (accuracy, cost, seconds))
        for one in three:
            for other in three:
                self.assertFalse(both(one, other) and both(other, one))
        self.assertEqual(practice_answer.names(three[:2]), "small small-rag")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def beats(one, other):"))
        self.assertEqual(segment(answer, "def beaten_by(config, configs):"), segment(starter, "def beaten_by(config, configs):"))
        self.assertEqual(segment(starter, "def beaten_by(config, configs):", "def names(configs):"), segment(text, "def beaten_by(config, configs):", "def cheapest_reaching("), "the practice has the worked example's beaten_by and front, unchanged")
        self.assertEqual(segment(starter, "    no_worse =", "def beaten_by("), segment(text, "    no_worse =", "def beaten_by("), "and its beats as the place to start from")


def derive_trace():
    """Everything the animation shows, from the real functions: every
    configuration with whether it is on the front and what beats it, the
    front, the two choices and what lies between them, and the practice
    variation."""
    old, new = best_shipped(CONFIGS), cheapest_reaching(CONFIGS, TARGET)
    kept = names_of(front(CONFIGS))
    three = names_of(practice_answer.front(practice_answer.CONFIGS))
    rows = []
    for each in CONFIGS:
        winner = beaten_by(each, CONFIGS)
        rows.append({"name": each["name"], "accuracy": each["accuracy"], "cost": each["cost"], "onFront": winner is None, "beatenBy": None if winner is None else winner["name"]})
    return {
        "target": TARGET,
        "configs": rows,
        "front": kept,
        "shipped": {"name": old["name"], "accuracy": old["accuracy"], "cost": old["cost"]},
        "rule": {"name": new["name"], "accuracy": new["accuracy"], "cost": new["cost"]},
        "difference": {"points": round(old["accuracy"] - new["accuracy"], 1), "cost": round(old["cost"] - new["cost"], 2)},
        "practice": {"front": three, "back": [name for name in three if name not in kept]},
    }


class AnimationFixtures(unittest.TestCase):
    def test_configs_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "configs.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"target": TARGET, "configs": CONFIGS, "practice": {"configs": practice_answer.CONFIGS}})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
