"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every front is compared with
one found another way, by sorting once and walking the costs upward
(lesson_support.py). The last pin the page's animation, its further inputs
and the limits of what it can draw. The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import decimal
import itertools
import json
import math
import random
import re
import unittest
from fractions import Fraction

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


def derive_trace(data=None):
    """Everything the animation shows, from the real functions: every
    configuration with whether it is on the front and what beats it, the
    front, the two choices and what lies between them, and the practice
    variation. Of the lesson's own configurations, or of any input of the
    same fields, whose configurations the real functions are given in place
    of the lesson's."""
    if data is None:
        target, configs, timed = TARGET, CONFIGS, practice_answer.CONFIGS
    else:
        target, configs, timed = data["target"], data["configs"], data["practice"]["configs"]
    old, new = best_shipped(configs), cheapest_reaching(configs, target)
    kept = names_of(front(configs))
    three = names_of(practice_answer.front(timed))
    rows = []
    for each in configs:
        winner = beaten_by(each, configs)
        rows.append({"name": each["name"], "accuracy": each["accuracy"], "cost": each["cost"], "onFront": winner is None, "beatenBy": None if winner is None else winner["name"]})
    return {
        "target": target,
        "configs": rows,
        "front": kept,
        "shipped": {"name": old["name"], "accuracy": old["accuracy"], "cost": old["cost"]},
        "rule": {"name": new["name"], "accuracy": new["accuracy"], "cost": new["cost"]},
        "difference": {"points": round(old["accuracy"] - new["accuracy"], 1), "cost": round(old["cost"] - new["cost"], 2)},
        "practice": {"front": three, "back": [name for name in three if name not in kept]},
    }


# The limits of the figure (paretoFrontModel.js), mirrored in its order: the model refuses, with the first limit an
# input breaks, any configurations whose steps it cannot tell truthfully or whose picture it cannot hold.
PREFIX = "these configurations cannot be drawn truthfully: "
FIELDS = ["target", "configs", "practice"]
CONFIG_FIELDS = ["name", "accuracy", "cost"]
PRACTICE_FIELDS = ["name", "accuracy", "cost", "seconds"]
COUNT = 8                 # the title counts eight configurations
BEATEN = 2                # the caption says that the one that beats them is more accurate than either
CHAR, ASCENT, DESCENT = 6.3, 8.19, 2.31       # a character of the 10.5 px text, and how far it reaches above and below its baseline
GAP, DOT, RING, STEP, LINE = 1, 4, 10, 0.75, 0.5
AREA = {"left": 104, "right": 872, "bottom": 306}
PLOT_X, PER_DOLLAR, PLOT_BOTTOM, FLOOR, PER_POINT, TOP = 110, 115, 300, 70, 230 / 18, 88
PLOT_RIGHT = PLOT_X + 6.6 * PER_DOLLAR
NAME_AT = {"small": [-9, 4, "right"], "small-rag": [-9, 4, "right"], "small-rag-8k": [9, 14, "left"], "medium": [9, 15, "left"],
           "medium-rag": [0, -14, "center"], "medium-rag-8k": [9, 18, "left"], "large": [9, 4, "left"], "large-rag": [0, -14, "center"]}
ABOVE, BESIDE = [0, -14, "center"], [9, 4, "left"]
DURATION = {"intro": 4.2, "shipped": 4.2, "beaten": 4.8, "front": 4.6, "target": 4.6, "totals": 4.2, "practice": 4.4}
LIMITS = ["fields", "target", "configs", "config", "names", "twice", "accuracy", "cost", "costs", "practice", "seconds", "reach",
          "beaten", "winner", "even", "walk", "rule", "back",
          "area", "texts", "text-dot", "text-ring", "text-steps", "text-line", "name-dashes", "dots", "dot-ring", "dot-steps"]
FURTHER_CAPTIONS = [
    [
        "8 configurations of one assistant, each with its accuracy and its cost for a thousand requests.",
        "The report that shipped listed them by accuracy, and the first one was taken: xl-index, 85.3 at 6.20.",
        "base-think and xl are beaten on both counts: base-index is more accurate than either, and costs less.",
        "The other 6 are the front. Along it, more money always buys more accuracy, and nothing off it is worth choosing.",
        "The assistant needs 82.0. The cheapest configuration on the front that reaches it is base-index, 83.1 at 1.70.",
        "That is 2.2 points less than what shipped, for 4.50 less a thousand requests.",
        "Practice variation: count the seconds of a reply too. Then xl is back on the front, and 7 of 8 are on it.",
    ],
    [
        "8 configurations of one assistant, each with its accuracy and its cost for a thousand requests.",
        "The report that shipped listed them by accuracy, and the first one was taken: big-tuned, 84.6 at 5.30.",
        "mid and big are beaten on both counts: small-shots is more accurate than either, and costs less.",
        "The other 6 are the front. Along it, more money always buys more accuracy, and nothing off it is worth choosing.",
        "The assistant needs 82.5. The cheapest configuration on the front that reaches it is mid-tuned, 83.0 at 2.60.",
        "That is 1.6 points less than what shipped, for 2.70 less a thousand requests.",
        "Practice variation: count the seconds of a reply too. Then mid is back on the front, and 7 of 8 are on it.",
    ],
]
NAME = re.compile(r"[a-z0-9-]{1,16}")


def keyed(value, keys):
    """A mapping of exactly these keys, as JSON reads an object."""
    return isinstance(value, dict) and len(value) == len(keys) and all(key in value for key in keys)


def is_number(value):
    """A finite number, as JavaScript reads it from JSON: a bool is no number, and a whole number too large for a double
    is Infinity, which is not finite."""
    if not isinstance(value, (int, float)) or isinstance(value, bool):
        return False
    try:
        return math.isfinite(float(value))
    except OverflowError:
        return False


def joined(values):
    """Values joined as the captions join them: with commas, and the last with and."""
    words = [str(value) for value in values]
    return "".join(words) if len(words) < 2 else f"{', '.join(words[:-1])} and {words[-1]}"


def js_fixed(value, digits):
    """A number as JavaScript's toFixed writes it, for the finite numbers under 1e21 that the figure writes: rounded half
    away from zero on its exact value, and minus zero with no sign."""
    text = f"{decimal.Decimal(value).quantize(decimal.Decimal(1).scaleb(-digits), rounding=decimal.ROUND_HALF_UP):f}"
    return text[1:] if text.startswith("-") and decimal.Decimal(text) == 0 else text


def writes(value, places):
    """The number is exactly what its text with so many decimals says, as Number(value.toFixed(places)) === value."""
    return float(js_fixed(value, places)) == value


def x_of(cost):
    return PLOT_X + cost * PER_DOLLAR


def y_of(accuracy):
    return PLOT_BOTTOM - (accuracy - FLOOR) * PER_POINT


def captions_of(trace):
    """The figure's seven captions of a trace, with the seconds each is on show, as buildTimeline writes them."""
    configs, shipped, rule, difference, practice = trace["configs"], trace["shipped"], trace["rule"], trace["difference"], trace["practice"]
    beaten = [row for row in configs if not row["onFront"]]
    winners = list(dict.fromkeys(row["beatenBy"] for row in beaten))
    texts = [
        ("intro", f"{len(configs)} configurations of one assistant, each with its accuracy and its cost for a thousand requests."),
        ("shipped", f"The report that shipped listed them by accuracy, and the first one was taken: {shipped['name']}, {js_fixed(shipped['accuracy'], 1)} at {js_fixed(shipped['cost'], 2)}."),
        ("beaten", f"{joined([row['name'] for row in beaten])} are beaten on both counts: {joined(winners)} is more accurate than either, and costs less."),
        ("front", f"The other {len(trace['front'])} are the front. Along it, more money always buys more accuracy, and nothing off it is worth choosing."),
        ("target", f"The assistant needs {js_fixed(trace['target'], 1)}. The cheapest configuration on the front that reaches it is {rule['name']}, "
                   f"{js_fixed(rule['accuracy'], 1)} at {js_fixed(rule['cost'], 2)}."),
        ("totals", f"That is {js_fixed(difference['points'], 1)} points less than what shipped, for {js_fixed(difference['cost'], 2)} less a thousand requests."),
        ("practice", f"Practice variation: count the seconds of a reply too. Then {joined(practice['back'])} is back on the front, and {len(practice['front'])} of {len(configs)} are on it."),
    ]
    return [(kind, DURATION[kind], text) for kind, text in texts]


def foot_lines(trace):
    """The five lines at the foot of the finished picture, as drawScene writes them."""
    shipped, rule, difference, practice = trace["shipped"], trace["rule"], trace["difference"], trace["practice"]
    beaten = [row for row in trace["configs"] if not row["onFront"]]
    winners = list(dict.fromkeys(row["beatenBy"] for row in beaten))
    return [f"as shipped, the most accurate one: {shipped['name']}, {js_fixed(shipped['accuracy'], 1)} at {js_fixed(shipped['cost'], 2)}",
            f"{' and '.join(row['name'] for row in beaten)} are beaten on both counts by {' and '.join(winners)}: less accurate, and dearer",
            f"the cheapest on the front with {js_fixed(trace['target'], 1)} or more: {rule['name']}, {js_fixed(rule['accuracy'], 1)} at {js_fixed(rule['cost'], 2)}",
            f"{js_fixed(difference['points'], 1)} points less than what shipped, for {js_fixed(difference['cost'], 2)} less a thousand requests",
            f"practice: with the seconds counted, {' and '.join(practice['back'])} is back, and {len(practice['front'])} of {len(trace['configs'])} are on the front"]


def text_box(text, x, y, align):
    """The box of a text of 10.5 px, measured as the audits measure text."""
    width = len(text) * CHAR
    left = x - width / 2 if align == "center" else (x - width if align == "right" else x)
    return {"left": left, "right": left + width, "top": y - ASCENT, "bottom": y + DESCENT}


def apart(one, other):
    """How far apart two boxes stand: less than 0 when they overlap."""
    return max(other["left"] - one["right"], one["left"] - other["right"], other["top"] - one["bottom"], one["top"] - other["bottom"])


def from_circle(box, x, y, radius):
    """How far a box stands from a circle."""
    dx = max(box["left"] - x, 0, x - box["right"])
    dy = max(box["top"] - y, 0, y - box["bottom"])
    return math.sqrt(dx * dx + dy * dy) - radius


def crosses(box, x0, y0, x1, y1, by):
    """Whether the line from (x0, y0) to (x1, y1) enters a box widened by `by` on every side: Liang and Barsky's clipping."""
    start, end = 0, 1
    for p, q in ((x0 - x1, x0 - (box["left"] - by)), (x1 - x0, box["right"] + by - x0), (y0 - y1, y0 - (box["top"] - by)), (y1 - y0, box["bottom"] + by - y0)):
        if p == 0:
            if q < 0:
                return False
            continue
        r = q / p
        if p < 0:
            start = max(start, r)
        else:
            end = min(end, r)
        if start > end:
            return False
    return True


