"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every scaled list and every
sum is compared with one worked out another way, in exact fractions
(lesson_support.py). The last pin the page's animation, its further inputs
and the limits of what it can draw. The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import decimal
import itertools
import json
import math
import re
import unittest
from fractions import Fraction

from lesson_support import FIXTURES, PACKAGE, exact, expected, order_of, run_alone, run_source_alone, scaled_another_way, sum_another_way
from score_fusion import practice_answer
from score_fusion.solution import ANSWERS, KEYWORD, QUESTION, TOP, VECTOR, WEIGHT, cell, found, fused, fused_shipped, ranked, scaled, weighted_sum

NAMES = ["c1", "c2", "c3", "c4", "c5", "c6", "c7"]


class WorkedExample(unittest.TestCase):
    def close(self, got, exact_values):
        """Every value of `got` is the exact fraction, as near as a float can be."""
        self.assertEqual(sorted(got), sorted(exact_values))
        for name, value in exact_values.items():
            self.assertAlmostEqual(got[name], float(value), places=12, msg=name)

    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_two_lists_on_two_scales_with_three_chunks_in_both(self):
        self.assertEqual(KEYWORD, {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0})
        self.assertEqual(VECTOR, {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.40})
        self.assertEqual(sorted(set(KEYWORD) | set(VECTOR)), NAMES)
        self.assertEqual(sorted(set(KEYWORD) & set(VECTOR)), ["c1", "c2", "c3"])
        self.assertGreater(min(KEYWORD.values()), max(VECTOR.values()), "the lowest keyword score is above the highest similarity")
        self.assertTrue(all(0 < value < 1 for value in VECTOR.values()))
        self.assertEqual((WEIGHT, TOP, ANSWERS), (0.5, 3, ["c2", "c6"]))
        self.assertEqual(order_of(KEYWORD), ["c1", "c2", "c3", "c4", "c5"])
        self.assertEqual(order_of(VECTOR), ["c6", "c2", "c7", "c1", "c3"])
        self.assertIn("new phone", QUESTION)

    def test_get_with_a_default_and_a_set_of_the_names_of_both_lists(self):
        self.assertEqual((KEYWORD.get("c1", 0.0), KEYWORD.get("c6", 0.0)), (14.2, 0.0), "get gives the default for a chunk the list does not have")
        with self.assertRaises(KeyError):
            KEYWORD["c6"]
        self.assertEqual(sorted(set(KEYWORD) | set(VECTOR)), NAMES, "the names of either list, each once")
        self.assertEqual((min(KEYWORD.values()), max(KEYWORD.values())), (3.0, 14.2))
        self.assertEqual(sorted([("b", 1.0), ("a", 1.0), ("c", 2.0)], key=lambda item: (-item[1], item[0])), [("c", 2.0), ("a", 1.0), ("b", 1.0)])

    def test_the_weighted_sum_gives_a_chunk_nothing_from_a_list_that_lacks_it(self):
        total = weighted_sum(KEYWORD, VECTOR, WEIGHT)
        self.assertEqual(list(total), NAMES, "one entry for every chunk of either list, in the order of the names")
        self.close(total, sum_another_way([KEYWORD, VECTOR], [WEIGHT, 1 - WEIGHT], scale=False))
        self.assertAlmostEqual(total["c2"], 6.295, places=12)
        self.assertAlmostEqual(total["c4"], 3.55, places=12)
        self.assertAlmostEqual(total["c6"], 0.415, places=12)
        self.assertEqual(weighted_sum(KEYWORD, VECTOR, 1.0), {**dict.fromkeys(NAMES, 0.0), **KEYWORD}, "a weight of 1 is the keyword score alone")
        self.assertEqual(weighted_sum(KEYWORD, VECTOR, 0.0), {**dict.fromkeys(NAMES, 0.0), **VECTOR})
        self.close(weighted_sum(KEYWORD, VECTOR, 0.3), sum_another_way([KEYWORD, VECTOR], [0.3, 0.7], scale=False))
        self.assertEqual((weighted_sum({}, {}, 0.5), weighted_sum({"a": 2.0}, {}, 0.5), weighted_sum({}, {"a": 2.0}, 0.25)), ({}, {"a": 1.0}, {"a": 1.5}))

    def test_what_shipped_is_the_keyword_order(self):
        old = fused_shipped(KEYWORD, VECTOR, WEIGHT)
        self.assertEqual(old, weighted_sum(KEYWORD, VECTOR, WEIGHT))
        self.assertEqual(ranked(old), ["c1", "c2", "c3", "c4", "c5", "c6", "c7"], "the five chunks of the keyword list in its order, and below them the two that only the vector search found")
        self.assertEqual(ranked(old)[:5], ranked(KEYWORD))
        self.assertEqual(found(ranked(old)[:TOP], ANSWERS), 1)
        for weight in (0.2, 0.3, 0.5, 0.7, 0.9):
            self.assertEqual(ranked(fused_shipped(KEYWORD, VECTOR, weight))[:TOP], ["c1", "c2", "c3"], weight)
        self.assertEqual(ranked(fused_shipped(KEYWORD, VECTOR, 0.02))[:TOP], ["c2", "c6", "c7"], "only a weight near zero lets the similarity speak, and then the weight says nothing")

    def test_scaled_puts_the_lowest_score_at_0_and_the_highest_at_1(self):
        keyword, vector = scaled(KEYWORD), scaled(VECTOR)
        self.close(keyword, scaled_another_way(KEYWORD))
        self.close(vector, scaled_another_way(VECTOR))
        self.assertEqual((keyword["c5"], keyword["c1"], vector["c3"], vector["c6"]), (0.0, 1.0, 0.0, 1.0))
        self.assertAlmostEqual(keyword["c2"], 8.8 / 11.2, places=12)
        self.assertAlmostEqual(vector["c2"], 0.39 / 0.43, places=12)
        self.assertEqual(order_of(keyword), order_of(KEYWORD), "the order of a list is kept")
        self.assertEqual(order_of(vector), order_of(VECTOR))
        self.assertEqual(list(keyword), list(KEYWORD), "and so is the order of its entries")
        percent = {name: value * 100 for name, value in VECTOR.items()}
        self.close(scaled(percent), scaled_another_way(VECTOR))
        shifted = {name: value - 20 for name, value in KEYWORD.items()}
        self.close(scaled(shifted), scaled_another_way(KEYWORD))

    def test_scaled_with_one_chunk_equal_scores_and_no_chunk(self):
        self.assertEqual(scaled({"a": 7.5}), {"a": 1.0}, "one chunk is the best of its list")
        self.assertEqual(scaled({"a": 2.0, "b": 2.0, "c": 2.0}), {"a": 1.0, "b": 1.0, "c": 1.0}, "equal scores: nothing tells them apart")
        self.assertEqual(scaled({"a": 0.0, "b": 0.0}), {"a": 1.0, "b": 1.0})
        self.assertEqual(scaled({}), {})
        self.assertEqual(scaled({"a": -3.0, "b": 1.0, "c": -1.0}), {"a": 0.0, "b": 1.0, "c": 0.5})
        self.assertEqual(scaled({"a": 1.0, "b": 2.0}), {"a": 0.0, "b": 1.0})

    def test_fused_adds_the_two_scaled_lists(self):
        new = fused(KEYWORD, VECTOR, WEIGHT)
        self.close(new, sum_another_way([KEYWORD, VECTOR], [WEIGHT, 1 - WEIGHT]))
        self.assertEqual(new, weighted_sum(scaled(KEYWORD), scaled(VECTOR), WEIGHT))
        self.assertEqual(ranked(new), ["c2", "c1", "c6", "c7", "c3", "c4", "c5"])
        self.assertEqual([round(new[name], 2) for name in NAMES], [0.52, 0.85, 0.29, 0.18, 0.0, 0.5, 0.36])
        self.assertEqual(found(ranked(new)[:TOP], ANSWERS), 2)
        self.assertEqual(new["c6"], 0.5, "the best chunk of the vector list has half a point from it, and nothing from the other list")
        self.assertEqual(ranked(fused(KEYWORD, VECTOR, 1.0))[:5], ranked(KEYWORD), "all the weight on one list is that list")
        self.assertEqual(ranked(fused(KEYWORD, VECTOR, 0.0))[:5], ranked(VECTOR))
        for weight in (0.1, 0.25, 0.4, 0.6, 0.75, 0.9):
            self.close(fused(KEYWORD, VECTOR, weight), sum_another_way([KEYWORD, VECTOR], [weight, 1 - weight]))

    def test_the_scale_of_a_list_does_not_matter_to_the_rule(self):
        new = fused(KEYWORD, VECTOR, WEIGHT)
        tenfold = {name: value * 10 for name, value in KEYWORD.items()}
        percent = {name: value * 100 for name, value in VECTOR.items()}
        for keyword, vector in ((tenfold, VECTOR), (KEYWORD, percent), (tenfold, percent)):
            again = fused(keyword, vector, WEIGHT)
            for name in NAMES:
                self.assertAlmostEqual(again[name], new[name], places=12)
            self.assertEqual(ranked(again), ranked(new))
        self.assertEqual(ranked(fused_shipped(KEYWORD, percent, WEIGHT))[:TOP], ["c2", "c6", "c7"], "as shipped, the similarity in percent turns the order over: the larger numbers decide")
        self.assertEqual(ranked(fused_shipped(tenfold, VECTOR, WEIGHT)), ranked(fused_shipped(KEYWORD, VECTOR, WEIGHT)))

    def test_the_lowest_chunk_of_a_list_gets_what_a_missing_one_gets(self):
        new = fused(KEYWORD, VECTOR, WEIGHT)
        self.assertEqual(new["c5"], 0.0, "c5 is in the keyword list, at its lower end: it gets 0 from it, as if it were not there")
        self.assertEqual(scaled(KEYWORD)["c5"], 0.0)
        without = dict(KEYWORD)
        del without["c5"]
        self.assertNotIn("c5", fused(without, VECTOR, WEIGHT))
        other = fused(without, VECTOR, WEIGHT)
        self.assertEqual(other["c4"], 0.0, "and when it leaves, the list is scaled anew: c4 is the lowest one then")
        self.assertEqual((round(new["c2"], 3), round(other["c2"], 3)), (0.846, 0.784), "and c2 loses six hundredths, though neither of its scores has changed")

    def test_ranked_found_and_cell(self):
        self.assertEqual(ranked({"b": 1.0, "a": 1.0, "c": 3.0}), ["c", "a", "b"], "of two equal scores, the earlier name")
        self.assertEqual(ranked({}), [])
        self.assertEqual((found(["c1", "c2", "c3"], ANSWERS), found(["c2", "c1", "c6"], ANSWERS), found([], ANSWERS), found(["c6"], [])), (1, 2, 0, 0))
        self.assertEqual((cell(KEYWORD, "c1"), cell(KEYWORD, "c6"), cell(VECTOR, "c3"), cell({"a": 0.0}, "a")), ("14.20", "-", "0.40", "0.00"))

    def test_inputs_are_not_modified_and_every_call_returns_a_new_dictionary(self):
        keyword, vector = copy.deepcopy(KEYWORD), copy.deepcopy(VECTOR)
        first, second = fused(KEYWORD, VECTOR, WEIGHT), fused(KEYWORD, VECTOR, WEIGHT)
        self.assertEqual(first, second)
        self.assertIsNot(first, second)
        self.assertIsNot(scaled(KEYWORD), KEYWORD)
        fused_shipped(KEYWORD, VECTOR, WEIGHT)
        ranked(first)
        practice_answer.fused_all([KEYWORD, VECTOR, practice_answer.RECENT], practice_answer.WEIGHTS)
        self.assertEqual((KEYWORD, VECTOR), (keyword, vector))
        self.assertEqual((list(KEYWORD), list(VECTOR)), (["c1", "c2", "c3", "c4", "c5"], ["c6", "c2", "c7", "c1", "c3"]))


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its fused_all replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def fused_all(lists, weights):")
        end = starter.index("def shown(scores):")
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def version(self, loop, strict=", strict=True"):
        return f'''def fused_all(lists, weights):
    total = {{}}
    for scores in lists:
        for name in scores:
            total[name] = 0.0
    for scores, weight in zip(lists, weights{strict}):
{loop}
    return total'''

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: with the third list and the weights 0.4, 0.4 and 0.2 the order is c2 c6 c1 c7 c4 c3 c5; got: c2 c6 c7 c1 c3 c4 c5\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_adds_the_scores_as_they_come(self):
        raw = self.version('''        for name, score in scores.items():
            total[name] += weight * score''')
        self.assertTrue(self.first_line_of(raw).startswith("NOT OK: with two lists and a weight of 0.5 each, fused_all gives what fused gives: c2 0.85, c1 0.52, c6 0.50"))

    def test_starter_check_catches_a_version_that_scales_the_sum_and_not_the_lists(self):
        late = '''def fused_all(lists, weights):
    total = {}
    for scores in lists:
        for name in scores:
            total[name] = 0.0
    for scores, weight in zip(lists, weights, strict=True):
        for name, score in scores.items():
            total[name] += weight * score
    return scaled(total)'''
        self.assertTrue(self.first_line_of(late).endswith("got: c1 1.00, c2 0.85, c3 0.66, c4 0.46, c5 0.16, c6 0.01, c7 0.00"))

    def test_starter_check_catches_a_version_that_gives_every_list_the_same_weight(self):
        equal = self.version('''        for name, score in scaled(scores).items():
            total[name] += score / len(lists)''')
        self.assertEqual(self.first_line_of(equal), "NOT OK: with the third list and the weights 0.4, 0.4 and 0.2 the order is c2 c6 c1 c7 c4 c3 c5; got: c6 c2 c7 c1 c4 c3 c5")

    def test_starter_check_catches_a_version_that_leaves_one_list_unscaled(self):
        partly = '''def fused_all(lists, weights):
    total = {}
    for scores in lists:
        for name in scores:
            total[name] = 0.0
    place = 0
    for scores, weight in zip(lists, weights, strict=True):
        if place < 2:
            scores = scaled(scores)
        place += 1
        for name, score in scores.items():
            total[name] += weight * score
    return total'''
        self.assertTrue(self.first_line_of(partly).startswith("NOT OK: with the third list and the weights 0.4, 0.4 and 0.2 the order is") or
                        self.first_line_of(partly).startswith("NOT OK: every list is scaled by itself"))

    def test_starter_check_catches_a_version_that_lets_zip_drop_a_list_without_a_word(self):
        self.assertEqual(self.first_line_of(self.version('''        for name, score in scaled(scores).items():
            total[name] += weight * score''', strict="")),
                         "NOT OK: three lists and two weights do not fit: raise ValueError, or let zip do it with strict=True")

    def test_starter_check_catches_a_version_that_shares_a_weight_among_the_lists_that_have_a_chunk(self):
        shared = '''def fused_all(lists, weights):
    total = {}
    have = {}
    for scores, weight in zip(lists, weights, strict=True):
        for name, score in scaled(scores).items():
            total[name] = total.get(name, 0.0) + weight * score
            have[name] = have.get(name, 0.0) + weight
    for name in total:
        total[name] = total[name] / have[name]
    return total'''
        self.assertTrue(self.first_line_of(shared).startswith("NOT OK: with two lists and a weight of 0.5 each"))

    def test_a_version_with_a_check_of_its_own_and_an_index_also_prints_the_expected_output(self):
        other = '''def fused_all(lists, weights):
    if len(lists) != len(weights):
        raise ValueError("a weight for every list")
    total = {}
    for place in range(len(lists)):
        for name, score in scaled(lists[place]).items():
            total[name] = total.get(name, 0.0) + weights[place] * score
    return total'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_adds_any_number_of_lists_each_on_one_scale(self):
        fused_all, recent, weights = practice_answer.fused_all, practice_answer.RECENT, practice_answer.WEIGHTS
        self.assertEqual((recent, weights), ({"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}, [0.4, 0.4, 0.2]))
        self.assertEqual((practice_answer.KEYWORD, practice_answer.VECTOR), (KEYWORD, VECTOR))
        three = fused_all([KEYWORD, VECTOR, recent], weights)
        exact_three = sum_another_way([KEYWORD, VECTOR, recent], weights)
        self.assertEqual(sorted(three), NAMES)
        for name in NAMES:
            self.assertAlmostEqual(three[name], float(exact_three[name]), places=12)
        self.assertEqual(ranked(three), ["c2", "c6", "c1", "c7", "c4", "c3", "c5"])
        self.assertEqual(ranked(three), order_of(exact_three))
        two = fused_all([KEYWORD, VECTOR], [0.5, 0.5])
        self.assertEqual(two, fused(KEYWORD, VECTOR, 0.5), "two lists and half a point each: the worked function, to the last digit")
        self.assertEqual(fused_all([KEYWORD], [1.0]), scaled(KEYWORD))
        self.assertEqual(fused_all([KEYWORD], [0.25]), {name: 0.25 * value for name, value in scaled(KEYWORD).items()})
        self.assertEqual(fused_all([], []), {})
        self.assertEqual(fused_all([{}, {"a": 3.0}], [0.5, 0.5]), {"a": 0.5})
        for lists, some in (([KEYWORD, VECTOR, recent], [0.5, 0.5]), ([KEYWORD], [0.5, 0.5]), ([KEYWORD, VECTOR], [])):
            with self.assertRaises(ValueError):
                fused_all(lists, some)
        self.assertEqual(practice_answer.fused(KEYWORD, VECTOR, WEIGHT), fused(KEYWORD, VECTOR, WEIGHT), "the practice file has the worked functions unchanged")
        self.assertEqual(practice_answer.shown({"b": 0.5, "a": 0.75}), "a 0.75, b 0.50")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def fused_all(lists, weights):"))
        self.assertEqual(segment(answer, "def shown(scores):"), segment(starter, "def shown(scores):"))
        self.assertEqual(segment(starter, "def weighted_sum(", "def scaled("), segment(text, "def weighted_sum(", "def fused_shipped("), "the practice has the worked example's weighted_sum")
        self.assertEqual(segment(starter, "def scaled(", "def fused_all("), segment(text, "def scaled(", "def found("), "and its scaled, fused, and ranked, unchanged")


def derive_trace(data=None):
    """Everything the animation shows, from the real functions: for every
    chunk its two scores, the sum as shipped, the two scaled scores, and the
    sum with the rule; the three orders; how many answering chunks each
    first three hold; and the practice variation. Of the lesson's own scores,
    or of any input of the same fields, whose lists the real functions are
    given in place of the lesson's."""
    if data is None:
        question, weight, top, answers, keyword, vector = QUESTION, WEIGHT, TOP, ANSWERS, KEYWORD, VECTOR
        recent, weights = practice_answer.RECENT, practice_answer.WEIGHTS
    else:
        question, weight, answers, keyword, vector = data["question"], data["weight"], data["answers"], data["keyword"], data["vector"]
        top = int(data["top"])         # JSON's 3.0 is the whole number 3, as JavaScript reads it
        recent, weights = data["practice"]["recent"], data["practice"]["weights"]
    old, new = fused_shipped(keyword, vector, weight), fused(keyword, vector, weight)
    scaled_keyword, scaled_vector = scaled(keyword), scaled(vector)
    three = practice_answer.fused_all([keyword, vector, recent], weights)
    return {
        "question": question, "weight": weight, "top": top, "answers": answers,
        "chunks": [{"name": name, "keyword": keyword.get(name), "vector": vector.get(name), "shipped": old[name],
                    "scaledKeyword": scaled_keyword.get(name), "scaledVector": scaled_vector.get(name), "rule": new[name]} for name in sorted(old)],
        "keywordOrder": ranked(keyword), "shippedOrder": ranked(old), "ruleOrder": ranked(new),
        "found": {"shipped": found(ranked(old)[:top], answers), "rule": found(ranked(new)[:top], answers)},
        "practice": {"weights": weights, "order": ranked(three), "scores": {name: three[name] for name in sorted(three)}},
    }


# The limits of the figure (scoreFusionModel.js), mirrored in its order: the model refuses, with the first limit an
# input breaks, any search whose steps it cannot tell truthfully or whose picture it cannot hold.
PREFIX = "these scores cannot be drawn truthfully: "
FIELDS = ["question", "weight", "top", "answers", "keyword", "vector", "practice"]
CHUNKS = 7
FEWEST_IN_BOTH = 2
MOST_IN_BOTH = 4
PLACES_CLEAR = 448
RIGHT = 872
LONGEST_LINE = 133
CHAR = 6.3
SHIPPED_X = 200
SHIPPED_PER_UNIT = 26
DURATION = {"intro": 4.2, "raw": 4.4, "shippedTop": 4.6, "scale": 4.4, "add": 4.2, "ruleTop": 4.4, "totals": 4.0, "practice": 4.4}
LIMITS = ["fields", "question", "weight", "top", "lists", "names", "keyword", "vector", "chunks", "sums", "both", "ends", "answers",
          "practice", "recent", "weights", "order", "shipped", "best", "rule", "line"]
FURTHER_CAPTIONS = [
    [
        "7 chunks for one question. A keyword search scored 5 of them and a vector search 4: r11 and r14 are in both lists.",
        "As shipped the two scores are added as they come, half and half. The keyword score runs up to 11.6, and the similarity stays under 1.",
        "So the sum is the keyword order, and its first 3 are r11, r12 and r13. Of the chunks that answer the question, r11, r16 and r17, 1 is among them.",
        "With the rule each list is brought to the scale from 0 to 1 first: its lowest score becomes 0, and its highest 1.",
        "Then they are added with the same weight of 0.5. r11 is high in both lists, and r16 is the best of the vector list.",
        "Now the first 3 are r11, r16 and r12, and 2 of the 3 answering chunks are among them.",
        "As shipped the similarity can add 0.430 at most. On one scale each list can add 0.5.",
        "Practice variation: a third list, how lately a chunk was updated, and weights of 0.35, 0.4 and 0.25. The first 3 are then r11, r16 and r17.",
    ],
    [
        "7 chunks for one question. A keyword search scored 6 of them and a vector search 5: hr201, hr202, hr203 and hr205 are in both lists.",
        "As shipped the two scores are added as they come, half and half. The keyword score runs up to 14.8, and the similarity stays under 1.",
        "So the sum is the keyword order, and its first 3 are hr201, hr202 and hr203. Of the chunks that answer the question, hr203 and hr205, 1 is among them.",
        "With the rule each list is brought to the scale from 0 to 1 first: its lowest score becomes 0, and its highest 1.",
        "Then they are added with the same weight of 0.5. hr203 is high in both lists, and hr207 is the best of the vector list.",
        "Now the first 3 are hr203, hr205 and hr201, and 2 of the 2 answering chunks are among them.",
        "As shipped the similarity can add 0.465 at most. On one scale each list can add 0.5.",
        "Practice variation: a third list, how lately a chunk was updated, and weights of 0.3, 0.5 and 0.2. The first 3 are then hr205, hr203 and hr207.",
    ],
]
NAME = re.compile(r"[A-Za-z0-9]{1,7}")
# The names every JavaScript record answers to, its own or not (Object.prototype's): a chunk with one of them that only
# one list scores would be found in the other list too. Of these only valueOf is 1 to 7 letters and digits.
INHERITED = ("constructor", "__defineGetter__", "__defineSetter__", "hasOwnProperty", "__lookupGetter__", "__lookupSetter__",
             "isPrototypeOf", "propertyIsEnumerable", "toString", "valueOf", "__proto__", "toLocaleString")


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


def js_number(value):
    """A number as JavaScript writes it into a text: the fewest digits that give the number back, a whole number without
    a decimal point, and with an exponent under 1e-6 and from 1e21."""
    value = float(value)
    if value == 0:
        return "0"
    digits = decimal.Decimal(repr(value))
    if 1e-6 <= abs(value) < 1e21:
        return format(digits.to_integral_value() if value.is_integer() else digits, "f")
    sign, figures, exponent = digits.normalize().as_tuple()
    text, power = "".join(map(str, figures)), exponent + len(figures) - 1
    return f"{'-' if sign else ''}{text[0]}{'.' + text[1:] if len(text) > 1 else ''}e{'+' if power >= 0 else '-'}{abs(power)}"


def ordinal(place):
    """A place as the figure writes it: 1st, 2nd, 3rd, 4th."""
    return f"{place}{'st' if place == 1 else 'nd' if place == 2 else 'rd' if place == 3 else 'th'}"


def shipped_end(chunk, weight):
    """Where the sum as shipped of a chunk ends, as the figure works it out: written 6 px after its bar, which grows
    26 px a point from 200 px, in characters of 6.3 px; past the places already when the bar alone is."""
    keyword = chunk["keyword"] if chunk["keyword"] is not None else 0
    vector = chunk["vector"] if chunk["vector"] is not None else 0
    start = SHIPPED_X + weight * keyword * SHIPPED_PER_UNIT + (1 - weight) * vector * SHIPPED_PER_UNIT + 6
    return start if start > PLACES_CLEAR else start + len(js_fixed(chunk["shipped"], 3)) * CHAR


def shipped_line(order, top, answers, hits):
    """The line as shipped at the foot, as the figure writes it."""
    first = order[:top]
    missed = ", ".join(f"{name} is {ordinal(order.index(name) + 1)} of {len(order)}" for name in answers if name not in first)
    return f"as shipped the first {top} are {' '.join(first)}, which is the keyword order: {hits} of {len(answers)} answering chunks, and {missed}"


def practice_line(weights, top, order):
    """The line of the practice at the foot, as the figure writes it."""
    return f"practice: with a third list and the weights {' '.join(js_number(weight) for weight in weights)}, the first {top} are {' '.join(order[:top])}"


def captions_of(trace):
    """The figure's eight captions of a trace, with the seconds each is on show, as buildTimeline writes them."""
    chunks, top, answers, weight = trace["chunks"], trace["top"], trace["answers"], trace["weight"]
    both = [chunk["name"] for chunk in chunks if chunk["keyword"] is not None and chunk["vector"] is not None]
    highest = max(chunk["keyword"] if chunk["keyword"] is not None else 0 for chunk in chunks)
    widest = max((1 - weight) * (chunk["vector"] if chunk["vector"] is not None else 0) for chunk in chunks)
    best_vector = next(chunk["name"] for chunk in chunks if chunk["scaledVector"] == 1)
    texts = [
        ("intro", f"{len(chunks)} chunks for one question. A keyword search scored {sum(1 for chunk in chunks if chunk['keyword'] is not None)} of them and a vector search "
                  f"{sum(1 for chunk in chunks if chunk['vector'] is not None)}: {joined(both)} are in both lists."),
        ("raw", f"As shipped the two scores are added as they come, half and half. The keyword score runs up to {js_number(highest)}, and the similarity stays under 1."),
        ("shippedTop", f"So the sum is the keyword order, and its first {top} are {joined(trace['shippedOrder'][:top])}. Of the chunks that answer the question, "
                       f"{joined(answers)}, {trace['found']['shipped']} is among them."),
        ("scale", "With the rule each list is brought to the scale from 0 to 1 first: its lowest score becomes 0, and its highest 1."),
        ("add", f"Then they are added with the same weight of {js_number(weight)}. {trace['ruleOrder'][0]} is high in both lists, and {best_vector} is the best of the vector list."),
        ("ruleTop", f"Now the first {top} are {joined(trace['ruleOrder'][:top])}, and {trace['found']['rule']} of the {len(answers)} answering chunks are among them."),
        ("totals", f"As shipped the similarity can add {js_fixed(widest, 3)} at most. On one scale each list can add {js_number(weight)}."),
        ("practice", f"Practice variation: a third list, how lately a chunk was updated, and weights of {joined([js_number(one) for one in trace['practice']['weights']])}. "
                     f"The first {top} are then {joined(trace['practice']['order'][:top])}."),
    ]
    return [(kind, DURATION[kind], text) for kind, text in texts]


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, FIELDS):
        return "fields"
    question, weight, top, answers, keyword, vector, practice = (data[name] for name in FIELDS)
    if not (isinstance(question, str) and len(question) > 0):
        return "question"
    if not (is_number(weight) and weight == 0.5):
        return "weight"
    if not (is_number(top) and top == 3):
        return "top"
    if not (isinstance(keyword, dict) and isinstance(vector, dict)):
        return "lists"
    if not all(NAME.fullmatch(name) for name in [*keyword, *vector]) or any(name in INHERITED for name in [*keyword, *vector]):
        return "names"
    if not all(is_number(score) and score >= 0 for score in keyword.values()):
        return "keyword"
    if not all(is_number(score) and 0 <= score < 1 and js_fixed(score, 2) != "1.00" for score in vector.values()):
        return "vector"
    shipped = weighted_sum(keyword, vector, weight)
    chunks = [{"name": name, "keyword": keyword.get(name), "vector": vector.get(name), "shipped": shipped[name]} for name in sorted(shipped)]
    if len(chunks) != CHUNKS:
        return "chunks"
    if any(shipped_end(chunk, weight) > PLACES_CLEAR for chunk in chunks):
        return "sums"
    both = [chunk["name"] for chunk in chunks if chunk["keyword"] is not None and chunk["vector"] is not None]
    if not FEWEST_IN_BOTH <= len(both) <= MOST_IN_BOTH:
        return "both"
    for scores in (keyword, vector):
        written = [js_fixed(value, 2) for value in scores.values()]
        if written.count(js_fixed(max(scores.values()), 2)) != 1 or written.count(js_fixed(min(scores.values()), 2)) != 1:
            return "ends"
    names = [chunk["name"] for chunk in chunks]
    if not (isinstance(answers, list) and len(answers) >= 2 and all(isinstance(name, str) and name in names for name in answers) and len(set(answers)) == len(answers)):
        return "answers"
    if not keyed(practice, ["recent", "weights"]):
        return "practice"
    recent, weights = practice["recent"], practice["weights"]
    if not (isinstance(recent, dict) and recent and all(name in names and is_number(score) and 0 <= score <= 1 for name, score in recent.items())):
        return "recent"
    if not (isinstance(weights, list) and len(weights) == 3 and all(is_number(one) and 0.01 <= one <= 0.99 for one in weights)):
        return "weights"
    trace = derive_trace(data)
    top = trace["top"]
    keyword_order, shipped_order, rule_order, hits = trace["keywordOrder"], trace["shippedOrder"], trace["ruleOrder"], trace["found"]
    if not (len(keyword_order) >= top and shipped_order[:len(keyword_order)] == keyword_order):
        return "order"
    if hits["shipped"] != 1:
        return "shipped"
    best = next(chunk for chunk in trace["chunks"] if chunk["name"] == rule_order[0])
    vector_best = next(chunk["name"] for chunk in trace["chunks"] if chunk["scaledVector"] == 1)
    if not (best["scaledKeyword"] is not None and best["scaledVector"] is not None and best["scaledKeyword"] >= 0.5 and best["scaledVector"] >= 0.5
            and best["name"] != vector_best):
        return "best"
    if hits["rule"] < 2:
        return "rule"
    if (len(shipped_line(shipped_order, top, trace["answers"], hits["shipped"])) > LONGEST_LINE
            or len(practice_line(trace["practice"]["weights"], top, trace["practice"]["order"])) > LONGEST_LINE):
        return "line"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


GONE = "@gone@"
# Inputs at the edges of the limits: the same list, under the same names, as the node suite's. Each is the lesson's
# scores, the shop or the handbook with changes, a path and a value each (GONE takes the name away), or
# a whole input. Each is drawn (key None), or refused at the first limit it breaks.
LIMIT_CASES = json.loads(r"""[
  {"name": "an input without its answers", "base": "lesson", "changes": [[["answers"], "@gone@"]], "key": "fields"},
  {"name": "an input without its practice", "base": "lesson", "changes": [[["practice"], "@gone@"]], "key": "fields"},
  {"name": "an input with a further field", "base": "lesson", "changes": [[["seed"], 1]], "key": "fields"},
  {"name": "an input that is a list", "base": null, "input": [], "key": "fields"},
  {"name": "an input that is null", "base": null, "input": null, "key": "fields"},
  {"name": "an empty question", "base": "lesson", "changes": [[["question"], ""]], "key": "question"},
  {"name": "a question that is a number", "base": "lesson", "changes": [[["question"], 7]], "key": "question"},
  {"name": "a question that is null", "base": "lesson", "changes": [[["question"], null]], "key": "question"},
  {"name": "a question of one character", "base": "lesson", "changes": [[["question"], "?"]], "key": null},
  {"name": "a question of spaces", "base": "lesson", "changes": [[["question"], "   "]], "key": null},
  {"name": "a question in Spanish", "base": "lesson", "changes": [[["question"], "¿Puedo devolver un regalo sin el recibo?"]], "key": null},
  {"name": "a question that is a lone surrogate", "base": "lesson", "changes": [[["question"], "\ud800"]], "key": null},
  {"name": "a weight of 0.6", "base": "lesson", "changes": [[["weight"], 0.6]], "key": "weight"},
  {"name": "a weight of 0.5 written as text", "base": "lesson", "changes": [[["weight"], "0.5"]], "key": "weight"},
  {"name": "a weight of true", "base": "lesson", "changes": [[["weight"], true]], "key": "weight"},
  {"name": "a weight of the double after 0.5", "base": "lesson", "changes": [[["weight"], 0.5000000000000001]], "key": "weight"},
  {"name": "a weight of the double before 0.5", "base": "lesson", "changes": [[["weight"], 0.49999999999999994]], "key": "weight"},
  {"name": "a top of 2", "base": "lesson", "changes": [[["top"], 2]], "key": "top"},
  {"name": "a top of 4", "base": "lesson", "changes": [[["top"], 4]], "key": "top"},
  {"name": "a top of 3.0", "base": "lesson", "changes": [[["top"], 3.0]], "key": null},
  {"name": "a top of true", "base": "lesson", "changes": [[["top"], true]], "key": "top"},
  {"name": "a top of \"3\"", "base": "lesson", "changes": [[["top"], "3"]], "key": "top"},
  {"name": "keyword scores that are a list", "base": "lesson", "changes": [[["keyword"], [["c1", 14.2], ["c2", 11.8], ["c3", 9.5], ["c4", 7.1], ["c5", 3.0]]]], "key": "lists"},
  {"name": "keyword scores that are a number", "base": "lesson", "changes": [[["keyword"], 14.2]], "key": "lists"},
  {"name": "vector scores that are null", "base": "lesson", "changes": [[["vector"], null]], "key": "lists"},
  {"name": "vector scores that are a list", "base": "lesson", "changes": [[["vector"], [0.83, 0.79, 0.71, 0.42, 0.4]]], "key": "lists"},
  {"name": "a chunk named with 8 characters", "base": "lesson", "changes": [[["keyword"], {"chunk001": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "chunk001": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": "names"},
  {"name": "a chunk named with 7 characters, the longest there can be", "base": "lesson", "changes": [[["keyword"], {"chunk01": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "chunk01": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": null},
  {"name": "a chunk named with a space", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c 7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c 7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": "names"},
  {"name": "a chunk named with a hyphen", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c-7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c-7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": "names"},
  {"name": "a chunk with no name", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": "names"},
  {"name": "a chunk named __proto__", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "__proto__": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": "names"},
  {"name": "a chunk named constructor", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "constructor": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": "names"},
  {"name": "a chunk named with an accented letter", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "cé": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": "names"},
  {"name": "a chunk named with a full-width digit", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "c５": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": "names"},
  {"name": "a chunk named 1", "base": "lesson", "changes": [[["keyword"], {"1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": null},
  {"name": "chunks named 9 and 10", "base": "lesson", "changes": [[["keyword"], {"9": 14.2, "10": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}], [["vector"], {"c6": 0.83, "10": 0.79, "c7": 0.71, "9": 0.42, "c3": 0.4}], [["answers"], ["10", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "10": 0.1}]], "key": null},
  {"name": "a chunk named with capitals", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "FAQ2": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}], [["vector"], {"c6": 0.83, "FAQ2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["FAQ2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "FAQ2": 0.1}]], "key": null},
  {"name": "a chunk of the vector list only, named with 8 characters", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "vector07": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "vector07": 0.6, "c4": 0.5, "c2": 0.1}]], "key": "names"},
  {"name": "a chunk named valueOf, of the keyword list only", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "valueOf": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": "names"},
  {"name": "a chunk named valueOf, of the vector list only", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "valueOf": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "valueOf": 0.6, "c4": 0.5, "c2": 0.1}]], "key": "names"},
  {"name": "a chunk named valueOf, of both lists", "base": "lesson", "changes": [[["keyword"], {"valueOf": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "valueOf": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": "names"},
  {"name": "a chunk named toString", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "toString": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": "names"},
  {"name": "a chunk named valueof, in small letters", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "valueof": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": null},
  {"name": "a chunk named length", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "length": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": null},
  {"name": "a keyword score of -1", "base": "lesson", "changes": [[["keyword", "c5"], -1]], "key": "keyword"},
  {"name": "a keyword score of 0", "base": "lesson", "changes": [[["keyword", "c5"], 0]], "key": "order"},
  {"name": "a keyword score of minus zero", "base": "lesson", "changes": [[["keyword", "c5"], -0.0]], "key": "order"},
  {"name": "a keyword score that is text", "base": "lesson", "changes": [[["keyword", "c3"], "9.5"]], "key": "keyword"},
  {"name": "a keyword score of null", "base": "lesson", "changes": [[["keyword", "c3"], null]], "key": "keyword"},
  {"name": "a keyword score of true", "base": "lesson", "changes": [[["keyword", "c3"], true]], "key": "keyword"},
  {"name": "a keyword score too large for a double", "base": "lesson", "changes": [[["keyword", "c1"], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "keyword"},
  {"name": "a keyword score of 1e308", "base": "lesson", "changes": [[["keyword", "c1"], 100000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "sums"},
  {"name": "a keyword score of two to the 53 and one", "base": "lesson", "changes": [[["keyword", "c1"], 9007199254740993]], "key": "sums"},
  {"name": "a keyword score of 3 written whole", "base": "lesson", "changes": [[["keyword", "c5"], 3]], "key": null},
  {"name": "a similarity of 1", "base": "lesson", "changes": [[["vector", "c6"], 1]], "key": "vector"},
  {"name": "a similarity of 1.0", "base": "lesson", "changes": [[["vector", "c6"], 1.0]], "key": "vector"},
  {"name": "a similarity of 0.999, written 1.00", "base": "lesson", "changes": [[["vector", "c6"], 0.999]], "key": "vector"},
  {"name": "a similarity of the double before 1, written 1.00", "base": "lesson", "changes": [[["vector", "c6"], 0.9999999999999999]], "key": "vector"},
  {"name": "a similarity of 0.995, written 0.99, the most there can be", "base": "lesson", "changes": [[["vector", "c6"], 0.995]], "key": null},
  {"name": "a similarity of the double after 0.995, written 1.00", "base": "lesson", "changes": [[["vector", "c6"], 0.9950000000000001]], "key": "vector"},
  {"name": "a similarity of 0.994", "base": "lesson", "changes": [[["vector", "c6"], 0.994]], "key": null},
  {"name": "a similarity of -0.1", "base": "lesson", "changes": [[["vector", "c3"], -0.1]], "key": "vector"},
  {"name": "a similarity of 0", "base": "lesson", "changes": [[["vector", "c3"], 0]], "key": null},
  {"name": "a similarity that is text", "base": "lesson", "changes": [[["vector", "c3"], "0.4"]], "key": "vector"},
  {"name": "a similarity of null", "base": "lesson", "changes": [[["vector", "c3"], null]], "key": "vector"},
  {"name": "a similarity too large for a double", "base": "lesson", "changes": [[["vector", "c3"], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "vector"},
  {"name": "an eighth chunk, in the vector list", "base": "lesson", "changes": [[["vector", "c8"], 0.5]], "key": "chunks"},
  {"name": "an eighth chunk, in the keyword list", "base": "lesson", "changes": [[["keyword", "c8"], 4.0]], "key": "chunks"},
  {"name": "six chunks", "base": "lesson", "changes": [[["vector", "c7"], "@gone@"]], "key": "chunks"},
  {"name": "the shop with an eighth chunk", "base": "shop", "changes": [[["vector", "r18"], 0.5]], "key": "chunks"},
  {"name": "a sum as shipped that ends at 447.97 px, the widest there can be", "base": "lesson", "changes": [[["keyword", "c1"], 15.77]], "key": null},
  {"name": "a sum as shipped that ends at 448.1 px", "base": "lesson", "changes": [[["keyword", "c1"], 15.78]], "key": "sums"},
  {"name": "a keyword score of 100", "base": "lesson", "changes": [[["keyword", "c1"], 100]], "key": "sums"},
  {"name": "a sum as shipped of 10 or more", "base": "lesson", "changes": [[["keyword", "c1"], 19.6]], "key": "sums"},
  {"name": "the handbook with its widest sum widened past the places", "base": "handbook", "changes": [[["keyword", "hr201"], 16.0]], "key": "sums"},
  {"name": "two chunks in both lists, the fewest", "base": "lesson", "changes": [[["vector", "c1"], "@gone@"]], "key": null},
  {"name": "one chunk in both lists", "base": "lesson", "changes": [[["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c4": 0.3, "c5": 0.2}], [["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5}]], "key": "both"},
  {"name": "four chunks in both lists, the most", "base": "lesson", "changes": [[["vector", "c4"], 0.5]], "key": null},
  {"name": "five chunks in both lists", "base": "lesson", "changes": [[["vector", "c4"], 0.5], [["vector", "c5"], 0.45]], "key": "both"},
  {"name": "no chunk in both lists", "base": "lesson", "changes": [[["vector"], {"c6": 0.83, "c7": 0.71}]], "key": "both"},
  {"name": "two highest keyword scores", "base": "lesson", "changes": [[["keyword", "c2"], 14.2]], "key": "ends"},
  {"name": "two lowest keyword scores", "base": "lesson", "changes": [[["keyword", "c4"], 3.0]], "key": "ends"},
  {"name": "two highest similarities", "base": "lesson", "changes": [[["vector", "c2"], 0.83]], "key": "ends"},
  {"name": "two lowest similarities", "base": "lesson", "changes": [[["vector", "c1"], 0.4]], "key": "ends"},
  {"name": "two lowest keyword scores, 3 and 3.0", "base": "lesson", "changes": [[["keyword", "c4"], 3]], "key": "ends"},
  {"name": "two lowest keyword scores a double apart, both written 3.00", "base": "lesson", "changes": [[["keyword", "c4"], 3.0000000000000004]], "key": "ends"},
  {"name": "two lowest keyword scores written apart, 3.01 and 3.00", "base": "lesson", "changes": [[["keyword", "c4"], 3.01]], "key": null},
  {"name": "two highest keyword scores written alike, 14.20", "base": "lesson", "changes": [[["keyword", "c2"], 14.199]], "key": "ends"},
  {"name": "two highest keyword scores written apart, 14.20 and 14.19", "base": "lesson", "changes": [[["keyword", "c2"], 14.19]], "key": "order"},
  {"name": "two lowest similarities written alike, 0.40", "base": "lesson", "changes": [[["vector", "c1"], 0.404]], "key": "ends"},
  {"name": "two highest similarities written alike, 0.83", "base": "lesson", "changes": [[["vector", "c2"], 0.8299]], "key": "ends"},
  {"name": "two lowest similarities written apart, 0.41 and 0.40", "base": "lesson", "changes": [[["vector", "c1"], 0.41]], "key": null},
  {"name": "one answer", "base": "lesson", "changes": [[["answers"], ["c2"]]], "key": "answers"},
  {"name": "an answer given twice", "base": "lesson", "changes": [[["answers"], ["c2", "c2"]]], "key": "answers"},
  {"name": "an answer that is no chunk", "base": "lesson", "changes": [[["answers"], ["c2", "c9"]]], "key": "answers"},
  {"name": "an answer that is a number", "base": "lesson", "changes": [[["answers"], ["c2", 6]]], "key": "answers"},
  {"name": "answers that are a text", "base": "lesson", "changes": [[["answers"], "c2 c6"]], "key": "answers"},
  {"name": "answers that are lists", "base": "lesson", "changes": [[["answers"], [["c2"], ["c6"]]]], "key": "answers"},
  {"name": "three answers", "base": "lesson", "changes": [[["answers"], ["c2", "c6", "c7"]]], "key": null},
  {"name": "the answers in the other order", "base": "lesson", "changes": [[["answers"], ["c6", "c2"]]], "key": null},
  {"name": "a practice without its weights", "base": "lesson", "changes": [[["practice", "weights"], "@gone@"]], "key": "practice"},
  {"name": "a practice with a further field", "base": "lesson", "changes": [[["practice", "teacher"], "t2"]], "key": "practice"},
  {"name": "a practice that is a list", "base": "lesson", "changes": [[["practice"], [{"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}, [0.4, 0.4, 0.2]]]], "key": "practice"},
  {"name": "a third list with a chunk of neither list", "base": "lesson", "changes": [[["practice", "recent", "c9"], 0.5]], "key": "recent"},
  {"name": "an empty third list", "base": "lesson", "changes": [[["practice", "recent"], {}]], "key": "recent"},
  {"name": "a third list with a score of 1.5", "base": "lesson", "changes": [[["practice", "recent", "c7"], 1.5]], "key": "recent"},
  {"name": "a third list with a score of -0.1", "base": "lesson", "changes": [[["practice", "recent", "c7"], -0.1]], "key": "recent"},
  {"name": "a third list with a score that is text", "base": "lesson", "changes": [[["practice", "recent", "c7"], "0.6"]], "key": "recent"},
  {"name": "a third list that is a list", "base": "lesson", "changes": [[["practice", "recent"], [0.9, 0.6, 0.5, 0.1]]], "key": "recent"},
  {"name": "a third list of one chunk", "base": "lesson", "changes": [[["practice", "recent"], {"c6": 0.9}]], "key": null},
  {"name": "a third list of 0 and 1", "base": "lesson", "changes": [[["practice", "recent"], {"c6": 1, "c2": 0}]], "key": null},
  {"name": "a third list of every chunk", "base": "lesson", "changes": [[["practice", "recent"], {"c1": 0.1, "c2": 0.2, "c3": 0.3, "c4": 0.4, "c5": 0.5, "c6": 0.6, "c7": 0.7}]], "key": null},
  {"name": "the shop with a third list of one chunk", "base": "shop", "changes": [[["practice", "recent"], {"r16": 0.9}]], "key": null},
  {"name": "the shop with the practice of the handbook", "base": "shop", "changes": [[["practice"], {"recent": {"hr205": 1.0, "hr204": 0.7, "hr203": 0.2, "hr201": 0.1}, "weights": [0.3, 0.5, 0.2]}]], "key": "recent"},
  {"name": "two weights", "base": "lesson", "changes": [[["practice", "weights"], [0.5, 0.5]]], "key": "weights"},
  {"name": "four weights", "base": "lesson", "changes": [[["practice", "weights"], [0.4, 0.3, 0.2, 0.1]]], "key": "weights"},
  {"name": "a weight of 0", "base": "lesson", "changes": [[["practice", "weights", 2], 0]], "key": "weights"},
  {"name": "a weight of 1", "base": "lesson", "changes": [[["practice", "weights", 0], 1]], "key": "weights"},
  {"name": "a weight of 0.01, the least there can be", "base": "lesson", "changes": [[["practice", "weights", 2], 0.01]], "key": null},
  {"name": "a weight of 0.99, the most there can be", "base": "lesson", "changes": [[["practice", "weights", 0], 0.99]], "key": null},
  {"name": "a weight of 0.009", "base": "lesson", "changes": [[["practice", "weights", 2], 0.009]], "key": "weights"},
  {"name": "a weight of 0.991", "base": "lesson", "changes": [[["practice", "weights", 0], 0.991]], "key": "weights"},
  {"name": "a weight that is text", "base": "lesson", "changes": [[["practice", "weights", 1], "0.4"]], "key": "weights"},
  {"name": "weights that are a record", "base": "lesson", "changes": [[["practice", "weights"], {"keyword": 0.4, "vector": 0.4, "recent": 0.2}]], "key": "weights"},
  {"name": "a keyword order that the sum as shipped does not keep", "base": "lesson", "changes": [[["keyword", "c2"], 14.0]], "key": "order"},
  {"name": "a chunk of the vector list only above one of the keyword list, as shipped", "base": "lesson", "changes": [[["keyword", "c5"], 0.5]], "key": "order"},
  {"name": "three chunks in the keyword list, the fewest", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 12.5, "c3": 9.5}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4, "c4": 0.3, "c5": 0.2}]], "key": null},
  {"name": "two chunks in the keyword list", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 12.5}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4, "c4": 0.3, "c5": 0.2}]], "key": "order"},
  {"name": "no answer among the first three as shipped", "base": "lesson", "changes": [[["answers"], ["c6", "c7"]]], "key": "shipped"},
  {"name": "two answers among the first three as shipped", "base": "lesson", "changes": [[["answers"], ["c1", "c2"]]], "key": "shipped"},
  {"name": "the handbook with hr201 an answer too", "base": "handbook", "changes": [[["answers"], ["hr203", "hr205", "hr201"]]], "key": "shipped"},
  {"name": "the best with the rule is the best of the vector list", "base": "lesson", "changes": [[["vector", "c2"], 0.9]], "key": "best"},
  {"name": "the best with the rule low on the vector scale", "base": "lesson", "changes": [[["keyword", "c2"], 4.0], [["answers"], ["c1", "c6"]]], "key": "best"},
  {"name": "the best with the rule at 0.5 on the vector scale, the least there can be", "base": "lesson", "changes": [[["vector", "c2"], 0.615]], "key": null},
  {"name": "the best with the rule just under 0.5 on the vector scale", "base": "lesson", "changes": [[["vector", "c2"], 0.614]], "key": "best"},
  {"name": "the best with the rule at 0.5 on the keyword scale, the least there can be", "base": "lesson", "changes": [[["keyword", "c2"], 8.6]], "key": null},
  {"name": "the best with the rule just under 0.5 on the keyword scale", "base": "lesson", "changes": [[["keyword", "c2"], 8.59]], "key": "best"},
  {"name": "the best with the rule of the vector list only", "base": null, "input": {"question": "Where is the reset link?", "weight": 0.5, "top": 3, "answers": ["a1", "k1"], "keyword": {"k1": 9.0, "k2": 8.0, "k3": 7.0, "b1": 2.0, "b2": 1.0}, "vector": {"a1": 0.9, "v2": 0.6, "b1": 0.2, "b2": 0.1}, "practice": {"recent": {"a1": 0.5}, "weights": [0.4, 0.4, 0.2]}}, "key": "best"},
  {"name": "the best with the rule of the keyword list only", "base": null, "input": {"question": "Where is the reset link?", "weight": 0.5, "top": 3, "answers": ["v1", "k1"], "keyword": {"k1": 9.0, "k2": 8.0, "k3": 7.0, "b1": 2.0, "b2": 1.0}, "vector": {"v1": 0.9, "v2": 0.6, "b1": 0.2, "b2": 0.1}, "practice": {"recent": {"v1": 0.5}, "weights": [0.4, 0.4, 0.2]}}, "key": "best"},
  {"name": "one answer among the first three with the rule", "base": "lesson", "changes": [[["answers"], ["c2", "c7"]]], "key": "rule"},
  {"name": "the shop with r16 no answer", "base": "shop", "changes": [[["answers"], ["r11", "r17"]]], "key": "rule"},
  {"name": "the shop with r17 no answer", "base": "shop", "changes": [[["answers"], ["r11", "r16"]]], "key": null},
  {"name": "the handbook with hr207 an answer too, and its line as shipped of 139 characters", "base": "handbook", "changes": [[["answers"], ["hr203", "hr205", "hr207"]]], "key": "line"},
  {"name": "the handbook with hr207 an answer in place of hr205", "base": "handbook", "changes": [[["answers"], ["hr203", "hr207"]]], "key": "rule"},
  {"name": "a line as shipped of 133 characters, the longest there can be", "base": "shop", "changes": [[["keyword"], {"r11": 11.6, "r12": 10.9, "r13": 9.7, "r14": 5.3, "r15": 1.8}], [["vector"], {"r16abcd": 0.86, "r17": 0.79, "r11": 0.74, "r14": 0.34}], [["answers"], ["r11", "r16abcd", "r17"]], [["practice", "recent"], {"r17": 0.9, "r16abcd": 0.8, "r12": 0.2, "r11": 0.1}]], "key": null},
  {"name": "a line as shipped of 134 characters", "base": "shop", "changes": [[["keyword"], {"r11": 11.6, "r12": 10.9, "r13": 9.7, "r14": 5.3, "r15": 1.8}], [["vector"], {"r16abcd": 0.86, "r17a": 0.79, "r11": 0.74, "r14": 0.34}], [["answers"], ["r11", "r16abcd", "r17a"]], [["practice", "recent"], {"r17a": 0.9, "r16abcd": 0.8, "r12": 0.2, "r11": 0.1}]], "key": "line"},
  {"name": "five answers, four left out as shipped", "base": "lesson", "changes": [[["answers"], ["c2", "c6", "c7", "c5", "c4"]]], "key": "line"},
  {"name": "a practice line of 133 characters, the longest there can be", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2abcde": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}], [["vector"], {"c6": 0.83, "c2abcde": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2abcde", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2abcde": 0.1}], [["practice", "weights"], [0.30000000000000004, 0.7999999999999999, 0.30000000000000004]]], "key": null},
  {"name": "a practice line of 134 characters", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2abcde": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}], [["vector"], {"c6": 0.83, "c2abcde": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2abcde", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2abcde": 0.1}], [["practice", "weights"], [0.30000000000000004, 0.30000000000000004, 0.30000000000000004]]], "key": "line"},
  {"name": "no answers and a weight of 0.6, refused at the fields first", "base": "lesson", "changes": [[["answers"], "@gone@"], [["weight"], 0.6]], "key": "fields"},
  {"name": "an empty question and a top of 4, refused at the question first", "base": "lesson", "changes": [[["question"], ""], [["top"], 4]], "key": "question"},
  {"name": "a weight of 0.6 and a top of 4, refused at the weight first", "base": "lesson", "changes": [[["weight"], 0.6], [["top"], 4]], "key": "weight"},
  {"name": "a top of 4 and vector scores that are null, refused at the top first", "base": "lesson", "changes": [[["top"], 4], [["vector"], null]], "key": "top"},
  {"name": "keyword scores that are a list and a name of 8, refused at the lists first", "base": "lesson", "changes": [[["keyword"], [["c1", 14.2], ["c2", 11.8], ["c3", 9.5], ["c4", 7.1], ["c5", 3.0]]], [["vector", "vector07"], 0.5]], "key": "lists"},
  {"name": "a name of 8 and a keyword score of -1, refused at the names first", "base": "lesson", "changes": [[["vector", "vector07"], 0.5], [["keyword", "c5"], -1]], "key": "names"},
  {"name": "a keyword score of -1 and a similarity of 1, refused at the keyword scores first", "base": "lesson", "changes": [[["keyword", "c5"], -1], [["vector", "c6"], 1]], "key": "keyword"},
  {"name": "a similarity of 1 and an eighth chunk, refused at the similarities first", "base": "lesson", "changes": [[["vector", "c6"], 1], [["vector", "c8"], 0.5]], "key": "vector"},
  {"name": "an eighth chunk and a sum past the places, refused at the chunks first", "base": "lesson", "changes": [[["vector", "c8"], 0.5], [["keyword", "c1"], 20]], "key": "chunks"},
  {"name": "a sum past the places and two highest scores, refused at the sums first", "base": "lesson", "changes": [[["keyword", "c1"], 20], [["keyword", "c2"], 20]], "key": "sums"},
  {"name": "five chunks in both lists and two lowest similarities, refused at the chunks in both first", "base": "lesson", "changes": [[["vector", "c4"], 0.4], [["vector", "c5"], 0.45]], "key": "both"},
  {"name": "two highest similarities and one answer, refused at the ends first", "base": "lesson", "changes": [[["vector", "c2"], 0.83], [["answers"], ["c2"]]], "key": "ends"},
  {"name": "one answer and no weights, refused at the answers first", "base": "lesson", "changes": [[["answers"], ["c2"]], [["practice", "weights"], "@gone@"]], "key": "answers"},
  {"name": "no weights and an empty third list, refused at the practice first", "base": "lesson", "changes": [[["practice", "weights"], "@gone@"], [["practice", "recent"], {}]], "key": "practice"},
  {"name": "an empty third list and two weights, refused at the third list first", "base": "lesson", "changes": [[["practice", "recent"], {}], [["practice", "weights"], [0.5, 0.5]]], "key": "recent"},
  {"name": "two weights and a keyword order the sum does not keep, refused at the weights first", "base": "lesson", "changes": [[["practice", "weights"], [0.5, 0.5]], [["keyword", "c2"], 14.0]], "key": "weights"},
  {"name": "a keyword order the sum does not keep and no answer among its first three, refused at the order first", "base": "lesson", "changes": [[["keyword", "c2"], 14.0], [["answers"], ["c6", "c7"]]], "key": "order"},
  {"name": "no answer among the first three as shipped, and the best of the vector list best with the rule, refused at the first three as shipped first", "base": "lesson", "changes": [[["answers"], ["c6", "c7"]], [["vector", "c2"], 0.9]], "key": "shipped"},
  {"name": "the best of the vector list best with the rule, and one answer among its first three, refused at the best first", "base": "lesson", "changes": [[["vector", "c2"], 0.9], [["answers"], ["c2", "c7"]]], "key": "best"},
  {"name": "one answer among the first three with the rule and a long line, refused at the rule first", "base": "lesson", "changes": [[["answers"], ["c2", "c7", "c5", "c4"]]], "key": "rule"},
  {"name": "an empty question and a weight of 0.6, refused at the question first", "base": "lesson", "changes": [[["question"], ""], [["weight"], 0.6]], "key": "question"},
  {"name": "a sum past the places and one chunk in both lists, refused at the sums first", "base": "lesson", "changes": [[["keyword", "c1"], 20], [["vector", "c1"], "@gone@"], [["vector", "c2"], "@gone@"]], "key": "sums"},
  {"name": "keyword scores that are a list and vector scores that are null, refused at the keyword list first", "base": "lesson", "changes": [[["keyword"], [["c1", 14.2], ["c2", 11.8], ["c3", 9.5], ["c4", 7.1], ["c5", 3.0]]], [["vector"], null]], "key": "lists"},
  {"name": "two highest keyword scores and two highest similarities, refused at the ends of the keyword list first", "base": "lesson", "changes": [[["keyword", "c2"], 14.2], [["vector", "c2"], 0.83]], "key": "ends"},
  {"name": "a line as shipped and a practice line both too long, refused at the line as shipped first", "base": "shop", "changes": [[["keyword"], {"r11": 11.6, "r12": 10.9, "r13": 9.7, "r14": 5.3, "r15": 1.8}], [["vector"], {"r16abcd": 0.86, "r17a": 0.79, "r11": 0.74, "r14": 0.34}], [["answers"], ["r11", "r16abcd", "r17a"]], [["practice", "recent"], {"r17a": 0.9, "r16abcd": 0.8, "r12": 0.2, "r11": 0.1}], [["practice", "weights"], [0.30000000000000004, 0.30000000000000004, 0.30000000000000004]]], "key": "line"},
  {"name": "a chunk named valueOf with a keyword score of -1, refused at the names first", "base": "lesson", "changes": [[["keyword", "valueOf"], -1]], "key": "names"},
  {"name": "a similarity of 1.2", "base": "lesson", "changes": [[["vector", "c6"], 1.2]], "key": "vector"},
  {"name": "an input with a seed in place of its practice", "base": "lesson", "changes": [[["practice"], "@gone@"], [["seed"], 1]], "key": "fields"},
  {"name": "the handbook with a similarity of 0.95 for hr205, the widest sliver a chunk of both lists", "base": "handbook", "changes": [[["vector", "hr205"], 0.95]], "key": null},
  {"name": "the shop with its question in other words", "base": "shop", "changes": [[["question"], "Returning a present without a receipt"]], "key": null},
  {"name": "the shop with the weights of the lesson", "base": "shop", "changes": [[["practice", "weights"], [0.4, 0.4, 0.2]]], "key": null},
  {"name": "the handbook with the answers in the other order", "base": "handbook", "changes": [[["answers"], ["hr205", "hr203"]]], "key": null},
  {"name": "the handbook with hr206 in the vector list too", "base": "handbook", "changes": [[["vector", "hr206"], 0.5]], "key": "both"},
  {"name": "the handbook with its chunks renamed h1 to h7", "base": "handbook", "changes": [[["keyword"], {"h1": 14.8, "h2": 12.3, "h3": 9.6, "h4": 7.9, "h5": 6.2, "h6": 2.6}], [["vector"], {"h7": 0.93, "h3": 0.89, "h5": 0.86, "h1": 0.41, "h2": 0.37}], [["answers"], ["h3", "h5"]], [["practice", "recent"], {"h5": 1.0, "h4": 0.7, "h3": 0.2, "h1": 0.1}]], "key": null}
]""")


def input_of(case):
    """The input of an edge case: its base with its changes made, or its whole input."""
    if case["base"] is None:
        return copy.deepcopy(case["input"])
    lesson = json.loads((FIXTURES / "scores.json").read_text(encoding="utf-8"))
    shop, handbook = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    data = copy.deepcopy({"lesson": lesson, "shop": shop, "handbook": handbook}[case["base"]])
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
    def test_scores_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "scores.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"question": QUESTION, "weight": WEIGHT, "top": TOP, "answers": ANSWERS, "keyword": KEYWORD, "vector": VECTOR,
                                "practice": {"recent": practice_answer.RECENT, "weights": practice_answer.WEIGHTS}})
        self.assertEqual((list(data["keyword"]), list(data["vector"])), (list(KEYWORD), list(VECTOR)), "the lists keep the order in which the file has them")

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


PUBLISHED_CAPTIONS = [
    "7 chunks for one question. A keyword search scored 5 of them and a vector search 5: c1, c2 and c3 are in both lists.",
    "As shipped the two scores are added as they come, half and half. The keyword score runs up to 14.2, and the similarity stays under 1.",
    "So the sum is the keyword order, and its first 3 are c1, c2 and c3. Of the chunks that answer the question, c2 and c6, 1 is among them.",
    "With the rule each list is brought to the scale from 0 to 1 first: its lowest score becomes 0, and its highest 1.",
    "Then they are added with the same weight of 0.5. c2 is high in both lists, and c6 is the best of the vector list.",
    "Now the first 3 are c2, c1 and c6, and 2 of the 2 answering chunks are among them.",
    "As shipped the similarity can add 0.415 at most. On one scale each list can add 0.5.",
    "Practice variation: a third list, how lately a chunk was updated, and weights of 0.4, 0.4 and 0.2. The first 3 are then c2, c6 and c1.",
]

# The sweep of the count tests, the same in both suites: the seven chunks p1 to p7, each in the keyword list, the
# vector list or both, with the same scores; the lesson's shape (p1, p2 and p3 in both lists, p4 and p5 in the keyword
# list only, p6 and p7 in the vector list only) with every set of answering chunks, the names of two, seven or eight
# characters; and the same shape with every list of two or three weights from 0, 0.01, 0.35, 0.99, 1 and
# 0.30000000000000004, and every list of four from 0.01 and 0.35.
SWEEP_KEYWORD = [14.2, 11.8, 9.5, 7.1, 3.0, 5.3, 1.6]
SWEEP_VECTOR = [0.42, 0.79, 0.40, 0.31, 0.22, 0.83, 0.71]
SWEEP_SHAPE = [2, 2, 2, 0, 0, 1, 1]            # 0 the keyword list only, 1 the vector list only, 2 both
SWEEP_WEIGHTS = [0, 0.01, 0.35, 0.99, 1, 0.30000000000000004]


def sweep_search(shape, names, answers, weights):
    """A search of the sweep: the chunks of each list as its shape has them, with their scores of the sweep."""
    return {"question": "Which chunk answers the question?", "weight": 0.5, "top": 3, "answers": [names[place] for place in answers],
            "keyword": {name: SWEEP_KEYWORD[place] for place, name in enumerate(names) if shape[place] != 1},
            "vector": {name: SWEEP_VECTOR[place] for place, name in enumerate(names) if shape[place] != 0},
            "practice": {"recent": {names[5]: 0.9, names[6]: 0.6, names[3]: 0.5, names[1]: 0.1}, "weights": list(weights)}}


def sweep_searches():
    """Every search of the sweep, with its kind and what it is."""
    def named(size):
        return [f"p{place + 1}".ljust(size, "x") for place in range(7)]

    for code in range(3 ** 7):
        shape = [code // 3 ** place % 3 for place in range(7)]
        yield "shapes", f"the shape {''.join(map(str, shape))}", sweep_search(shape, named(2), [1, 5], [0.4, 0.4, 0.2])
    for size in (2, 7, 8):
        for mask in range(1, 2 ** 7):
            yield "answers", f"names of {size}, the answers {mask}", sweep_search(SWEEP_SHAPE, named(size), [place for place in range(7) if mask >> place & 1], [0.4, 0.4, 0.2])
    for weights in [*itertools.product(SWEEP_WEIGHTS, repeat=2), *itertools.product(SWEEP_WEIGHTS, repeat=3), *itertools.product([0.01, 0.35], repeat=4)]:
        yield "weights", f"the weights {' '.join(map(str, weights))}", sweep_search(SWEEP_SHAPE, named(2), [1, 5], weights)


def worked_out(data):
    """Everything the figure shows of a search, worked out another way, in exact fractions (lesson_support.py): the
    chunks by name, each with its two scores, its sum as shipped, its place on each scale and its sum with the rule;
    the orders of the keyword scores and of the sums each way; how many answering chunks are among the first three of
    each; and, of three weights, the practice's sums and their order."""
    keyword, vector, weight, top = data["keyword"], data["vector"], data["weight"], int(data["top"])
    recent, weights = data["practice"]["recent"], data["practice"]["weights"]
    shipped = sum_another_way([keyword, vector], [weight, 1 - weight], scale=False)
    rule = sum_another_way([keyword, vector], [weight, 1 - weight])
    on_scale = {"keyword": scaled_another_way(keyword), "vector": scaled_another_way(vector)}
    orders = {"keyword": order_of({name: exact(score) for name, score in keyword.items()}), "shipped": order_of(shipped), "rule": order_of(rule)}
    practice = sum_another_way([keyword, vector, recent], weights) if len(weights) == 3 else None
    return {
        "chunks": [{"name": name, "keyword": keyword.get(name), "vector": vector.get(name), "shipped": shipped[name],
                    "scaledKeyword": on_scale["keyword"].get(name), "scaledVector": on_scale["vector"].get(name), "rule": rule[name]} for name in sorted(shipped)],
        "keywordOrder": orders["keyword"], "shippedOrder": orders["shipped"], "ruleOrder": orders["rule"],
        "found": {way: sum(1 for name in data["answers"] if name in orders[way][:top]) for way in ("shipped", "rule")},
        "practice": None if practice is None else {"weights": weights, "order": order_of(practice), "scores": practice},
    }


def conditions(data, worked):
    """What must hold for the figure to draw a search, each with what depends on it, worked out another way: from what
    worked_out finds, and from the texts that gives, written from 28 px in characters of 6.3 px. Each is asked only
    once those before it hold."""
    chunks = worked["chunks"]
    names = [chunk["name"] for chunk in chunks]
    keyword, vector, answers, recent, weights = data["keyword"], data["vector"], data["answers"], data["practice"]["recent"], data["practice"]["weights"]
    both = [chunk["name"] for chunk in chunks if chunk["keyword"] is not None and chunk["vector"] is not None]

    def written_once(scores):
        written = [js_fixed(value, 2) for value in scores.values()]
        return written.count(js_fixed(max(scores.values()), 2)) == 1 and written.count(js_fixed(min(scores.values()), 2)) == 1

    def best():
        return next(chunk for chunk in chunks if chunk["name"] == worked["ruleOrder"][0])

    def vector_best():
        return [chunk["name"] for chunk in chunks if chunk["scaledVector"] == 1]

    def end(chunk):
        return 200 + 26 * chunk["shipped"] + 6 + Fraction(63, 10) * len(js_fixed(float(chunk["shipped"]), 3))

    return [
        ("a question", lambda: isinstance(data["question"], str) and data["question"] != ""),
        ("half and half, as the captions say", lambda: data["weight"] == 0.5),
        ("the first three, as the captions count them", lambda: data["top"] == 3),
        ("names of 1 to 7 letters and digits, which end clear of a score in their row, and none that every record answers to",
         lambda: all(re.fullmatch("[A-Za-z0-9]{1,7}", name) and name not in INHERITED for name in [*keyword, *vector])),
        ("keyword scores of 0 or more, drawn as bars", lambda: all(is_number(value) and value >= 0 for value in keyword.values())),
        ("similarities under 1 and written under 1.00, as the caption says", lambda: all(0 <= value < 1 and js_fixed(value, 2) != "1.00" for value in vector.values())),
        ("seven chunks, as the title counts them", lambda: len(chunks) == 7),
        ("each sum as shipped written within 448 px, clear of the places", lambda: all(end(chunk) <= 448 for chunk in chunks)),
        ("two to four chunks in both lists, as the caption says that they are in both, and their rings close before they fade", lambda: 2 <= len(both) <= 4),
        ("the ends of each list written once, as rings mark them", lambda: written_once(keyword) and written_once(vector)),
        ("two answering chunks or more, each once", lambda: len(answers) >= 2 and len(set(answers)) == len(answers) and set(answers) <= set(names)),
        ("a third list of the chunks, from 0 to 1", lambda: len(recent) >= 1 and set(recent) <= set(names) and all(0 <= value <= 1 for value in recent.values())),
        ("three weights from 0.01 to 0.99", lambda: len(weights) == 3 and all(0.01 <= one <= 0.99 for one in weights)),
        ("the sum as shipped is the keyword order, of three chunks or more", lambda: len(worked["keywordOrder"]) >= 3 and worked["shippedOrder"][:len(worked["keywordOrder"])] == worked["keywordOrder"]),
        ("as shipped 1 answering chunk is among the first three", lambda: worked["found"]["shipped"] == 1),
        ("the best with the rule is high in both lists, at a half of each scale or more, and is not the best of the vector list",
         lambda: best()["name"] in both and best()["scaledKeyword"] >= Fraction(1, 2) and best()["scaledVector"] >= Fraction(1, 2) and vector_best() != [best()["name"]]),
        ("with the rule 2 answering chunks or more are among the first three, in the plural", lambda: worked["found"]["rule"] >= 2),
        ("the two lines at the foot end within 872 px", lambda: max(len(shipped_line(worked["shippedOrder"], 3, answers, worked["found"]["shipped"])),
                                                                     len(practice_line(weights, 3, worked["practice"]["order"]))) <= 133),
    ]


def drawable(data):
    """Whether every condition holds of a search, asked in their order."""
    worked = worked_out(data)
    return all(holds() for _, holds in conditions(data, worked))


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further searches, and turns away any scores it could not draw truthfully.
    These pin both further searches to the lesson's functions, and the limits to their edges."""

    def trace_holds(self, trace, data, what):
        """The trace is what worked_out finds: the same chunks and scores, every sum and every place on a scale as near
        the exact fraction as a float can be, and the same orders and counts."""
        worked = worked_out(data)
        self.assertEqual([trace[key] for key in ("question", "weight", "top", "answers")], [data["question"], data["weight"], int(data["top"]), data["answers"]], what)
        fields = ("name", "keyword", "vector")
        self.assertEqual([[chunk[key] for key in fields] for chunk in trace["chunks"]], [[chunk[key] for key in fields] for chunk in worked["chunks"]], what)
        for got, want in zip(trace["chunks"], worked["chunks"]):
            for key in ("shipped", "scaledKeyword", "scaledVector", "rule"):
                self.assertEqual(got[key] is None, want[key] is None, f"{what}: {want['name']}, {key}")
                if want[key] is not None:
                    self.assertAlmostEqual(got[key], float(want[key]), places=12, msg=f"{what}: {want['name']}, {key}")
        self.assertEqual([trace[key] for key in ("keywordOrder", "shippedOrder", "ruleOrder", "found")], [worked[key] for key in ("keywordOrder", "shippedOrder", "ruleOrder", "found")], what)
        practice = worked["practice"]
        self.assertEqual([trace["practice"]["weights"], trace["practice"]["order"], list(trace["practice"]["scores"])], [practice["weights"], practice["order"], sorted(practice["scores"])], what)
        for name, value in practice["scores"].items():
            self.assertAlmostEqual(trace["practice"]["scores"][name], float(value), places=12, msg=f"{what}: the practice's sum of {name}")

    def claims_hold(self, data, trace, what):
        """What the captions say of a search, checked another way: the trace is what worked_out finds, and every
        condition holds of it: seven chunks, two to four of them in both lists; half and half; the similarities under
        1; the sum as shipped keeps the keyword order, with one answering chunk among its first three; the best with
        the rule is high in both lists and is not the best of the vector list, and two answering chunks or more are
        among the first three; and the lines at the foot end within 872 px."""
        self.trace_holds(trace, data, what)
        worked = worked_out(data)
        for claim, holds in conditions(data, worked):
            self.assertTrue(holds(), f"{what}: {claim}")

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further searches (alternate-inputs.json): a shop's help search for a
        gift returned without its receipt, where two of the three answering chunks, r16 and r17, are found by the
        vector search alone; then an HR handbook's search for the weeks of parental leave, where the word leave puts
        annual and sick leave first, four chunks are in both lists, and the best of the vector list, hr207, is no
        answer. Each trace (alternate-traces.json) is what the real functions give on the search's scores, and the
        captions say what was found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = own_search()
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own search is traced as before")
        for data, trace, what in zip([own, *inputs], [derive_trace(), *traces], ["the lesson", "the shop", "the handbook"]):
            self.assertEqual(list(data), FIELDS, what)
            self.assertEqual(limits_broken(data), [], what)
            self.claims_hold(data, trace, what)
            # The real functions, called as the lesson calls them: as shipped the weighted sum of the two lists as they
            # come, with the rule that of the two lists each on the scale from 0 to 1, and the practice fused_all of three.
            keyword, vector, weight, answers = data["keyword"], data["vector"], data["weight"], data["answers"]
            old, new = fused_shipped(keyword, vector, weight), fused(keyword, vector, weight)
            self.assertEqual((old, new), (weighted_sum(keyword, vector, weight), weighted_sum(scaled(keyword), scaled(vector), weight)), what)
            self.assertEqual([(chunk["shipped"], chunk["rule"]) for chunk in trace["chunks"]], [(old[chunk["name"]], new[chunk["name"]]) for chunk in trace["chunks"]], what)
            self.assertEqual((trace["shippedOrder"], trace["ruleOrder"], trace["found"]), (ranked(old), ranked(new), {"shipped": found(ranked(old)[:TOP], answers), "rule": found(ranked(new)[:TOP], answers)}), what)
            three = practice_answer.fused_all([keyword, vector, data["practice"]["recent"]], data["practice"]["weights"])
            self.assertEqual(trace["practice"]["order"], ranked(three), what)
            # The rule does not care how a list is scaled: every keyword score ten times, or the similarities in percent,
            # give the same order with the rule; as shipped the similarities in percent decide the first three instead.
            tenfold = {name: value * 10 for name, value in keyword.items()}
            percent = {name: value * 100 for name, value in vector.items()}
            self.assertEqual([ranked(fused(tenfold, vector, weight)), ranked(fused(keyword, percent, weight))], [trace["ruleOrder"]] * 2, what)
            self.assertNotEqual(ranked(fused_shipped(keyword, percent, weight))[:TOP], trace["shippedOrder"][:TOP], what)
        every = [derive_trace(), *traces]

        def both(trace):
            return " ".join(chunk["name"] for chunk in trace["chunks"] if chunk["keyword"] is not None and chunk["vector"] is not None)

        def vector_best(trace):
            return next(chunk["name"] for chunk in trace["chunks"] if chunk["scaledVector"] == 1)

        features = [(trace["question"], trace["chunks"][0]["name"], both(trace), " ".join(trace["answers"]), " ".join(trace["shippedOrder"][:3]),
                     " ".join(trace["ruleOrder"][:3]), " ".join(trace["practice"]["order"][:3]), vector_best(trace), max(chunk["keyword"] or 0 for chunk in trace["chunks"]),
                     " ".join(map(str, trace["practice"]["weights"]))) for trace in every]
        for one in range(3):
            for other in range(one + 1, 3):
                for which, value in enumerate(features[one]):
                    self.assertNotEqual(value, features[other][which], f"each further input is another search than the lesson's: {one}, {other}, {which}")
        self.assertEqual([(both(trace), " ".join(trace["shippedOrder"][:3]), trace["found"]["shipped"], " ".join(trace["ruleOrder"][:3]), trace["found"]["rule"],
                           vector_best(trace), " ".join(trace["practice"]["order"][:3])) for trace in every], [
            ("c1 c2 c3", "c1 c2 c3", 1, "c2 c1 c6", 2, "c6", "c2 c6 c1"),
            ("r11 r14", "r11 r12 r13", 1, "r11 r16 r12", 2, "r16", "r11 r16 r17"),
            ("hr201 hr202 hr203 hr205", "hr201 hr202 hr203", 1, "hr203 hr205 hr201", 2, "hr207", "hr205 hr203 hr207")])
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
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (184, 184))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 39)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS), "every limit refuses an input first")
        # Where the two languages part, the limits refuse the input in both, or both draw it alike. JSON's 3.0 is a float
        # in Python and the whole number 3 in JavaScript; True is the number 1 in Python and no number in JavaScript; a
        # whole number too large for a double is Infinity in JavaScript; a chunk named valueOf is found in every
        # JavaScript record, and one named valueof is not; minus zero is no less than 0 in either; and 3 and 3.0 are the
        # same score in both.
        by_name = {name: data for name, data, _ in cases}
        self.assertEqual((True == 1, 3.0 == 3, -0.0 >= 0), (True, True, True))
        for name, key in (("a top of 3.0", None), ("a top of true", "top"), ("a weight of true", "weight"), ("a keyword score too large for a double", "keyword"),
                          ("a keyword score of two to the 53 and one", "sums"), ("a chunk named valueOf, of the keyword list only", "names"),
                          ("a chunk named valueOf, of both lists", "names"), ("a chunk named valueof, in small letters", None), ("a chunk named __proto__", "names"),
                          ("a chunk named constructor", "names"), ("a question that is a lone surrogate", None), ("a keyword score of minus zero", "order"),
                          ("two lowest keyword scores, 3 and 3.0", "ends"), ("a similarity of the double before 1, written 1.00", "vector"),
                          ("a similarity of 0.995, written 0.99, the most there can be", None), ("chunks named 9 and 10", None)):
            self.assertEqual(limits_broken(by_name[name]), [key] if key else [], name)
        self.assertEqual(derive_trace(by_name["a top of 3.0"]), derive_trace(own_search()), "a top of 3.0 is the lesson's own search")
        # The rows stand 30 px apart from 96 px: for seven the divider grows down to 306 px, and for an eighth it would
        # reach the line as shipped at 336. A name of 7 characters written from 42 px ends at 86.1, clear of a score of
        # five characters right-aligned at 126, which starts at 94.5. The widest sum as shipped allowed ends at 448, 4 px
        # before the places as shipped at 452. A line at the foot of 133 characters written from 28 px ends at 865.9,
        # within 872, 28 px from the right edge, and one of 134 at 872.2. The fourth white ring closes 0.2 s after the
        # third, at 3.6 s, as the rings fade; a fifth would still be closing.
        em = 0.6 * 10.5

        def row_y(row):
            return 96 + 30 * row

        self.assertEqual((row_y(CHUNKS), row_y(CHUNKS + 1)), (306, 336))
        self.assertEqual([round(value, 6) for value in (42 + 7 * em, 126 - 5 * em, 28 + LONGEST_LINE * em, 28 + (LONGEST_LINE + 1) * em)], [86.1, 94.5, 865.9, 872.2])
        self.assertTrue(28 + LONGEST_LINE * em <= RIGHT < 28 + (LONGEST_LINE + 1) * em and RIGHT == 900 - 28)
        self.assertEqual((PLACES_CLEAR, RIGHT, CHUNKS, FEWEST_IN_BOTH, MOST_IN_BOTH, LONGEST_LINE, CHAR), (448, 872, 7, 2, 4, 133, 6.3))
        self.assertEqual([round(2.7 + place * 0.2 + 0.3, 6) for place in range(MOST_IN_BOTH + 1)], [3.0, 3.2, 3.4, 3.6, 3.8])
        lengths = [(len(shipped_line(trace["shippedOrder"], 3, trace["answers"], trace["found"]["shipped"])), len(practice_line(trace["practice"]["weights"], 3, trace["practice"]["order"])))
                   for trace in map(derive_trace, drawn.values())]
        self.assertEqual((max(shipped for shipped, _ in lengths), max(practice for _, practice in lengths)), (LONGEST_LINE, LONGEST_LINE), "the longest lines drawn at an edge")
        for name, data in drawn.items():
            with self.subTest(name):
                trace = derive_trace(data)
                self.claims_hold(data, trace, name)
                self.assertTrue(all(len(caption) / seconds <= 60 for _, seconds, caption in captions_of(trace)), name)

    def test_every_count_the_limits_allow_is_drawn_and_every_other_is_refused(self):
        """Every search of the seven chunks p1 to p7, each in the keyword list, the vector list or both, with the same
        scores; the lesson's shape with every set of answering chunks, the names of two, seven or eight characters; and
        the same shape with every list of two or three weights from 0, 0.01, 0.35, 0.99, 1 and 0.30000000000000004, and
        every list of four from 0.01 and 0.35: the limits draw exactly those every condition holds of, worked out here,
        323 shapes, 10 sets of answers and 64 lists of weights, and refuse every other. The
        captions of each are read at 60 characters a second at most. The node suite holds the model to the same counts."""
        allowed = {"shapes": 0, "answers": 0, "weights": 0}
        swept = {"shapes": 0, "answers": 0, "weights": 0}
        fastest = 0
        longest = {"shipped": 0, "practice": 0}
        for kind, what, data in sweep_searches():
            swept[kind] += 1
            allow = drawable(data)
            self.assertEqual(limits_broken(data) == [], allow, what)
            if allow:
                allowed[kind] += 1
                trace = derive_trace(data)
                self.claims_hold(data, trace, what)
                fastest = max([fastest] + [len(caption) / seconds for _, seconds, caption in captions_of(trace)])
                longest["shipped"] = max(longest["shipped"], len(shipped_line(trace["shippedOrder"], 3, trace["answers"], trace["found"]["shipped"])))
                longest["practice"] = max(longest["practice"], len(practice_line(trace["practice"]["weights"], 3, trace["practice"]["order"])))
        self.assertEqual(swept, {"shapes": 2187, "answers": 381, "weights": 268})
        self.assertEqual((allowed, longest), ({"shapes": 323, "answers": 10, "weights": 64}, {"shipped": 128, "practice": 129}),
                         "the counts allowed, and the longest lines at the foot in the sweep")
        self.assertLessEqual(fastest, 60)


def own_search():
    """The lesson's own search, as the fixture holds it."""
    return json.loads((FIXTURES / "scores.json").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
