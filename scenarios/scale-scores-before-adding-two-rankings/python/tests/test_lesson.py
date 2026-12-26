"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every scaled list and every
sum is compared with one worked out another way, in exact fractions
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, order_of, run_alone, run_source_alone, scaled_another_way, sum_another_way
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


def derive_trace():
    """Everything the animation shows, from the real functions: for every
    chunk its two scores, the sum as shipped, the two scaled scores, and the
    sum with the rule; the three orders; how many answering chunks each
    first three hold; and the practice variation."""
    old, new = fused_shipped(KEYWORD, VECTOR, WEIGHT), fused(KEYWORD, VECTOR, WEIGHT)
    keyword, vector = scaled(KEYWORD), scaled(VECTOR)
    three = practice_answer.fused_all([KEYWORD, VECTOR, practice_answer.RECENT], practice_answer.WEIGHTS)
    return {
        "question": QUESTION, "weight": WEIGHT, "top": TOP, "answers": ANSWERS,
        "chunks": [{"name": name, "keyword": KEYWORD.get(name), "vector": VECTOR.get(name), "shipped": old[name],
                    "scaledKeyword": keyword.get(name), "scaledVector": vector.get(name), "rule": new[name]} for name in sorted(old)],
        "keywordOrder": ranked(KEYWORD), "shippedOrder": ranked(old), "ruleOrder": ranked(new),
        "found": {"shipped": found(ranked(old)[:TOP], ANSWERS), "rule": found(ranked(new)[:TOP], ANSWERS)},
        "practice": {"weights": practice_answer.WEIGHTS, "order": ranked(three), "scores": {name: three[name] for name in sorted(three)}},
    }


class AnimationFixtures(unittest.TestCase):
    def test_scores_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "scores.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"question": QUESTION, "weight": WEIGHT, "top": TOP, "answers": ANSWERS, "keyword": KEYWORD, "vector": VECTOR,
                                "practice": {"recent": practice_answer.RECENT, "weights": practice_answer.WEIGHTS}})
        self.assertEqual((list(data["keyword"]), list(data["vector"])), (list(KEYWORD), list(VECTOR)), "the lists keep the order in which the file has them")

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