def picture_of(trace):
    """The texts and the marks of the finished picture, where the drawing puts them: the names and the label of the
    target, the points, the two rings, the steps of the front widened by half their width, the red lines and the dashed
    line of the target."""
    points = [dict(row, x=x_of(row["cost"]), y=y_of(row["accuracy"])) for row in trace["configs"]]
    by_name = {point["name"]: point for point in points}
    names = []
    for point in points:
        dx, dy, align = NAME_AT.get(point["name"]) or (ABOVE if point["onFront"] else BESIDE)
        names.append(text_box(point["name"], point["x"] + dx, point["y"] + dy, align))
    label = text_box(f"accurate enough: {js_fixed(trace['target'], 1)}", PLOT_X + 8, y_of(trace["target"]) - 6, "left")
    rings = [by_name[trace["shipped"]["name"]], by_name[trace["rule"]["name"]]]
    kept = [by_name[name] for name in trace["front"]]
    corners = [(kept[0]["x"], kept[0]["y"])]
    for place in range(1, len(kept)):
        corners += [(kept[place]["x"], kept[place - 1]["y"]), (kept[place]["x"], kept[place]["y"])]
    steps = [{"left": min(one[0], other[0]) - STEP, "right": max(one[0], other[0]) + STEP, "top": min(one[1], other[1]) - STEP, "bottom": max(one[1], other[1]) + STEP}
             for one, other in zip(corners, corners[1:])]
    lines = [(point, by_name[point["beatenBy"]]) for point in points if not point["onFront"]]
    dashes = {"left": PLOT_X, "right": PLOT_RIGHT, "top": y_of(trace["target"]), "bottom": y_of(trace["target"]) + 1}
    return points, names, label, rings, steps, lines, dashes


def clash_of(trace):
    """The key of the first clash of the finished picture, in the model's order, or None."""
    points, names, label, rings, steps, lines, dashes = picture_of(trace)
    texts = names + [label]
    if any(text["left"] < AREA["left"] or text["right"] > AREA["right"] or text["bottom"] > AREA["bottom"] for text in names):
        return "area"
    if any(apart(one, other) < GAP for place, one in enumerate(texts) for other in texts[place + 1:]):
        return "texts"
    if any(from_circle(text, point["x"], point["y"], DOT) < GAP for text in texts for point in points):
        return "text-dot"
    if any(from_circle(text, ring["x"], ring["y"], RING) < GAP for text in texts for ring in rings):
        return "text-ring"
    if any(apart(text, step) < GAP for text in texts for step in steps):
        return "text-steps"
    if any(crosses(text, start["x"], start["y"], end["x"], end["y"], LINE + GAP) for text in texts for start, end in lines):
        return "text-line"
    if any(apart(text, dashes) < GAP for text in names):
        return "name-dashes"
    if any(math.sqrt((one["x"] - other["x"]) * (one["x"] - other["x"]) + (one["y"] - other["y"]) * (one["y"] - other["y"])) - 2 * DOT < GAP
           for place, one in enumerate(points) for other in points[place + 1:]):
        return "dots"
    if any(ring["name"] != point["name"] and math.sqrt((point["x"] - ring["x"]) * (point["x"] - ring["x"]) + (point["y"] - ring["y"]) * (point["y"] - ring["y"])) - DOT - RING < GAP
           for point in points for ring in rings):
        return "dot-ring"
    if any(from_circle(step, point["x"], point["y"], DOT) < GAP for point in points if not point["onFront"] for step in steps):
        return "dot-steps"
    return None


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, FIELDS):
        return "fields"
    target, configs, practice = (data[name] for name in FIELDS)
    if not (is_number(target) and writes(target, 1) and FLOOR <= target <= TOP):
        return "target"
    if not (isinstance(configs, list) and len(configs) == COUNT):
        return "configs"
    if not all(keyed(config, CONFIG_FIELDS) for config in configs):
        return "config"
    if not all(isinstance(config["name"], str) and NAME.fullmatch(config["name"]) for config in configs):
        return "names"
    names = [config["name"] for config in configs]
    if len(set(names)) != len(names):
        return "twice"
    if not all(is_number(config["accuracy"]) and writes(config["accuracy"], 1) and y_of(config["accuracy"]) - DOT >= y_of(TOP)
               and y_of(config["accuracy"]) + DOT <= PLOT_BOTTOM for config in configs):
        return "accuracy"
    if not all(is_number(config["cost"]) and writes(config["cost"], 2) and x_of(config["cost"]) - DOT >= PLOT_X and x_of(config["cost"]) + DOT <= PLOT_RIGHT
               for config in configs):
        return "cost"
    costs = [config["cost"] for config in configs]
    if len(set(costs)) != len(costs):
        return "costs"
    if not keyed(practice, ["configs"]):
        return "practice"
    timed = practice["configs"]
    if not (isinstance(timed, list) and len(timed) == COUNT and all(
            keyed(one, PRACTICE_FIELDS) and one["name"] == names[place] and one["accuracy"] == configs[place]["accuracy"] and one["cost"] == configs[place]["cost"]
            and is_number(one["seconds"]) and one["seconds"] > 0 for place, one in enumerate(timed))):
        return "seconds"
    if cheapest_reaching(configs, target) is None:
        return "reach"
    trace = derive_trace(data)
    beaten = [row for row in trace["configs"] if not row["onFront"]]
    if len(beaten) != BEATEN:
        return "beaten"
    winners = list(dict.fromkeys(row["beatenBy"] for row in beaten))
    if len(winners) != 1:
        return "winner"
    winner = next(row for row in trace["configs"] if row["name"] == winners[0])
    if not all(winner["accuracy"] > row["accuracy"] for row in beaten):
        return "even"
    if trace["rule"]["name"] == trace["front"][0]:
        return "walk"
    if trace["rule"]["name"] == trace["shipped"]["name"]:
        return "rule"
    if len(trace["practice"]["back"]) != 1:
        return "back"
    return clash_of(trace)


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


