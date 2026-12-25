"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every list of pairs is
compared with an independent builder that walks the unsorted passages with two
index loops and works in exact fractions (lesson_support.py). The seeded
property checks and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, exact_pairs, expected, run_alone, run_source_alone
from pair_mining import practice_answer
from pair_mining.solution import MIN_MARGIN, SCORES, WOBBLE, ranking_pairs

EVERY_PAIR = [
    ("q1", "p2", "p4", 0.02), ("q1", "p2", "p1", 0.37), ("q1", "p2", "p5", 0.4), ("q1", "p2", "p3", 0.82),
    ("q1", "p4", "p1", 0.35), ("q1", "p4", "p5", 0.38), ("q1", "p4", "p3", 0.8),
    ("q1", "p1", "p5", 0.03), ("q1", "p1", "p3", 0.45), ("q1", "p5", "p3", 0.42),
    ("q2", "p7", "p6", 0.4), ("q2", "p7", "p8", 0.42), ("q2", "p6", "p8", 0.02),
]
LEFT_OUT = [("q1", "p2", "p4", 0.02), ("q1", "p1", "p5", 0.03), ("q2", "p6", "p8", 0.02)]
PER_QUERY = 3


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_eight_scored_passages_of_two_queries(self):
        self.assertEqual({query: len(passages) for query, passages in SCORES.items()}, {"q1": 5, "q2": 3})
        names = [name for passages in SCORES.values() for name, _ in passages]
        self.assertEqual(sorted(names), ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8"])
        for passages in SCORES.values():
            self.assertEqual(len({score for _, score in passages}), len(passages), "no two passages of a query have the same score")
            self.assertNotEqual(passages, sorted(passages, key=lambda passage: -passage[1]), "the passages are not listed in order of score")
        self.assertEqual((WOBBLE, MIN_MARGIN), (0.03, 0.1))
        self.assertGreater(MIN_MARGIN, 2 * WOBBLE, "the margin is wider than two wobbles")

    def test_every_pair_is_built_once_with_the_better_passage_first(self):
        pairs = ranking_pairs(SCORES, 0.0)
        self.assertEqual(pairs, EVERY_PAIR)
        self.assertEqual(len(pairs), 5 * 4 // 2 + 3 * 2 // 2, "ten pairs of five passages and three pairs of three")
        score = {name: value for passages in SCORES.values() for name, value in passages}
        for query, better, worse, margin in pairs:
            self.assertGreater(score[better], score[worse])
            self.assertAlmostEqual(margin, score[better] - score[worse], places=9)
            self.assertIn(better, [name for name, _ in SCORES[query]])
            self.assertIn(worse, [name for name, _ in SCORES[query]], "a pair never crosses two queries")
        unordered = [frozenset((better, worse)) for _, better, worse, _ in pairs]
        self.assertEqual(len(set(unordered)), len(unordered), "no pair appears twice, in either order")
        self.assertEqual(set(pairs), exact_pairs(SCORES, 0.0))

    def test_the_margin_keeps_ten_pairs_and_leaves_out_three(self):
        kept = ranking_pairs(SCORES, MIN_MARGIN)
        self.assertEqual(kept, [pair for pair in EVERY_PAIR if pair not in LEFT_OUT])
        self.assertEqual(len(kept), 10)
        self.assertEqual(set(kept), exact_pairs(SCORES, MIN_MARGIN))
        self.assertEqual([pair for pair in EVERY_PAIR if pair[3] < 2 * WOBBLE], LEFT_OUT, "the three left out are the three inside two wobbles")
        self.assertEqual(ranking_pairs(SCORES, 0.5), [("q1", "p2", "p3", 0.82), ("q1", "p4", "p3", 0.8)])
        self.assertEqual(ranking_pairs(SCORES, 0.9), [])

    def test_a_difference_equal_to_the_margin_is_kept_despite_float_rounding(self):
        self.assertLess(0.5 - 0.4, 0.1, "in floats this difference is a hair under 0.1")
        for high, low in ((0.5, 0.4), (0.3, 0.2), (0.7, 0.6), (1.0, 0.9)):
            self.assertEqual(ranking_pairs({"q": [("a", high), ("b", low)]}, 0.1), [("q", "a", "b", 0.1)])
        self.assertEqual(ranking_pairs({"q": [("a", 0.5), ("b", 0.41)]}, 0.1), [], "0.09 is under the margin")

    def test_equal_scores_are_ordered_by_id_and_have_no_margin(self):
        tied = {"q": [("b", 0.5), ("a", 0.5), ("c", 0.9)]}
        self.assertEqual(ranking_pairs(tied, 0.0), [("q", "c", "a", 0.4), ("q", "c", "b", 0.4), ("q", "a", "b", 0.0)])
        self.assertEqual(ranking_pairs(tied, 0.01), [("q", "c", "a", 0.4), ("q", "c", "b", 0.4)])

    def test_small_inputs_give_no_pairs_and_are_not_errors(self):
        self.assertEqual(ranking_pairs({}, MIN_MARGIN), [])
        self.assertEqual(ranking_pairs({"q": []}, MIN_MARGIN), [])
        self.assertEqual(ranking_pairs({"q": [("a", 0.9)]}, MIN_MARGIN), [], "one passage makes no pair")
        self.assertEqual(ranking_pairs({"q": [("a", 0.50), ("b", 0.52), ("c", 0.55)]}, MIN_MARGIN), [], "a query whose passages all score alike gives nothing")

    def test_invalid_inputs_are_rejected(self):
        for margin in (-0.1, -1):
            with self.assertRaises(ValueError) as caught:
                ranking_pairs(SCORES, margin)
            self.assertEqual(str(caught.exception), "min_margin must not be negative")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(SCORES)
        ranking_pairs(SCORES, MIN_MARGIN)
        practice_answer.hardest_pairs(SCORES, MIN_MARGIN, PER_QUERY)
        self.assertEqual(SCORES, before, "sorted returns a new list, so the passages keep their order")
        self.assertEqual(list(SCORES["q1"][0]), ["p1", 0.55])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its hardest_pairs replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def hardest_pairs(scores, min_margin, per_query):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: expected 3 pairs for q1 with margins 0.35, 0.37, 0.38 and 2 for q2; got 10 pairs\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_keeps_the_largest_margins(self):
        easiest = '''def hardest_pairs(scores, min_margin, per_query):
    chosen = []
    for query, passages in scores.items():
        pairs = ranking_pairs({query: passages}, min_margin)
        pairs.sort(key=lambda pair: -pair[3])
        chosen += pairs[:per_query]
    return chosen'''
        result = run_source_alone(self.edited_starter(easiest))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: expected 3 pairs for q1 with margins 0.35, 0.37, 0.38 and 2 for q2; got 5 pairs")
        self.assertEqual(result.stderr, "")

    def test_starter_check_catches_a_version_that_limits_the_whole_list(self):
        overall = '''def hardest_pairs(scores, min_margin, per_query):
    pairs = ranking_pairs(scores, min_margin)
    pairs.sort(key=lambda pair: pair[3])
    return pairs[:per_query]'''
        result = run_source_alone(self.edited_starter(overall))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: expected 3 pairs for q1 with margins 0.35, 0.37, 0.38 and 2 for q2; got 3 pairs")

    def test_a_version_that_groups_the_pairs_first_also_prints_the_expected_output(self):
        grouped = '''def hardest_pairs(scores, min_margin, per_query):
    by_query = {}
    for pair in ranking_pairs(scores, min_margin):
        by_query.setdefault(pair[0], []).append(pair)
    chosen = []
    for query in scores:
        pairs = sorted(by_query.get(query, []), key=lambda pair: pair[3])
        chosen += pairs[:per_query]
    return chosen'''
        result = run_source_alone(self.edited_starter(grouped))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_keeps_the_smallest_margins_of_each_query(self):
        hardest = practice_answer.hardest_pairs
        self.assertEqual(hardest(SCORES, MIN_MARGIN, PER_QUERY),
                         [("q1", "p4", "p1", 0.35), ("q1", "p2", "p1", 0.37), ("q1", "p4", "p5", 0.38), ("q2", "p7", "p6", 0.4), ("q2", "p7", "p8", 0.42)])
        self.assertEqual(hardest(SCORES, MIN_MARGIN, 1), [("q1", "p4", "p1", 0.35), ("q2", "p7", "p6", 0.4)])
        self.assertEqual(sorted(hardest(SCORES, MIN_MARGIN, 99)), sorted(ranking_pairs(SCORES, MIN_MARGIN)), "a limit nothing reaches keeps every pair")
        self.assertEqual(hardest(SCORES, 0.0, 1), [("q1", "p2", "p4", 0.02), ("q2", "p6", "p8", 0.02)], "without a margin the hardest pair is the noisiest one")
        self.assertEqual(hardest({"q": [("b", 0.9), ("a", 0.9), ("c", 0.1)]}, 0.1, 1), [("q", "a", "c", 0.8)])
        self.assertEqual(hardest({"q": [("k", 0.3), ("a", 0.7), ("z", 0.9), ("m", 0.5)]}, 0.3, 1), [("q", "z", "m", 0.4)],
                         "the sort is stable: of two pairs 0.4 apart, the one with the better passage comes first")
        for per_query in (0, -2):
            with self.assertRaises(ValueError) as caught:
                hardest(SCORES, MIN_MARGIN, per_query)
            self.assertEqual(str(caught.exception), "per_query must be at least 1")
        with self.assertRaises(ValueError):
            hardest(SCORES, -0.1, PER_QUERY)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "from itertools import combinations"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def hardest_pairs"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, first, "def hardest_pairs"), segment(solution, first, 'if __name__ == "__main__":'),
                         "the practice runs on the same scores with the same ranking_pairs")


def derive_trace():
    """Everything the animation needs, from the real functions: each query's
    passages in order of score, every pair with its margin and whether the
    margin keeps it and whether it lies inside two wobbles, the counts for
    each query, and the practice answer's pairs. The animation's JavaScript
    port must reproduce this exactly."""
    every_pair = ranking_pairs(SCORES, 0.0)
    kept = ranking_pairs(SCORES, MIN_MARGIN)
    hardest = practice_answer.hardest_pairs(SCORES, MIN_MARGIN, PER_QUERY)
    queries = []
    for query, passages in SCORES.items():
        ranked = sorted(passages, key=lambda passage: (-passage[1], passage[0]))
        mine = [pair for pair in every_pair if pair[0] == query]
        queries.append({"query": query, "ranked": [list(passage) for passage in ranked], "pairs": len(mine),
                        "kept": len([pair for pair in mine if pair in kept]), "hardest": len([pair for pair in hardest if pair[0] == query])})
    return {
        "minMargin": MIN_MARGIN,
        "wobble": WOBBLE,
        "queries": queries,
        "pairs": [{"query": query, "better": better, "worse": worse, "margin": margin, "kept": (query, better, worse, margin) in kept,
                   "shaky": margin < 2 * WOBBLE, "hardest": (query, better, worse, margin) in hardest} for query, better, worse, margin in every_pair],
        "practice": {"perQuery": PER_QUERY, "pairs": [list(pair) for pair in hardest]},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on scores.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift."""

    def test_scores_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "scores.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"scores": {query: [list(passage) for passage in passages] for query, passages in SCORES.items()},
                                   "minMargin": MIN_MARGIN, "wobble": WOBBLE, "perQuery": PER_QUERY})
        self.assertIn("hardest_pairs(SCORES, MIN_MARGIN, 3)", (PACKAGE / "starter.py").read_text(encoding="utf-8"), "the limit is the one the practice file uses")

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual([(entry["query"], entry["pairs"], entry["kept"], entry["hardest"]) for entry in trace["queries"]], [("q1", 10, 8, 3), ("q2", 3, 2, 2)])
        self.assertEqual([name for name, _ in trace["queries"][0]["ranked"]], ["p2", "p4", "p1", "p5", "p3"])
        self.assertEqual([(pair["better"], pair["worse"]) for pair in trace["pairs"] if not pair["kept"]], [("p2", "p4"), ("p1", "p5"), ("p6", "p8")])
        self.assertEqual([pair["shaky"] for pair in trace["pairs"]], [not pair["kept"] for pair in trace["pairs"]], "here the pairs left out are exactly the shaky ones")
        self.assertEqual(len(trace["practice"]["pairs"]), 5)


if __name__ == "__main__":
    unittest.main()