GONE = "@gone@"
# Inputs at the edges of the limits: the same list, under the same names, as the node suite's. Each is the lesson's
# configurations, the coding assistant's or the email assistant's with changes, a path and a value each (GONE takes
# the name away), or a whole input. Each is drawn (key None), or refused at the first limit it breaks.
LIMIT_CASES = json.loads(r"""[
  {"name": "an input without its target", "base": "lesson", "changes": [[["target"], "@gone@"]], "key": "fields"},
  {"name": "an input without its practice", "base": "lesson", "changes": [[["practice"], "@gone@"]], "key": "fields"},
  {"name": "an input with a further field", "base": "lesson", "changes": [[["seed"], 1]], "key": "fields"},
  {"name": "an input that is a list", "base": null, "input": [], "key": "fields"},
  {"name": "an input that is null", "base": null, "input": null, "key": "fields"},
  {"name": "an input that is a number", "base": null, "input": 85, "key": "fields"},
  {"name": "an input without its practice and with a target of text, refused at the fields first", "base": "lesson", "changes": [[["practice"], "@gone@"], [["target"], "85.0"]], "key": "fields"},
  {"name": "an input with a seed in place of its practice", "base": "lesson", "changes": [[["practice"], "@gone@"], [["seed"], 1]], "key": "fields"},
  {"name": "a target of 85.05", "base": "lesson", "changes": [[["target"], 85.05]], "key": "target"},
  {"name": "a target of the double after 85.0", "base": "lesson", "changes": [[["target"], 85.00000000000001]], "key": "target"},
  {"name": "a target of text", "base": "lesson", "changes": [[["target"], "85.0"]], "key": "target"},
  {"name": "a target of true", "base": "lesson", "changes": [[["target"], true]], "key": "target"},
  {"name": "a target of null", "base": "lesson", "changes": [[["target"], null]], "key": "target"},
  {"name": "a target too large for a double", "base": "lesson", "changes": [[["target"], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "target"},
  {"name": "a target of 69.9", "base": "lesson", "changes": [[["target"], 69.9]], "key": "target"},
  {"name": "a target of 88.1", "base": "lesson", "changes": [[["target"], 88.1]], "key": "target"},
  {"name": "a target of 70.0, which the cheapest on the front reaches", "base": "lesson", "changes": [[["target"], 70.0]], "key": "walk"},
  {"name": "a target of 88.0, which no configuration reaches", "base": "lesson", "changes": [[["target"], 88.0]], "key": "reach"},
  {"name": "a target of 85, a whole number", "base": "lesson", "changes": [[["target"], 85]], "key": null},
  {"name": "a target of 80.2, which medium reaches first", "base": "lesson", "changes": [[["target"], 80.2]], "key": null},
  {"name": "a target of 83.4, which medium-rag reaches first all the same", "base": "lesson", "changes": [[["target"], 83.4]], "key": null},
  {"name": "a target of 83.5 for the coding assistant, which xl-grep reaches first", "base": "code", "changes": [[["target"], 83.5]], "key": null},
  {"name": "a target of 82.3 for the email assistant, which mid-tuned reaches first all the same", "base": "mail", "changes": [[["target"], 82.3]], "key": null},
  {"name": "a target of 90 with seven configurations, refused at the target first", "base": "lesson", "changes": [[["target"], 90], [["configs"], [{"name": "small", "accuracy": 71.0, "cost": 0.4}, {"name": "small-rag", "accuracy": 78.5, "cost": 0.55}, {"name": "small-rag-8k", "accuracy": 79.0, "cost": 0.9}, {"name": "medium", "accuracy": 80.5, "cost": 1.6}, {"name": "medium-rag", "accuracy": 86.0, "cost": 1.9}, {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.6}, {"name": "large", "accuracy": 84.0, "cost": 5.2}]]], "key": "target"},
  {"name": "configurations that are a record", "base": "lesson", "changes": [[["configs"], {"small": {"accuracy": 71.0, "cost": 0.4}}]], "key": "configs"},
  {"name": "configurations that are null", "base": "lesson", "changes": [[["configs"], null]], "key": "configs"},
  {"name": "seven configurations", "base": "lesson", "changes": [[["configs"], [{"name": "small", "accuracy": 71.0, "cost": 0.4}, {"name": "small-rag", "accuracy": 78.5, "cost": 0.55}, {"name": "small-rag-8k", "accuracy": 79.0, "cost": 0.9}, {"name": "medium", "accuracy": 80.5, "cost": 1.6}, {"name": "medium-rag", "accuracy": 86.0, "cost": 1.9}, {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.6}, {"name": "large", "accuracy": 84.0, "cost": 5.2}]]], "key": "configs"},
  {"name": "nine configurations", "base": "lesson", "changes": [[["configs"], [{"name": "small", "accuracy": 71.0, "cost": 0.4}, {"name": "small-rag", "accuracy": 78.5, "cost": 0.55}, {"name": "small-rag-8k", "accuracy": 79.0, "cost": 0.9}, {"name": "medium", "accuracy": 80.5, "cost": 1.6}, {"name": "medium-rag", "accuracy": 86.0, "cost": 1.9}, {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.6}, {"name": "large", "accuracy": 84.0, "cost": 5.2}, {"name": "large-rag", "accuracy": 86.4, "cost": 6.1}, {"name": "huge", "accuracy": 86.5, "cost": 6.4}]]], "key": "configs"},
  {"name": "no configurations", "base": "lesson", "changes": [[["configs"], []]], "key": "configs"},
  {"name": "seven configurations, one without its cost, refused at the count first", "base": "lesson", "changes": [[["configs"], [{"name": "small", "accuracy": 71.0, "cost": 0.4}, {"name": "small-rag", "accuracy": 78.5, "cost": 0.55}, {"name": "small-rag-8k", "accuracy": 79.0, "cost": 0.9}, {"name": "medium", "accuracy": 80.5, "cost": 1.6}, {"name": "medium-rag", "accuracy": 86.0, "cost": 1.9}, {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.6}, {"name": "large", "accuracy": 84.0}]]], "key": "configs"},
  {"name": "a configuration without its cost", "base": "lesson", "changes": [[["configs", 2, "cost"], "@gone@"]], "key": "config"},
  {"name": "a configuration with its seconds", "base": "lesson", "changes": [[["configs", 2, "seconds"], 0.9]], "key": "config"},
  {"name": "a configuration that is a list", "base": "lesson", "changes": [[["configs", 2], ["small-rag-8k", 79.0, 0.9]]], "key": "config"},
  {"name": "a configuration that is null", "base": "lesson", "changes": [[["configs", 2], null]], "key": "config"},
  {"name": "a configuration without its cost, and a name with a capital, refused at the configuration first", "base": "lesson", "changes": [[["configs", 2, "cost"], "@gone@"], [["configs", 0, "name"], "Small"]], "key": "config"},
  {"name": "the first configuration with its seconds", "base": "lesson", "changes": [[["configs", 0, "seconds"], 0.4]], "key": "config"},
  {"name": "a configuration with a price in place of its cost", "base": "lesson", "changes": [[["configs", 2, "cost"], "@gone@"], [["configs", 2, "price"], 0.9]], "key": "config"},
  {"name": "a name with a capital", "base": "lesson", "changes": [[["configs", 0, "name"], "Small"]], "key": "names"},
  {"name": "a name of 17 characters", "base": "lesson", "changes": [[["configs", 0, "name"], "small-model-plain"]], "key": "names"},
  {"name": "an empty name", "base": "lesson", "changes": [[["configs", 0, "name"], ""]], "key": "names"},
  {"name": "a name with a space", "base": "lesson", "changes": [[["configs", 0, "name"], "small rag"]], "key": "names"},
  {"name": "a name with an underscore", "base": "lesson", "changes": [[["configs", 0, "name"], "small_rag"]], "key": "names"},
  {"name": "a name with an accent", "base": "lesson", "changes": [[["configs", 0, "name"], "petit-é"]], "key": "names"},
  {"name": "a name with a dot", "base": "lesson", "changes": [[["configs", 0, "name"], "small.v2"]], "key": "names"},
  {"name": "a name that is a number", "base": "lesson", "changes": [[["configs", 0, "name"], 7]], "key": "names"},
  {"name": "a name that is null", "base": "lesson", "changes": [[["configs", 0, "name"], null]], "key": "names"},
  {"name": "a name of __proto__", "base": "lesson", "changes": [[["configs", 6, "name"], "__proto__"]], "key": "names"},
  {"name": "a name with a capital, and two named small, refused at the names first", "base": "lesson", "changes": [[["configs", 1, "name"], "small"], [["configs", 2, "name"], "Small"]], "key": "names"},
  {"name": "two named small", "base": "lesson", "changes": [[["configs", 1, "name"], "small"]], "key": "twice"},
  {"name": "two named small, and an accuracy of 71.05, refused at the twice first", "base": "lesson", "changes": [[["configs", 1, "name"], "small"], [["configs", 2, "accuracy"], 71.05]], "key": "twice"},
  {"name": "large named with 16 characters", "base": "lesson", "changes": [[["configs", 6, "name"], "large-no-context"], [["practice", "configs", 6, "name"], "large-no-context"]], "key": null},
  {"name": "large named constructor", "base": "lesson", "changes": [[["configs", 6, "name"], "constructor"], [["practice", "configs", 6, "name"], "constructor"]], "key": null},
  {"name": "large named 8k, digits and a letter", "base": "lesson", "changes": [[["configs", 6, "name"], "8k"], [["practice", "configs", 6, "name"], "8k"]], "key": null},
  {"name": "large named x, one character", "base": "lesson", "changes": [[["configs", 6, "name"], "x"], [["practice", "configs", 6, "name"], "x"]], "key": null},
  {"name": "large named -, a hyphen alone", "base": "lesson", "changes": [[["configs", 6, "name"], "-"], [["practice", "configs", 6, "name"], "-"]], "key": null},
  {"name": "an accuracy of 71.05", "base": "lesson", "changes": [[["configs", 0, "accuracy"], 71.05]], "key": "accuracy"},
  {"name": "an accuracy of the double after 71.0", "base": "lesson", "changes": [[["configs", 0, "accuracy"], 71.00000000000001]], "key": "accuracy"},
  {"name": "an accuracy of text", "base": "lesson", "changes": [[["configs", 0, "accuracy"], "71.0"]], "key": "accuracy"},
  {"name": "an accuracy of true", "base": "lesson", "changes": [[["configs", 0, "accuracy"], true]], "key": "accuracy"},
  {"name": "an accuracy too large for a double", "base": "lesson", "changes": [[["configs", 0, "accuracy"], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "accuracy"},
  {"name": "an accuracy of 70.3, whose point would reach below the plot", "base": "lesson", "changes": [[["configs", 0, "accuracy"], 70.3]], "key": "accuracy"},
  {"name": "an accuracy of 87.7, whose point would reach above the plot", "base": "lesson", "changes": [[["configs", 7, "accuracy"], 87.7]], "key": "accuracy"},
  {"name": "an accuracy of 70.4 for small", "base": "lesson", "changes": [[["configs", 0, "accuracy"], 70.4], [["practice", "configs", 0, "accuracy"], 70.4]], "key": null},
  {"name": "an accuracy of 87.6 for large-rag", "base": "lesson", "changes": [[["configs", 7, "accuracy"], 87.6], [["practice", "configs", 7, "accuracy"], 87.6]], "key": null},
  {"name": "an accuracy of 85, a whole number, for medium-rag-8k", "base": "lesson", "changes": [[["configs", 5, "accuracy"], 85], [["practice", "configs", 5, "accuracy"], 85]], "key": null},
  {"name": "an accuracy of 71.05, and a cost of 0.555, refused at the accuracy first", "base": "lesson", "changes": [[["configs", 0, "accuracy"], 71.05], [["configs", 1, "cost"], 0.555]], "key": "accuracy"},
  {"name": "a cost of 0.555", "base": "lesson", "changes": [[["configs", 0, "cost"], 0.555]], "key": "cost"},
  {"name": "a cost of text", "base": "lesson", "changes": [[["configs", 0, "cost"], "0.40"]], "key": "cost"},
  {"name": "a cost of null", "base": "lesson", "changes": [[["configs", 0, "cost"], null]], "key": "cost"},
  {"name": "a cost too large for a double", "base": "lesson", "changes": [[["configs", 0, "cost"], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "cost"},
  {"name": "a cost of 0", "base": "lesson", "changes": [[["configs", 0, "cost"], 0]], "key": "cost"},
  {"name": "a cost of 0.03, whose point would reach left of the plot", "base": "lesson", "changes": [[["configs", 0, "cost"], 0.03]], "key": "cost"},
  {"name": "a cost of 6.57, whose point would reach right of the plot", "base": "lesson", "changes": [[["configs", 7, "cost"], 6.57]], "key": "cost"},
  {"name": "a cost of 0.04 for mini, named min", "base": "code", "changes": [[["configs", 0, "cost"], 0.04], [["practice", "configs", 0, "cost"], 0.04], [["configs", 0, "name"], "min"], [["practice", "configs", 0, "name"], "min"]], "key": null},
  {"name": "a cost of 6.56 for xl-index, named xi", "base": "code", "changes": [[["configs", 7, "cost"], 6.56], [["practice", "configs", 7, "cost"], 6.56], [["configs", 7, "name"], "xi"], [["practice", "configs", 7, "name"], "xi"]], "key": null},
  {"name": "a cost of 0.555, and two that cost 1.90, refused at the cost first", "base": "lesson", "changes": [[["configs", 0, "cost"], 0.555], [["configs", 5, "cost"], 1.9]], "key": "cost"},
  {"name": "two that cost 1.90", "base": "lesson", "changes": [[["configs", 5, "cost"], 1.9]], "key": "costs"},
  {"name": "two that cost 0.4, one written 0.40", "base": "lesson", "changes": [[["configs", 1, "cost"], 0.4]], "key": "costs"},
  {"name": "two that cost 1.90, and no practice, refused at the costs first", "base": "lesson", "changes": [[["configs", 5, "cost"], 1.9], [["practice"], "@gone@"]], "key": "fields"},
  {"name": "two that cost 1.90, and a practice of null, refused at the costs first", "base": "lesson", "changes": [[["configs", 5, "cost"], 1.9], [["practice"], null]], "key": "costs"},
  {"name": "a practice of null", "base": "lesson", "changes": [[["practice"], null]], "key": "practice"},
  {"name": "a practice that is a list", "base": "lesson", "changes": [[["practice"], [{"name": "small", "accuracy": 71.0, "cost": 0.4, "seconds": 0.4}, {"name": "small-rag", "accuracy": 78.5, "cost": 0.55, "seconds": 0.6}, {"name": "small-rag-8k", "accuracy": 79.0, "cost": 0.9, "seconds": 0.9}, {"name": "medium", "accuracy": 80.5, "cost": 1.6, "seconds": 0.7}, {"name": "medium-rag", "accuracy": 86.0, "cost": 1.9, "seconds": 1.0}, {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.6, "seconds": 1.5}, {"name": "large", "accuracy": 84.0, "cost": 5.2, "seconds": 0.8}, {"name": "large-rag", "accuracy": 86.4, "cost": 6.1, "seconds": 1.2}]]], "key": "practice"},
  {"name": "a practice without its configurations", "base": "lesson", "changes": [[["practice", "configs"], "@gone@"]], "key": "practice"},
  {"name": "a practice with a further field", "base": "lesson", "changes": [[["practice", "seed"], 1]], "key": "practice"},
  {"name": "a practice with a further field and seven configurations, refused at the practice first", "base": "lesson", "changes": [[["practice", "seed"], 1], [["practice", "configs"], [{"name": "small", "accuracy": 71.0, "cost": 0.4, "seconds": 0.4}, {"name": "small-rag", "accuracy": 78.5, "cost": 0.55, "seconds": 0.6}, {"name": "small-rag-8k", "accuracy": 79.0, "cost": 0.9, "seconds": 0.9}, {"name": "medium", "accuracy": 80.5, "cost": 1.6, "seconds": 0.7}, {"name": "medium-rag", "accuracy": 86.0, "cost": 1.9, "seconds": 1.0}, {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.6, "seconds": 1.5}, {"name": "large", "accuracy": 84.0, "cost": 5.2, "seconds": 0.8}]]], "key": "practice"},
  {"name": "configurations of the practice that are null", "base": "lesson", "changes": [[["practice", "configs"], null]], "key": "seconds"},
  {"name": "seven configurations in the practice", "base": "lesson", "changes": [[["practice", "configs"], [{"name": "small", "accuracy": 71.0, "cost": 0.4, "seconds": 0.4}, {"name": "small-rag", "accuracy": 78.5, "cost": 0.55, "seconds": 0.6}, {"name": "small-rag-8k", "accuracy": 79.0, "cost": 0.9, "seconds": 0.9}, {"name": "medium", "accuracy": 80.5, "cost": 1.6, "seconds": 0.7}, {"name": "medium-rag", "accuracy": 86.0, "cost": 1.9, "seconds": 1.0}, {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.6, "seconds": 1.5}, {"name": "large", "accuracy": 84.0, "cost": 5.2, "seconds": 0.8}]]], "key": "seconds"},
  {"name": "a configuration of the practice without its seconds", "base": "lesson", "changes": [[["practice", "configs", 3, "seconds"], "@gone@"]], "key": "seconds"},
  {"name": "a configuration of the practice with a further field", "base": "lesson", "changes": [[["practice", "configs", 3, "tokens"], 120]], "key": "seconds"},
  {"name": "a configuration of the practice with another name", "base": "lesson", "changes": [[["practice", "configs", 3, "name"], "medium-2"]], "key": "seconds"},
  {"name": "a configuration of the practice with another accuracy", "base": "lesson", "changes": [[["practice", "configs", 3, "accuracy"], 80.6]], "key": "seconds"},
  {"name": "a configuration of the practice with another cost", "base": "lesson", "changes": [[["practice", "configs", 3, "cost"], 1.61]], "key": "seconds"},
  {"name": "the configurations of the practice in another order", "base": "lesson", "changes": [[["practice", "configs"], [{"name": "small-rag", "accuracy": 78.5, "cost": 0.55, "seconds": 0.6}, {"name": "small-rag-8k", "accuracy": 79.0, "cost": 0.9, "seconds": 0.9}, {"name": "medium", "accuracy": 80.5, "cost": 1.6, "seconds": 0.7}, {"name": "medium-rag", "accuracy": 86.0, "cost": 1.9, "seconds": 1.0}, {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.6, "seconds": 1.5}, {"name": "large", "accuracy": 84.0, "cost": 5.2, "seconds": 0.8}, {"name": "large-rag", "accuracy": 86.4, "cost": 6.1, "seconds": 1.2}, {"name": "small", "accuracy": 71.0, "cost": 0.4, "seconds": 0.4}]]], "key": "seconds"},
  {"name": "a reply of 0 seconds", "base": "lesson", "changes": [[["practice", "configs", 3, "seconds"], 0]], "key": "seconds"},
  {"name": "a reply of -0.5 seconds", "base": "lesson", "changes": [[["practice", "configs", 3, "seconds"], -0.5]], "key": "seconds"},
  {"name": "a reply of seconds as text", "base": "lesson", "changes": [[["practice", "configs", 3, "seconds"], "0.7"]], "key": "seconds"},
  {"name": "a reply of true seconds", "base": "lesson", "changes": [[["practice", "configs", 3, "seconds"], true]], "key": "seconds"},
  {"name": "a reply of more seconds than a double holds", "base": "lesson", "changes": [[["practice", "configs", 3, "seconds"], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "seconds"},
  {"name": "a reply of 0.001 seconds", "base": "lesson", "changes": [[["practice", "configs", 3, "seconds"], 0.001]], "key": null},
  {"name": "a reply of 0 seconds, and a target of 86.5, refused at the seconds first", "base": "lesson", "changes": [[["practice", "configs", 3, "seconds"], 0], [["target"], 86.5]], "key": "seconds"},
  {"name": "a target of 86.5, above every accuracy", "base": "lesson", "changes": [[["target"], 86.5]], "key": "reach"},
  {"name": "a target of 86.5, and small-rag-8k beaten too, refused at the reach first", "base": "lesson", "changes": [[["target"], 86.5], [["configs", 2, "accuracy"], 78.0], [["practice", "configs", 2, "accuracy"], 78.0]], "key": "reach"},
  {"name": "one beaten: medium-rag-8k at 86.2", "base": "lesson", "changes": [[["configs", 5, "accuracy"], 86.2], [["practice", "configs", 5, "accuracy"], 86.2]], "key": "beaten"},
  {"name": "three beaten: small-rag-8k at 78.0", "base": "lesson", "changes": [[["configs", 2, "accuracy"], 78.0], [["practice", "configs", 2, "accuracy"], 78.0]], "key": "beaten"},
  {"name": "none beaten: medium-rag-8k at 86.2 and large at 86.3", "base": "lesson", "changes": [[["configs", 5, "accuracy"], 86.2], [["practice", "configs", 5, "accuracy"], 86.2], [["configs", 6, "accuracy"], 86.3], [["practice", "configs", 6, "accuracy"], 86.3]], "key": "beaten"},
  {"name": "three beaten, by medium-rag and small-rag, refused at the count first", "base": "lesson", "changes": [[["configs", 2, "accuracy"], 78.0], [["practice", "configs", 2, "accuracy"], 78.0]], "key": "beaten"},
  {"name": "two beaten by two: large at 80.0, beaten by medium", "base": "lesson", "changes": [[["configs", 6, "accuracy"], 80.0], [["practice", "configs", 6, "accuracy"], 80.0]], "key": "winner"},
  {"name": "two beaten by two, one as accurate as its winner, refused at the winner first", "base": "lesson", "changes": [[["configs", 6, "accuracy"], 80.5], [["practice", "configs", 6, "accuracy"], 80.5]], "key": "winner"},
  {"name": "two beaten by two, small-rag-8k at 78.0 by small-rag and medium-rag-8k by medium-rag, with large at 86.2 on the front, refused at the winner first, though small-rag is less accurate than medium-rag-8k", "base": "lesson", "changes": [[["configs", 2, "accuracy"], 78.0], [["practice", "configs", 2, "accuracy"], 78.0], [["configs", 6, "accuracy"], 86.2], [["practice", "configs", 6, "accuracy"], 86.2]], "key": "winner"},
  {"name": "medium-rag-8k as accurate as medium-rag, 86.0", "base": "lesson", "changes": [[["configs", 5, "accuracy"], 86.0], [["practice", "configs", 5, "accuracy"], 86.0]], "key": "even"},
  {"name": "large as accurate as medium-rag, 86.0, and a target of 70.0, refused at the even first", "base": "lesson", "changes": [[["configs", 6, "accuracy"], 86.0], [["practice", "configs", 6, "accuracy"], 86.0], [["target"], 70.0]], "key": "even"},
  {"name": "what shipped beaten: large-rag first in the list at 86.0, and large at 84.0 for 1.80", "base": null, "input": {"configs": [{"name": "large-rag", "accuracy": 86.0, "cost": 6.1}, {"name": "small", "accuracy": 71.0, "cost": 0.4}, {"name": "small-rag", "accuracy": 78.5, "cost": 0.55}, {"name": "small-rag-8k", "accuracy": 79.0, "cost": 0.9}, {"name": "medium", "accuracy": 80.5, "cost": 1.6}, {"name": "medium-rag", "accuracy": 86.0, "cost": 1.9}, {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.6}, {"name": "large", "accuracy": 84.0, "cost": 1.8}], "practice": {"configs": [{"name": "large-rag", "accuracy": 86.0, "cost": 6.1, "seconds": 1.2}, {"name": "small", "accuracy": 71.0, "cost": 0.4, "seconds": 0.4}, {"name": "small-rag", "accuracy": 78.5, "cost": 0.55, "seconds": 0.6}, {"name": "small-rag-8k", "accuracy": 79.0, "cost": 0.9, "seconds": 0.9}, {"name": "medium", "accuracy": 80.5, "cost": 1.6, "seconds": 0.7}, {"name": "medium-rag", "accuracy": 86.0, "cost": 1.9, "seconds": 1.0}, {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.6, "seconds": 1.5}, {"name": "large", "accuracy": 84.0, "cost": 1.8, "seconds": 0.8}]}, "target": 85.0}, "key": "even"},
  {"name": "a target of 71.0, which small reaches", "base": "lesson", "changes": [[["target"], 71.0]], "key": "walk"},
  {"name": "a target of 80.2, which medium reaches first, in the practice too", "base": "lesson", "changes": [[["target"], 80.2], [["practice", "configs", 3, "seconds"], 0.3]], "key": null},
  {"name": "a target of 86.1, which only large-rag reaches", "base": "lesson", "changes": [[["target"], 86.1]], "key": "rule"},
  {"name": "a target of 86.0, which medium-rag reaches", "base": "lesson", "changes": [[["target"], 86.0]], "key": null},
  {"name": "a target of 86.1, and large slow, refused at the rule first", "base": "lesson", "changes": [[["target"], 86.1], [["practice", "configs", 6, "seconds"], 1.3]], "key": "rule"},
  {"name": "large as slow as medium-rag, 1.0 seconds: none back", "base": "lesson", "changes": [[["practice", "configs", 6, "seconds"], 1.0]], "key": "back"},
  {"name": "large at 0.9 seconds, faster than medium-rag: back", "base": "lesson", "changes": [[["practice", "configs", 6, "seconds"], 0.9]], "key": null},
  {"name": "medium-rag-8k at 0.5 seconds: back, and large beaten on three counts by it instead", "base": "lesson", "changes": [[["practice", "configs", 5, "seconds"], 0.5]], "key": null},
  {"name": "medium-rag-8k at 1.0 seconds, as fast as medium-rag: one back", "base": "lesson", "changes": [[["practice", "configs", 5, "seconds"], 1.0]], "key": null},
  {"name": "medium-rag-8k at 0.9 seconds: two back", "base": "lesson", "changes": [[["practice", "configs", 5, "seconds"], 0.9]], "key": "back"},
  {"name": "medium-rag-8k at 0.9 seconds and small-rag at 0.50: two back, refused before the name that leaves the plot", "base": "lesson", "changes": [[["practice", "configs", 5, "seconds"], 0.9], [["configs", 1, "cost"], 0.5], [["practice", "configs", 1, "cost"], 0.5]], "key": "back"},
  {"name": "the coding assistant's configurations dearest first", "base": null, "input": {"target": 82.0, "configs": [{"name": "xl-index", "accuracy": 85.3, "cost": 6.2}, {"name": "xl", "accuracy": 82.8, "cost": 4.6}, {"name": "xl-grep", "accuracy": 84.2, "cost": 3.6}, {"name": "base-think", "accuracy": 81.3, "cost": 2.9}, {"name": "base-index", "accuracy": 83.1, "cost": 1.7}, {"name": "base-grep", "accuracy": 79.6, "cost": 1.1}, {"name": "mini-grep", "accuracy": 76.8, "cost": 0.55}, {"name": "mini", "accuracy": 72.4, "cost": 0.3}], "practice": {"configs": [{"name": "xl-index", "accuracy": 85.3, "cost": 6.2, "seconds": 2.9}, {"name": "xl", "accuracy": 82.8, "cost": 4.6, "seconds": 1.1}, {"name": "xl-grep", "accuracy": 84.2, "cost": 3.6, "seconds": 2.4}, {"name": "base-think", "accuracy": 81.3, "cost": 2.9, "seconds": 3.1}, {"name": "base-index", "accuracy": 83.1, "cost": 1.7, "seconds": 1.6}, {"name": "base-grep", "accuracy": 79.6, "cost": 1.1, "seconds": 1.2}, {"name": "mini-grep", "accuracy": 76.8, "cost": 0.55, "seconds": 0.9}, {"name": "mini", "accuracy": 72.4, "cost": 0.3, "seconds": 0.5}]}}, "key": null},
  {"name": "the lesson's configurations dearest first", "base": null, "input": {"target": 85.0, "configs": [{"name": "large-rag", "accuracy": 86.4, "cost": 6.1}, {"name": "large", "accuracy": 84.0, "cost": 5.2}, {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.6}, {"name": "medium-rag", "accuracy": 86.0, "cost": 1.9}, {"name": "medium", "accuracy": 80.5, "cost": 1.6}, {"name": "small-rag-8k", "accuracy": 79.0, "cost": 0.9}, {"name": "small-rag", "accuracy": 78.5, "cost": 0.55}, {"name": "small", "accuracy": 71.0, "cost": 0.4}], "practice": {"configs": [{"name": "large-rag", "accuracy": 86.4, "cost": 6.1, "seconds": 1.2}, {"name": "large", "accuracy": 84.0, "cost": 5.2, "seconds": 0.8}, {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.6, "seconds": 1.5}, {"name": "medium-rag", "accuracy": 86.0, "cost": 1.9, "seconds": 1.0}, {"name": "medium", "accuracy": 80.5, "cost": 1.6, "seconds": 0.7}, {"name": "small-rag-8k", "accuracy": 79.0, "cost": 0.9, "seconds": 0.9}, {"name": "small-rag", "accuracy": 78.5, "cost": 0.55, "seconds": 0.6}, {"name": "small", "accuracy": 71.0, "cost": 0.4, "seconds": 0.4}]}}, "key": null},
  {"name": "small-rag at 0.50, whose name leaves the plot on the left", "base": "lesson", "changes": [[["configs", 1, "cost"], 0.5], [["practice", "configs", 1, "cost"], 0.5]], "key": "area"},
  {"name": "tiny at 0.05, whose name leaves the plot on the left", "base": "mail", "changes": [[["configs", 0, "cost"], 0.05], [["practice", "configs", 0, "cost"], 0.05]], "key": "area"},
  {"name": "xl-index at 6.56, whose name leaves the plot on the right", "base": "code", "changes": [[["configs", 7, "cost"], 6.56], [["practice", "configs", 7, "cost"], 6.56]], "key": "area"},
  {"name": "small-rag at 0.50, whose name leaves the plot, and a target of 71.1, refused at the plot first", "base": "lesson", "changes": [[["configs", 1, "cost"], 0.5], [["practice", "configs", 1, "cost"], 0.5], [["target"], 71.1]], "key": "area"},
  {"name": "medium the cheapest, at 70.8 for 0.30, whose name 15 px below it leaves the plot at the foot", "base": "lesson", "changes": [[["configs", 3, "accuracy"], 70.8], [["practice", "configs", 3, "accuracy"], 70.8], [["configs", 3, "cost"], 0.3], [["practice", "configs", 3, "cost"], 0.3]], "key": "area"},
  {"name": "a target of 71.1, whose label comes down onto the name of small", "base": "lesson", "changes": [[["target"], 71.1]], "key": "texts"},
  {"name": "small-tuned at 81.0, whose name meets the label of the target", "base": "mail", "changes": [[["configs", 3, "accuracy"], 81.0], [["practice", "configs", 3, "accuracy"], 81.0]], "key": "texts"},
  {"name": "medium at 79.9 and 1.55, whose name meets another", "base": "lesson", "changes": [[["configs", 3, "accuracy"], 79.9], [["practice", "configs", 3, "accuracy"], 79.9], [["configs", 3, "cost"], 1.55], [["practice", "configs", 3, "cost"], 1.55]], "key": "texts"},
  {"name": "medium at 79.9, whose name stays clear", "base": "lesson", "changes": [[["configs", 3, "accuracy"], 79.9], [["practice", "configs", 3, "accuracy"], 79.9]], "key": null},
  {"name": "a target of 78.9, whose label meets a dot", "base": "lesson", "changes": [[["target"], 78.9]], "key": "text-dot"},
  {"name": "small-shots at 1.10, whose name meets a dot", "base": "mail", "changes": [[["configs", 2, "cost"], 1.1], [["practice", "configs", 2, "cost"], 1.1]], "key": "text-dot"},
  {"name": "base-grep at 1.49 and base-think at 1.77, whose beaten dot meets the name of base-grep", "base": "code", "changes": [[["configs", 2, "cost"], 1.49], [["practice", "configs", 2, "cost"], 1.49], [["configs", 4, "cost"], 1.77], [["practice", "configs", 4, "cost"], 1.77]], "key": "text-dot"},
  {"name": "base-index at 1.30, whose green ring meets the label of the target", "base": "code", "changes": [[["configs", 3, "cost"], 1.3], [["practice", "configs", 3, "cost"], 1.3]], "key": "text-ring"},
  {"name": "a target of 75.0, whose label meets a ring", "base": "lesson", "changes": [[["target"], 75.0]], "key": "text-ring"},
  {"name": "base-grep at 80.6 for 1.49 and base-index at 1.76, whose green ring comes within 1 px of the name of base-grep without touching it", "base": "code", "changes": [[["configs", 2, "accuracy"], 80.6], [["practice", "configs", 2, "accuracy"], 80.6], [["configs", 2, "cost"], 1.49], [["practice", "configs", 2, "cost"], 1.49], [["configs", 3, "cost"], 1.76], [["practice", "configs", 3, "cost"], 1.76]], "key": "text-ring"},
  {"name": "tiny at 0.15, whose name meets the steps", "base": "mail", "changes": [[["configs", 0, "cost"], 0.15], [["practice", "configs", 0, "cost"], 0.15]], "key": "text-steps"},
  {"name": "a target of 74.5 for the coding assistant, whose label meets the steps", "base": "code", "changes": [[["target"], 74.5]], "key": "text-steps"},
  {"name": "base-grep at 1.49 and base-index at 1.75, whose rising step comes within 1 px of the name of base-grep without touching it", "base": "code", "changes": [[["configs", 2, "cost"], 1.49], [["practice", "configs", 2, "cost"], 1.49], [["configs", 3, "cost"], 1.75], [["practice", "configs", 3, "cost"], 1.75]], "key": "text-steps"},
  {"name": "tiny at 0.15 and mid at 77.8, a name on the steps and a name on a red line, refused at the steps first", "base": "mail", "changes": [[["configs", 0, "cost"], 0.15], [["practice", "configs", 0, "cost"], 0.15], [["configs", 4, "accuracy"], 77.8], [["practice", "configs", 4, "accuracy"], 77.8]], "key": "text-steps"},
  {"name": "medium-rag-8k at 85.8, whose name meets the red line from large", "base": "lesson", "changes": [[["configs", 5, "accuracy"], 85.8], [["practice", "configs", 5, "accuracy"], 85.8]], "key": "text-line"},
  {"name": "mid at 77.8, whose name meets the red line from big", "base": "mail", "changes": [[["configs", 4, "accuracy"], 77.8], [["practice", "configs", 4, "accuracy"], 77.8]], "key": "text-line"},
  {"name": "base-think at 82.8 and 3.55, whose name meets the red line from xl", "base": "code", "changes": [[["configs", 4, "accuracy"], 82.8], [["practice", "configs", 4, "accuracy"], 82.8], [["configs", 4, "cost"], 3.55], [["practice", "configs", 4, "cost"], 3.55]], "key": "text-line"},
  {"name": "a target of 84.1, whose dashed line runs through the name of medium-rag-8k", "base": "lesson", "changes": [[["target"], 84.1]], "key": "name-dashes"},
  {"name": "medium-rag-8k at 85.7, whose name meets the dashed line", "base": "lesson", "changes": [[["configs", 5, "accuracy"], 85.7], [["practice", "configs", 5, "accuracy"], 85.7]], "key": "name-dashes"},
  {"name": "xl at 82.5, whose name meets the dashed line", "base": "code", "changes": [[["configs", 6, "accuracy"], 82.5], [["practice", "configs", 6, "accuracy"], 82.5]], "key": "name-dashes"},
  {"name": "medium-rag-8k at 85.7 and small-rag at 0.85, a name on the dashed line and two dots that meet, refused at the dashed line first", "base": "lesson", "changes": [[["configs", 5, "accuracy"], 85.7], [["practice", "configs", 5, "accuracy"], 85.7], [["configs", 1, "cost"], 0.85], [["practice", "configs", 1, "cost"], 0.85]], "key": "name-dashes"},
  {"name": "small-rag at 0.85, whose dot meets small-rag-8k's", "base": "lesson", "changes": [[["configs", 1, "cost"], 0.85], [["practice", "configs", 1, "cost"], 0.85]], "key": "dots"},
  {"name": "small-rag-8k at 0.60, whose dot meets small-rag's", "base": "lesson", "changes": [[["configs", 2, "cost"], 0.6], [["practice", "configs", 2, "cost"], 0.6]], "key": "dots"},
  {"name": "small-rag at 0.85 and medium-rag-8k at 2.00, two dots that meet and a dot in a ring, refused at the dots first", "base": "lesson", "changes": [[["configs", 1, "cost"], 0.85], [["practice", "configs", 1, "cost"], 0.85], [["configs", 5, "cost"], 2.0], [["practice", "configs", 5, "cost"], 2.0]], "key": "dots"},
  {"name": "medium-rag-8k at 2.00, whose dot meets the green ring on medium-rag", "base": "lesson", "changes": [[["configs", 5, "cost"], 2.0], [["practice", "configs", 5, "cost"], 2.0]], "key": "dot-ring"},
  {"name": "medium-rag at 2.50, whose green ring meets the dot of medium-rag-8k", "base": "lesson", "changes": [[["configs", 4, "cost"], 2.5], [["practice", "configs", 4, "cost"], 2.5]], "key": "dot-ring"},
  {"name": "medium-rag-8k at 2.01, whose dot comes within 1 px of the green ring on medium-rag without touching it", "base": "lesson", "changes": [[["configs", 5, "cost"], 2.01], [["practice", "configs", 5, "cost"], 2.01]], "key": "dot-ring"},
  {"name": "medium-rag at 2.50 and medium-rag-8k at 85.6, a dot in a ring and a dot on the steps, refused at the ring first", "base": "lesson", "changes": [[["configs", 4, "cost"], 2.5], [["practice", "configs", 4, "cost"], 2.5], [["configs", 5, "accuracy"], 85.6], [["practice", "configs", 5, "accuracy"], 85.6]], "key": "dot-ring"},
  {"name": "medium-rag-8k at 85.6, whose dot meets the steps", "base": "lesson", "changes": [[["configs", 5, "accuracy"], 85.6], [["practice", "configs", 5, "accuracy"], 85.6]], "key": "dot-steps"},
  {"name": "medium-rag at 85.9, whose steps meet the dot of medium-rag-8k", "base": "lesson", "changes": [[["configs", 4, "accuracy"], 85.9], [["practice", "configs", 4, "accuracy"], 85.9]], "key": "dot-steps"}
]""")


def input_of(case):
    """The input of an edge case: its base with its changes made, or its whole input."""
    if case["base"] is None:
        return copy.deepcopy(case["input"])
    lesson = json.loads((FIXTURES / "configs.json").read_text(encoding="utf-8"))
    code, mail = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    data = copy.deepcopy({"lesson": lesson, "code": code, "mail": mail}[case["base"]])
    for path, value in case["changes"]:
        holder = data
        for part in path[:-1]:
            holder = holder[part]
        if value == GONE:
            del holder[path[-1]]
        else:
            holder[path[-1]] = copy.deepcopy(value)
    return data


def limit_cases():
    """Each edge input with its name and the limits it is refused at: the first it breaks, or none."""
    return [(case["name"], input_of(case), [case["key"]] if case["key"] else []) for case in LIMIT_CASES]


class AnimationFixtures(unittest.TestCase):
    def test_configs_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "configs.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"target": TARGET, "configs": CONFIGS, "practice": {"configs": practice_answer.CONFIGS}})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


PUBLISHED_CAPTIONS = [
    "8 configurations of one assistant, each with its accuracy and its cost for a thousand requests.",
    "The report that shipped listed them by accuracy, and the first one was taken: large-rag, 86.4 at 6.10.",
    "medium-rag-8k and large are beaten on both counts: medium-rag is more accurate than either, and costs less.",
    "The other 6 are the front. Along it, more money always buys more accuracy, and nothing off it is worth choosing.",
    "The assistant needs 85.0. The cheapest configuration on the front that reaches it is medium-rag, 86.0 at 1.90.",
    "That is 0.4 points less than what shipped, for 4.20 less a thousand requests.",
    "Practice variation: count the seconds of a reply too. Then large is back on the front, and 7 of 8 are on it.",
]

# The sweep of the count tests, the same in both suites: the lesson's eight configurations with every target from 70.0
# to 88.0 in tenths; with the seconds of a reply of each but small 0.5, 1.0 or 1.5; with each name its own or stretched
# to 16 characters with x; and eight configurations c1 to c8 at the costs 0.40, 1.00, 1.60, 2.20, 2.80, 3.40, 4.60 and
# 5.80, whose accuracies rise along the costs from 72.0 to 87.0 but for two dearer than one of the first six, each 0.5
# or 1.5 below it, with the targets 77.0, 81.5 and 84.5, where the first of the two replies in 0.5 seconds and every
# other in 1.0.
SWEEP_LESSON = [("small", 71.0, 0.40, 0.4), ("small-rag", 78.5, 0.55, 0.6), ("small-rag-8k", 79.0, 0.90, 0.9), ("medium", 80.5, 1.60, 0.7),
                ("medium-rag", 86.0, 1.90, 1.0), ("medium-rag-8k", 85.5, 2.60, 1.5), ("large", 84.0, 5.20, 0.8), ("large-rag", 86.4, 6.10, 1.2)]
SWEEP_COSTS = [0.4, 1, 1.6, 2.2, 2.8, 3.4, 4.6, 5.8]
SWEEP_RISE = [72, 75, 78, 80, 82, 84, 85.5, 87]
SWEEP_DIPS = [0.5, 1.5]


def sweep_input(target, rows):
    """A set of configurations of the sweep from rows of a name, an accuracy, a cost and the seconds of a reply."""
    return {"target": target, "configs": [{"name": name, "accuracy": accuracy, "cost": cost} for name, accuracy, cost, _ in rows],
            "practice": {"configs": [{"name": name, "accuracy": accuracy, "cost": cost, "seconds": seconds} for name, accuracy, cost, seconds in rows]}}


def sweep_inputs():
    """Every set of configurations of the sweep, with its kind and what it is."""
    for tenth in range(700, 881):
        yield "targets", f"a target of {tenth / 10}", sweep_input(tenth / 10, SWEEP_LESSON)
    for code in range(3 ** 7):
        seconds = [0.4] + [[0.5, 1, 1.5][code // 3 ** place % 3] for place in range(7)]
        yield "seconds", f"the seconds {seconds}", sweep_input(85, [(name, accuracy, cost, seconds[place]) for place, (name, accuracy, cost, _) in enumerate(SWEEP_LESSON)])
    for mask in range(2 ** 8):
        yield "names", f"the names {mask}", sweep_input(85, [(name.ljust(16, "x") if mask >> place & 1 else name, *rest) for place, (name, *rest) in enumerate(SWEEP_LESSON)])
    for winner in range(6):
        for first in range(winner + 1, 8):
            for second in range(first + 1, 8):
                for one, other, target in itertools.product(SWEEP_DIPS, SWEEP_DIPS, (77, 81.5, 84.5)):
                    accuracy = [SWEEP_RISE[winner] - one if place == first else (SWEEP_RISE[winner] - other if place == second else value) for place, value in enumerate(SWEEP_RISE)]
                    yield "dips", f"c{first + 1} {one} and c{second + 1} {other} below c{winner + 1}, a target of {target}", sweep_input(
                        target, [(f"c{place + 1}", accuracy[place], cost, 0.5 if place == first else 1) for place, cost in enumerate(SWEEP_COSTS)])


def units_of(value, places):
    """An accuracy or a cost as the whole number of tenths or hundredths its writing names: 86.4 is 864 tenths, and 1.9 is
    190 hundredths. The limits hold each to one decimal or two, so its shortest writing has no more."""
    whole, _, part = str(value).partition(".")
    return int(whole) * 10 ** places + int(part.ljust(places, "0"))


def written_with(units, places):
    """A number of tenths or hundredths written back with one decimal or two, with no rounding at all."""
    return f"{units // 10 ** places}.{units % 10 ** places:0{places}d}"


def worked_out(data):
    """Everything the figure shows of a set of configurations, worked out another way, in whole tenths and hundredths:
    which configuration beats which, and of the ones that beat a configuration the cheapest; the front, cheapest first;
    what shipped, the first of the most accurate; the choice of the rule, the cheapest on the front that reaches the
    target; what it saves; and with the seconds of a reply counted as a third thing to be better or worse on, the
    front and the configurations back on it."""
    rows = [{"name": one["name"], "accuracy": units_of(one["accuracy"], 1), "cost": units_of(one["cost"], 2)} for one in data["configs"]]
    target = units_of(data["target"], 1)

    def better(one, other):
        return one["accuracy"] >= other["accuracy"] and one["cost"] <= other["cost"] and (one["accuracy"] > other["accuracy"] or one["cost"] < other["cost"])

    def winner_of(row):
        beating = sorted((other for other in rows if better(other, row)), key=lambda other: (other["cost"], -other["accuracy"]))
        return beating[0]["name"] if beating else None

    winners = {row["name"]: winner_of(row) for row in rows}
    kept = [row["name"] for row in sorted((row for row in rows if winners[row["name"]] is None), key=lambda row: (row["cost"], row["name"]))]
    highest = max(row["accuracy"] for row in rows)
    shipped = next(row for row in rows if row["accuracy"] == highest)
    rule = next((row for name in kept for row in rows if row["name"] == name and row["accuracy"] >= target), None)
    timed = [{"name": one["name"], "accuracy": units_of(one["accuracy"], 1), "cost": units_of(one["cost"], 2), "seconds": one["seconds"]} for one in data["practice"]["configs"]]

    def better_on_three(one, other):
        return (one["accuracy"] >= other["accuracy"] and one["cost"] <= other["cost"] and one["seconds"] <= other["seconds"]
                and (one["accuracy"] > other["accuracy"] or one["cost"] < other["cost"] or one["seconds"] < other["seconds"]))

    three = [row["name"] for row in sorted((row for row in timed if not any(better_on_three(other, row) for other in timed)), key=lambda row: (row["cost"], row["name"]))]
    return {"rows": rows, "target": target, "winners": winners, "front": kept, "shipped": shipped, "rule": rule,
            "beaten": [row["name"] for row in rows if winners[row["name"]] is not None],
            "saved": None if rule is None else {"points": shipped["accuracy"] - rule["accuracy"], "cost": shipped["cost"] - rule["cost"]},
            "practice": {"front": three, "back": [name for name in three if name not in kept]}}


def row_of(worked, name):
    return next(row for row in worked["rows"] if row["name"] == name)


def winners_of(worked):
    return list(dict.fromkeys(worked["winners"][name] for name in worked["beaten"]))


# Where each name stands beside its point, written here again: the lesson's own names where the published figure put
# them, and any other name centred 14 px above a point of the front, or 9 px to the right of a beaten point.
PLACED = {"small": (-9, 4, "right"), "small-rag": (-9, 4, "right"), "small-rag-8k": (9, 14, "left"), "medium": (9, 15, "left"),
          "medium-rag": (0, -14, "center"), "medium-rag-8k": (9, 18, "left"), "large": (9, 4, "left"), "large-rag": (0, -14, "center")}


def place_of(name, on_front):
    return PLACED.get(name) or ((0, -14, "center") if on_front else (9, 4, "left"))


# The plot, written here again: 115 px a dollar from 110 px, and 230 px for the 18 points from 70 at 300 px to 88.
def x_at(hundredths):
    return 110 + (hundredths / 100) * 115


def y_at(tenths):
    return 300 - (tenths / 10 - 70) * (230 / 18)


RIGHT_END = 110 + 6.6 * 115


def box_at(text, x, y, align):
    """A text of 10.5 px as the audits measure it: 6.3 px a character, from 8.19 px above its baseline to 2.31 below."""
    across = len(text) * 6.3
    left = x - across / 2 if align == "center" else (x - across if align == "right" else x)
    return {"left": left, "right": left + across, "top": y - 8.19, "bottom": y + 2.31}


def nearer(one, other, by):
    """Two boxes closer than `by`: one widened by `by` on every side overlaps the other."""
    return one["left"] - by < other["right"] and other["left"] < one["right"] + by and one["top"] - by < other["bottom"] and other["top"] < one["bottom"] + by


def near_circle(box, x, y, radius, by):
    """A box and a circle closer than `by`: the nearest point of the box to the centre."""
    return math.hypot(x - min(max(x, box["left"]), box["right"]), y - min(max(y, box["top"]), box["bottom"])) < radius + by


def meets(box, start, end):
    """A segment and a box meet when the box's corners are not all strictly on one side of the segment's line and the
    segment's own box meets the box."""
    (x0, y0), (x1, y1) = start, end
    if max(x0, x1) < box["left"] or min(x0, x1) > box["right"] or max(y0, y1) < box["top"] or min(y0, y1) > box["bottom"]:
        return False
    sides = [math.copysign(1, value) if value else 0 for value in ((x1 - x0) * (y - y0) - (y1 - y0) * (x - x0) for x, y in
                                                                     ((box["left"], box["top"]), (box["right"], box["top"]), (box["left"], box["bottom"]), (box["right"], box["bottom"])))]
    return not (all(side > 0 for side in sides) or all(side < 0 for side in sides))


def widened(box, by):
    return {"left": box["left"] - by, "right": box["right"] + by, "top": box["top"] - by, "bottom": box["bottom"] + by}


def picture_for(worked):
    """The finished picture, where it puts each text and mark, worked out here: the points, the names and the label of
    the target, the two rings, the steps of the front as rectangles 1.5 px wide, the red lines and the dashed line."""
    points = [{"name": row["name"], "x": x_at(row["cost"]), "y": y_at(row["accuracy"]), "beaten": worked["winners"][row["name"]] is not None} for row in worked["rows"]]
    point = {one["name"]: one for one in points}
    names = []
    for one in points:
        dx, dy, align = place_of(one["name"], not one["beaten"])
        names.append(box_at(one["name"], one["x"] + dx, one["y"] + dy, align))
    label = box_at(f"accurate enough: {written_with(worked['target'], 1)}", 118, y_at(worked["target"]) - 6, "left")
    rings = [point[worked["shipped"]["name"]], point[worked["rule"]["name"]]]
    kept = [point[name] for name in worked["front"]]
    corners = [(kept[0]["x"], kept[0]["y"])]
    for place in range(1, len(kept)):
        corners += [(kept[place]["x"], kept[place - 1]["y"]), (kept[place]["x"], kept[place]["y"])]
    steps = [widened({"left": min(one[0], other[0]), "right": max(one[0], other[0]), "top": min(one[1], other[1]), "bottom": max(one[1], other[1])}, 0.75)
             for one, other in zip(corners, corners[1:])]
    lines = [((one["x"], one["y"]), (point[worked["winners"][one["name"]]]["x"], point[worked["winners"][one["name"]]]["y"])) for one in points if one["beaten"]]
    dashes = {"left": 110, "right": RIGHT_END, "top": y_at(worked["target"]), "bottom": y_at(worked["target"]) + 1}
    return {"points": points, "names": names, "label": label, "rings": rings, "steps": steps, "lines": lines, "dashes": dashes}


def conditions(data, worked):
    """What must hold for the figure to draw a set of configurations, each with what depends on it, worked out another
    way: from what worked_out finds, and from the picture that gives. Each is asked only once those before it hold."""
    target, configs, practice = data.get("target"), data.get("configs"), data.get("practice")

    def plain(value, places):
        return is_number(value) and not isinstance(value, bool) and re.fullmatch(rf"\d+(\.\d{{1,{places}}})?", str(value)) is not None

    def picture():
        return picture_for(worked)

    def texts():
        return [*picture()["names"], picture()["label"]]

    def pairs(values):
        return [(one, other) for place, one in enumerate(values) for other in values[place + 1:]]

    def record(value, keys):
        return isinstance(value, dict) and len(value) == len(keys) and all(key in value for key in keys)

    return [
        ("exactly a target, the configurations and the practice", lambda: record(data, FIELDS)),
        ("a target from 70.0 to 88.0 written with one decimal, as the captions write it, its dashed line within the plot", lambda: plain(target, 1) and 700 <= units_of(target, 1) <= 880),
        ("eight configurations, as the title counts them", lambda: isinstance(configs, list) and len(configs) == 8),
        ("each exactly a name, an accuracy and a cost", lambda: all(record(one, CONFIG_FIELDS) for one in configs)),
        ("names of 1 to 16 lowercase letters, digits and hyphens", lambda: all(isinstance(one["name"], str) and re.fullmatch("[a-z0-9-]{1,16}", one["name"]) for one in configs)),
        ("each name once, as a point is found by its name", lambda: len({one["name"] for one in configs}) == 8),
        ("accuracies from 70.4 to 87.6 written with one decimal, each dot on the plot", lambda: all(plain(one["accuracy"], 1) and 704 <= units_of(one["accuracy"], 1) <= 876 for one in configs)),
        ("costs from 0.04 to 6.56 written with two decimals, each dot on the plot", lambda: all(plain(one["cost"], 2) and 4 <= units_of(one["cost"], 2) <= 656 for one in configs)),
        ("no two that cost the same, so that a point is known by its cost", lambda: len({units_of(one["cost"], 2) for one in configs}) == 8),
        ("a practice of exactly its configurations", lambda: record(practice, ["configs"])),
        ("the practice's configurations are the same eight, in order, each with the seconds of a reply above 0",
         lambda: isinstance(practice["configs"], list) and len(practice["configs"]) == 8 and all(
             record(one, PRACTICE_FIELDS) and one["name"] == configs[place]["name"] and one["accuracy"] == configs[place]["accuracy"] and one["cost"] == configs[place]["cost"]
             and is_number(one["seconds"]) and one["seconds"] > 0 for place, one in enumerate(practice["configs"]))),
        ("a configuration on the front reaches the target", lambda: worked["rule"] is not None),
        ("two configurations beaten, as the captions name two", lambda: len(worked["beaten"]) == 2),
        ("one configuration beats both, as the caption says it is more accurate than either", lambda: len(winners_of(worked)) == 1),
        ("the one that beats them is more accurate than either", lambda: all(row_of(worked, winners_of(worked)[0])["accuracy"] > row_of(worked, name)["accuracy"] for name in worked["beaten"])),
        ("the cheapest on the front does not reach the target already, so the walker has a way to go", lambda: worked["rule"]["name"] != worked["front"][0]),
        ("the rule takes another configuration than what shipped, so the totals say what it saves", lambda: worked["rule"]["name"] != worked["shipped"]["name"]),
        ("one configuration back on the front with the seconds counted, as the caption says", lambda: len(worked["practice"]["back"]) == 1),
        ("every name within the plot: from 104 to 872 px across, and above 306", lambda: all(box["left"] >= 104 and box["right"] <= 872 and box["bottom"] <= 306 for box in picture()["names"])),
        ("no two texts within 1 px", lambda: not any(nearer(one, other, 1) for one, other in pairs(texts()))),
        ("no text within 1 px of a dot", lambda: not any(near_circle(box, one["x"], one["y"], 4, 1) for box in texts() for one in picture()["points"])),
        ("no text within 1 px of a ring", lambda: not any(near_circle(box, one["x"], one["y"], 10, 1) for box in texts() for one in picture()["rings"])),
        ("no text within 1 px of the steps", lambda: not any(nearer(box, step, 1) for box in texts() for step in picture()["steps"])),
        ("no text within 1 px of a red line", lambda: not any(meets(widened(box, 1.5), start, end) for box in texts() for start, end in picture()["lines"])),
        ("no name within 1 px of the dashed line of the target", lambda: not any(nearer(box, picture()["dashes"], 1) for box in picture()["names"])),
        ("no two dots within 1 px", lambda: all(math.hypot(one["x"] - other["x"], one["y"] - other["y"]) >= 9 for one, other in pairs(picture()["points"]))),
        ("no dot within 1 px of the ring on another", lambda: all(ring["name"] == one["name"] or math.hypot(one["x"] - ring["x"], one["y"] - ring["y"]) >= 15
                                                                  for one in picture()["points"] for ring in picture()["rings"])),
        ("no beaten dot within 1 px of the steps", lambda: not any(near_circle(step, one["x"], one["y"], 4, 1) for one in picture()["points"] if one["beaten"] for step in picture()["steps"])),
    ]


def drawable(data):
    """Whether every condition holds of a set of configurations, asked in their order."""
    worked = worked_out(data)
    return all(holds() for _, holds in conditions(data, worked))


def stated(row):
    """A configuration as the captions and the lines write it: its name, its accuracy with one decimal and its cost with
    two, written from its tenths and hundredths."""
    return f"{row['name']}, {written_with(row['accuracy'], 1)} at {written_with(row['cost'], 2)}"


def captions_worked_out(worked):
    """The seven captions, written from what worked_out finds."""
    return [
        f"{len(worked['rows'])} configurations of one assistant, each with its accuracy and its cost for a thousand requests.",
        f"The report that shipped listed them by accuracy, and the first one was taken: {stated(worked['shipped'])}.",
        f"{joined(worked['beaten'])} are beaten on both counts: {joined(winners_of(worked))} is more accurate than either, and costs less.",
        f"The other {len(worked['front'])} are the front. Along it, more money always buys more accuracy, and nothing off it is worth choosing.",
        f"The assistant needs {written_with(worked['target'], 1)}. The cheapest configuration on the front that reaches it is {stated(worked['rule'])}.",
        f"That is {written_with(worked['saved']['points'], 1)} points less than what shipped, for {written_with(worked['saved']['cost'], 2)} less a thousand requests.",
        f"Practice variation: count the seconds of a reply too. Then {joined(worked['practice']['back'])} is back on the front, and {len(worked['practice']['front'])} of {len(worked['rows'])} are on it.",
    ]


def foot_worked_out(worked):
    """The five lines at the foot of the finished picture, written from what worked_out finds."""
    return [f"as shipped, the most accurate one: {stated(worked['shipped'])}",
            f"{' and '.join(worked['beaten'])} are beaten on both counts by {' and '.join(winners_of(worked))}: less accurate, and dearer",
            f"the cheapest on the front with {written_with(worked['target'], 1)} or more: {stated(worked['rule'])}",
            f"{written_with(worked['saved']['points'], 1)} points less than what shipped, for {written_with(worked['saved']['cost'], 2)} less a thousand requests",
            f"practice: with the seconds counted, {' and '.join(worked['practice']['back'])} is back, and {len(worked['practice']['front'])} of {len(worked['rows'])} are on the front"]


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further sets of configurations, and turns away any configurations it could
    not draw truthfully. These pin both further sets to the lesson's functions, and the limits to their edges."""

    def trace_holds(self, trace, data, what):
        """The trace is what worked_out finds: the same configurations, each on the front or beaten by the one named,
        the same front and choices, what the rule saves in whole tenths and hundredths, and the same practice."""
        worked = worked_out(data)

        def pick(name):
            one = next(config for config in data["configs"] if config["name"] == name)
            return {"name": name, "accuracy": one["accuracy"], "cost": one["cost"]}

        self.assertEqual(trace["target"], data["target"], what)
        self.assertEqual(trace["configs"], [{**pick(one["name"]), "onFront": worked["winners"][one["name"]] is None, "beatenBy": worked["winners"][one["name"]]} for one in data["configs"]], what)
        self.assertEqual(trace["front"], worked["front"], what)
        self.assertEqual((trace["shipped"], trace["rule"]), (pick(worked["shipped"]["name"]), pick(worked["rule"]["name"])), what)
        self.assertEqual(trace["difference"], {"points": worked["saved"]["points"] / 10, "cost": worked["saved"]["cost"] / 100}, what)
        self.assertEqual(trace["practice"], worked["practice"], what)

    def claims_hold(self, data, trace, what):
        """What the captions say of a set of configurations, checked another way: the trace is what worked_out finds,
        and every condition holds of it: eight configurations, two of them beaten by one that is more accurate than
        either; the rule walks past the cheapest on the front and takes another than what shipped; one is back with the
        seconds counted; and the picture keeps its names on the plot and clear of each other and of every mark."""
        self.trace_holds(trace, data, what)
        worked = worked_out(data)
        for claim, holds in conditions(data, worked):
            self.assertTrue(holds(), f"{what}: {claim}")
        self.assertEqual([caption for _, _, caption in captions_of(trace)], captions_worked_out(worked), what)
        self.assertEqual(foot_lines(trace), foot_worked_out(worked), what)

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further sets of configurations (alternate-inputs.json): a coding
        assistant that answers questions about a company's code, where base-index beats base-think and xl and is also
        the cheapest that reaches 82.0; then a bank's assistant that sends each email to the team that handles it,
        where small-shots beats the mid and the big model as they come, and the rule takes mid-tuned. Each trace
        (alternate-traces.json) is what the real functions give on the configurations, and the captions say what was
        found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = own_configurations()
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own configurations are traced as before")
        for data, trace, what in zip([own, *inputs], [derive_trace(), *traces], ["the lesson", "the coding assistant", "the email assistant"]):
            self.assertEqual(list(data), FIELDS, what)
            self.assertEqual(limits_broken(data), [], what)
            self.claims_hold(data, trace, what)
            # The real functions, called as the lesson calls them: the front is what no other configuration beats, found
            # again by walking the costs upward and in any order of the list; what shipped is the most accurate; the
            # rule takes the cheapest on the front that reaches the target; and the practice's beats keeps one more.
            configs, timed = data["configs"], data["practice"]["configs"]
            self.assertEqual(names_of(front(configs)), front_another_way(configs), what)
            self.assertEqual(names_of(front(configs[::-1])), trace["front"], what)
            self.assertEqual((best_shipped(configs)["name"], cheapest_reaching(configs, data["target"])["name"]), (trace["shipped"]["name"], trace["rule"]["name"]), what)
            self.assertEqual(names_of(practice_answer.front(timed)), trace["practice"]["front"], what)
            self.assertEqual(names_of(practice_answer.front(timed)), front_of_three_another_way(timed), what)
            for row in trace["configs"]:
                winner = beaten_by(next(one for one in configs if one["name"] == row["name"]), configs)
                self.assertEqual(None if winner is None else winner["name"], row["beatenBy"], what)
        every = [derive_trace(), *traces]

        def beaten(trace):
            return " ".join(row["name"] for row in trace["configs"] if not row["onFront"])

        def winner(trace):
            return next(row["beatenBy"] for row in trace["configs"] if not row["onFront"])

        features = [(trace["configs"][0]["name"], trace["target"], trace["shipped"]["name"], trace["rule"]["name"], beaten(trace), winner(trace), " ".join(trace["practice"]["back"]),
                     trace["difference"]["points"], trace["difference"]["cost"]) for trace in every]
        for one in range(3):
            for other in range(one + 1, 3):
                for which, value in enumerate(features[one]):
                    self.assertNotEqual(value, features[other][which], f"each further input is another set of configurations than the lesson's: {one}, {other}, {which}")
        self.assertEqual([(" ".join(trace["front"]), f"{beaten(trace)} by {winner(trace)}", trace["shipped"]["name"], trace["rule"]["name"], winner(trace) == trace["rule"]["name"],
                           trace["difference"]["points"], trace["difference"]["cost"], " ".join(trace["practice"]["back"])) for trace in every], [
            ("small small-rag small-rag-8k medium medium-rag large-rag", "medium-rag-8k large by medium-rag", "large-rag", "medium-rag", True, 0.4, 4.2, "large"),
            ("mini mini-grep base-grep base-index xl-grep xl-index", "base-think xl by base-index", "xl-index", "base-index", True, 2.2, 4.5, "xl"),
            ("tiny tiny-shots small-shots small-tuned mid-tuned big-tuned", "mid big by small-shots", "big-tuned", "mid-tuned", False, 1.6, 2.7, "mid")])
        self.assertEqual([caption for _, _, caption in captions_of(derive_trace())], PUBLISHED_CAPTIONS, "the lesson's own captions are as before")
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        for trace in traces:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. Every limit refuses an input first."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (160, 160))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 24)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS), "every limit refuses an input first")
        # Where the two languages part, the limits refuse the input in both, or both draw it alike. JSON's 85 is a whole
        # number in Python and the same number as 85.0 in JavaScript; True is the number 1 in Python and no number in
        # JavaScript; a whole number too large for a double is Infinity in JavaScript; a configuration named
        # constructor is found in every JavaScript record but is no key of one; and 0.4 and 0.40 are the same cost in
        # both.
        by_name = {name: data for name, data, _ in cases}
        self.assertEqual((True == 1, 85.0 == 85, 0.40 == 0.4), (True, True, True))
        for name, key in (("a target of 85, a whole number", None), ("a target of true", "target"), ("a target too large for a double", "target"), ("an accuracy of true", "accuracy"),
                          ("an accuracy too large for a double", "accuracy"), ("a reply of true seconds", "seconds"), ("a reply of more seconds than a double holds", "seconds"),
                          ("a name of __proto__", "names"), ("large named constructor", None), ("an accuracy of 85, a whole number, for medium-rag-8k", None),
                          ("two that cost 0.4, one written 0.40", "costs"), ("a target of the double after 85.0", "target")):
            self.assertEqual(limits_broken(by_name[name]), [key] if key else [], name)
        self.assertEqual(derive_trace(by_name["a target of 85, a whole number"]), derive_trace(own_configurations()), "a target of 85 is the lesson's own")
        # The plot runs from 0.00 at 110 px to 6.60 at 869, 115 px a dollar, and from 70 at 300 px to 88 at 70, 230 px for
        # 18 points. A dot of 4 px stays on it at a cost of 0.04, from 110.6 px, and of 6.56, to 868.4, but not at 0.03 or
        # 6.57; and at an accuracy of 70.4, down to 298.9, and of 87.6, up to 71.1, but not at 70.3 or 87.7. A name stands
        # at most 14 px above its point, so none reaches up to the title, which ends at 33 px. The line of the beaten ones,
        # with three names of 16 characters, is 110 characters, which end at 721.0, within 872.
        self.assertEqual((COUNT, BEATEN, CHAR, GAP, DOT, RING, STEP, LINE, AREA), (8, 2, 6.3, 1, 4, 10, 0.75, 0.5, {"left": 104, "right": 872, "bottom": 306}))
        self.assertEqual((round(RIGHT_END, 6), PLOT_RIGHT == RIGHT_END, round(y_at(880), 6)), (869.0, True, 70.0))
        self.assertEqual([round(x_at(4) - DOT, 6), round(x_at(656) + DOT, 6), round(x_at(3) - DOT, 6), round(x_at(657) + DOT, 6)], [110.6, 868.4, 109.45, 869.55])
        self.assertTrue(y_at(704) + DOT <= 300 and y_at(876) - DOT >= y_at(880) and y_at(703) + DOT > 300 and y_at(877) - DOT < y_at(880))
        self.assertEqual([round(y_at(704) + DOT, 6), round(y_at(876) - DOT, 6)], [298.888889, 71.111111])
        self.assertGreater(y_at(876) - 14 - 8.19, 33)
        longest = f"{'a' * 16} and {'b' * 16} are beaten on both counts by {'c' * 16}: less accurate, and dearer"
        self.assertEqual((len(longest), round(28 + len(longest) * CHAR, 6)), (110, 721.0))
        for name, data in drawn.items():
            with self.subTest(name):
                trace = derive_trace(data)
                self.claims_hold(data, trace, name)
                self.assertTrue(all(len(caption) / seconds <= 60 for _, seconds, caption in captions_of(trace)), name)

    def test_every_count_the_limits_allow_is_drawn_and_every_other_is_refused(self):
        """Every target from 70.0 to 88.0 for the lesson's configurations; every set of seconds of 0.5, 1.0 or 1.5 for all
        but small; every set of the lesson's names stretched to 16 characters; and every pair of configurations dearer
        than one of the first six of c1 to c8 and 0.5 or 1.5 below it, with the targets 77.0, 81.5 and 84.5: the limits
        draw exactly those every condition holds of, worked out here, 45 targets, 972 sets of seconds,
        24 sets of names and 160 pairs of dips, and refuse every other. The captions of each are read at 60
        characters a second at most. The node suite holds the model to the same counts."""
        allowed = {"targets": 0, "seconds": 0, "names": 0, "dips": 0}
        swept = {"targets": 0, "seconds": 0, "names": 0, "dips": 0}
        fastest = 0
        longest = {"shipped": 0, "beaten": 0, "rule": 0, "totals": 0, "practice": 0}
        for kind, what, data in sweep_inputs():
            swept[kind] += 1
            allow = drawable(data)
            self.assertEqual(limits_broken(data) == [], allow, what)
            if allow:
                allowed[kind] += 1
                trace = derive_trace(data)
                self.claims_hold(data, trace, what)
                fastest = max([fastest] + [len(caption) / seconds for _, seconds, caption in captions_of(trace)])
                for kind_of_line, line in zip(longest, foot_worked_out(worked_out(data))):
                    longest[kind_of_line] = max(longest[kind_of_line], len(line))
        self.assertEqual(swept, {"targets": 181, "seconds": 2187, "names": 256, "dips": 672})
        self.assertEqual((allowed, longest), ({"targets": 45, "seconds": 972, "names": 24, "dips": 160},
                                              {"shipped": 65, "beaten": 107, "rule": 75, "totals": 68, "practice": 89}),
                         "the counts allowed, and the longest lines at the foot in the sweep")
        self.assertLessEqual(fastest, 60)


def own_configurations():
    """The lesson's own configurations, as the fixture holds them."""
    return json.loads((FIXTURES / "configs.json").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
