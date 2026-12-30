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
import re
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


def derive_trace(scores=SCORES, min_margin=MIN_MARGIN, wobble=WOBBLE, per_query=PER_QUERY):
    """Everything the animation needs, from the real functions: each query's
    passages in order of score, every pair with its margin and whether the
    margin keeps it and whether it lies inside two wobbles, the counts for
    each query, and the practice answer's pairs. The animation's JavaScript
    port must reproduce this exactly, for the lesson's scores and for each
    further set of scores the figure replays."""
    every_pair = ranking_pairs(scores, 0.0)
    kept = ranking_pairs(scores, min_margin)
    hardest = practice_answer.hardest_pairs(scores, min_margin, per_query)
    queries = []
    for query, passages in scores.items():
        ranked = sorted(passages, key=lambda passage: (-passage[1], passage[0]))
        mine = [pair for pair in every_pair if pair[0] == query]
        queries.append({"query": query, "ranked": [list(passage) for passage in ranked], "pairs": len(mine),
                        "kept": len([pair for pair in mine if pair in kept]), "hardest": len([pair for pair in hardest if pair[0] == query])})
    return {
        "minMargin": min_margin,
        "wobble": wobble,
        "queries": queries,
        "pairs": [{"query": query, "better": better, "worse": worse, "margin": margin, "kept": (query, better, worse, margin) in kept,
                   "shaky": margin < 2 * wobble, "hardest": (query, better, worse, margin) in hardest} for query, better, worse, margin in every_pair],
        "practice": {"perQuery": per_query, "pairs": [list(pair) for pair in hardest]},
    }


def f2(value):
    return f"{value:.2f}"


def listed(values):
    values = [str(value) for value in values]
    return values[0] if len(values) == 1 else ", ".join(values[:-1]) + " and " + values[-1]


def captions(trace):
    """The seven captions, written as the figure's model writes them."""
    queries, pairs = trace["queries"], trace["pairs"]
    first = queries[0]
    shaky = [pair for pair in pairs if pair["shaky"]]
    kept = [pair for pair in pairs if pair["kept"]]

    def each(key):
        return listed([f"{entry[key]} for {entry['query']}" for entry in queries])

    sizes = listed([f"{len(entry['ranked'])} for {entry['query']}" for entry in queries])
    best, score = first["ranked"][0]
    per = trace["practice"]["perQuery"]
    most = ("keep at most 1 pair for each query, the one with the smallest margin that passes" if per == 1
            else f"keep at most {per} pairs for each query, the ones with the smallest margins that pass")
    close = listed([f2(pair["margin"]) for pair in shaky])
    return [
        f"{len(queries)} queries. For each one the teacher scored some passages: {sizes}. Sorted by score, the best passage of {first['query']} is {best} with {f2(score)}.",
        f"Take every pair of passages of a query once, the better one first, and write down how far apart their scores are. That is {each('pairs')}.",
        f"What shipped trained the student on all {len(pairs)} pairs.",
        f"But the teacher's scores move by up to {f2(trace['wobble'])} between two runs. Two scores closer than {f2(2 * trace['wobble'])} can swap, and {len(shaky)} pairs are that close: {close} apart.",
        f"Keep a pair only when its scores differ by at least {f2(trace['minMargin'])}. {len(kept)} pairs are kept, and the {len(pairs) - len(kept)} that could swap are left out.",
        f"{first['query']} still supplies {first['kept']} of the {len(kept)} pairs, because it has more passages. The margin does not change that.",
        f"Practice variation: {most}. That leaves {each('hardest')}.",
    ]


def limits_broken(trace):
    """The limits refuse() in the figure's model enforces, by name and in its
    order. The model stops at the first; a further input must break none."""
    broken = []
    queries, pairs = trace["queries"], trace["pairs"]
    two = len(queries) == 2

    def hundredths(value):
        return abs(value * 100 - round(value * 100)) < 1e-9

    def cents(value):
        return round(value * 100)

    names = [entry["query"] for entry in queries] + [name for entry in queries for name, _ in entry["ranked"]]
    if any(not re.fullmatch(r"[A-Za-z][A-Za-z0-9]{0,5}", name) for name in names):
        broken.append("name")
    if not two:
        broken.append("queries")
    if any(not 2 <= len(entry["ranked"]) <= 5 for entry in queries):
        broken.append("passages")
    if two and len(queries[0]["ranked"]) <= len(queries[1]["ranked"]):
        broken.append("more passages")
    if len(pairs) > 14:
        broken.append("pairs")
    if any(len({name for name, _ in entry["ranked"]}) < len(entry["ranked"]) for entry in queries):
        broken.append("twice")
    if any(not (0 <= score <= 1 and hundredths(score)) for entry in queries for _, score in entry["ranked"]):
        broken.append("score")
    if any(pair["margin"] == 0 for pair in pairs):
        broken.append("tie")
    if not (trace["wobble"] > 0 and hundredths(trace["wobble"])):
        broken.append("wobble")
    if not hundredths(trace["minMargin"]):
        broken.append("margin")
    if cents(trace["minMargin"]) <= 2 * cents(trace["wobble"]):
        broken.append("above two wobbles")
    if any(pair["kept"] == pair["shaky"] for pair in pairs):
        broken.append("astray")
    if len([pair for pair in pairs if pair["shaky"]]) < 2:
        broken.append("shaky")
    if two:
        first, second = queries
        if second["kept"] < 1:
            broken.append("second keeps none")
        if first["kept"] <= second["kept"]:
            broken.append("first keeps more")
        per = trace["practice"]["perQuery"]
        if not isinstance(per, int) or per >= first["kept"]:
            broken.append("per query")
        for entry in queries:
            margins = sorted(pair["margin"] for pair in pairs if pair["query"] == entry["query"] and pair["kept"])
            if len(margins) > per and margins[per] == margins[per - 1]:
                broken.append("cut")
                break
    return broken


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

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further sets of scores; their
        traces are the real functions' and every pair, kept pair and practice
        pick is confirmed again in exact hundredths, each caption is written
        out, and every limit of the figure's model is held at its edge."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        stored = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))

        def trace_of(data):
            return derive_trace(data["scores"], data["minMargin"], data["wobble"], data["perQuery"])

        traces = [trace_of(data) for data in inputs]
        self.assertEqual(stored, traces)
        for data, trace in zip(inputs, traces):
            scores = data["scores"]
            pairs = [(pair["query"], pair["better"], pair["worse"], pair["margin"]) for pair in trace["pairs"]]
            self.assertEqual(set(pairs), exact_pairs(scores, 0.0), "every pair once, against the independent builder")
            self.assertEqual(len(pairs), len(set(pairs)))
            self.assertEqual({pair for pair, entry in zip(pairs, trace["pairs"]) if entry["kept"]}, exact_pairs(scores, data["minMargin"]))
            wobble = round(data["wobble"] * 100)
            for entry in trace["pairs"]:
                self.assertEqual(entry["shaky"], round(entry["margin"] * 100) < 2 * wobble)
                self.assertEqual(entry["kept"], not entry["shaky"], "the pairs left out are exactly the ones that could swap")
            for entry in trace["queries"]:
                kept = [pair for pair in trace["pairs"] if pair["query"] == entry["query"] and pair["kept"]]
                chosen = [pair for pair in trace["practice"]["pairs"] if pair[0] == entry["query"]]
                self.assertEqual(len(chosen), min(data["perQuery"], len(kept)))
                margins = [pair[3] for pair in chosen]
                self.assertEqual(margins, sorted(margins), "the smallest margins first")
                passed_over = [pair["margin"] for pair in kept if [pair["query"], pair["better"], pair["worse"], pair["margin"]] not in chosen]
                self.assertTrue(all(margin > max(margins) for margin in passed_over), "every kept pair passed over is further apart")
                self.assertEqual((entry["pairs"], entry["kept"], entry["hardest"]),
                                 (len(entry["ranked"]) * (len(entry["ranked"]) - 1) // 2, len(kept), len(chosen)))
            self.assertEqual(limits_broken(trace), [])
        self.assertEqual([([len(entry["ranked"]) for entry in trace["queries"]], [entry["kept"] for entry in trace["queries"]],
                           [pair["margin"] for pair in trace["pairs"] if pair["shaky"]], trace["minMargin"], trace["wobble"], trace["practice"]["perQuery"],
                           [pair[1] + ">" + pair[2] for pair in trace["practice"]["pairs"]]) for trace in traces],
                         [([4, 3], [5, 2], [0.03, 0.02], 0.05, 0.02, 1, ["p10>p11", "p13>p14"]),
                          ([5, 2], [6, 1], [0.04, 0.08, 0.04, 0.06], 0.15, 0.05, 2, ["p16>p17", "p20>p17", "p22>p21"])])
        self.assertEqual([captions(trace) for trace in traces], [[
            "2 queries. For each one the teacher scored some passages: 4 for q3 and 3 for q4. Sorted by score, the best passage of q3 is p12 with 0.71.",
            "Take every pair of passages of a query once, the better one first, and write down how far apart their scores are. That is 6 for q3 and 3 for q4.",
            "What shipped trained the student on all 9 pairs.",
            "But the teacher's scores move by up to 0.02 between two runs. Two scores closer than 0.04 can swap, and 2 pairs are that close: 0.03 and 0.02 apart.",
            "Keep a pair only when its scores differ by at least 0.05. 7 pairs are kept, and the 2 that could swap are left out.",
            "q3 still supplies 5 of the 7 pairs, because it has more passages. The margin does not change that.",
            "Practice variation: keep at most 1 pair for each query, the one with the smallest margin that passes. That leaves 1 for q3 and 1 for q4.",
        ], [
            "2 queries. For each one the teacher scored some passages: 5 for q7 and 2 for q8. Sorted by score, the best passage of q7 is p19 with 0.66.",
            "Take every pair of passages of a query once, the better one first, and write down how far apart their scores are. That is 10 for q7 and 1 for q8.",
            "What shipped trained the student on all 11 pairs.",
            "But the teacher's scores move by up to 0.05 between two runs. Two scores closer than 0.10 can swap, and 4 pairs are that close: 0.04, 0.08, 0.04 and 0.06 apart.",
            "Keep a pair only when its scores differ by at least 0.15. 7 pairs are kept, and the 4 that could swap are left out.",
            "q7 still supplies 6 of the 7 pairs, because it has more passages. The margin does not change that.",
            "Practice variation: keep at most 2 pairs for each query, the ones with the smallest margins that pass. That leaves 2 for q7 and 1 for q8.",
        ]])
        self.assertEqual(captions(derive_trace())[3], "But the teacher's scores move by up to 0.03 between two runs. Two scores closer than 0.06 can swap, and 3 pairs are that close: 0.02, 0.03 and 0.02 apart.")
        self.assertEqual(limits_broken(derive_trace()), [], "the lesson's own scores fit as well")

        def broken_after(which, *changes):
            data = copy.deepcopy(inputs[which])
            for change in changes:
                change(data)
            return limits_broken(trace_of(data))

        def scored(query, name, value):
            def change(data):
                data["scores"][query] = [[passage, value if passage == name else score] for passage, score in data["scores"][query]]
            return change

        def renamed(query, old, new):
            def change(data):
                data["scores"][query] = [[new if passage == old else passage, score] for passage, score in data["scores"][query]]
            return change

        def requeried(old, new):
            def change(data):
                data["scores"] = {(new if query == old else query): passages for query, passages in data["scores"].items()}
            return change

        def setting(key, value):
            def change(data):
                data[key] = value
            return change

        def adding(query, *passages):
            def change(data):
                data["scores"].setdefault(query, []).extend([list(passage) for passage in passages])
            return change

        def dropping(query):
            def change(data):
                del data["scores"][query]
            return change

        def popping(query):
            def change(data):
                data["scores"][query].pop()
            return change

        close = setting("scores", {"q3": [["p9", 0.69], ["p10", 0.68], ["p11", 0.12], ["p12", 0.71]], "q4": inputs[0]["scores"]["q4"]})
        second, third = 0, 1
        for changes, which, broken in [
            ((renamed("q3", "p9", "p12345"),), second, []),
            ((renamed("q3", "p9", "p123456"),), second, ["name"]),
            ((requeried("q3", "query3"),), second, []),
            ((requeried("q3", "query33"),), second, ["name"]),
            ((requeried("q4", "12"),), second, ["name"]),
            ((adding("q5", ("p30", 0.9), ("p31", 0.2)),), second, ["queries"]),
            ((dropping("q4"),), second, ["queries", "shaky"]),
            ((adding("q7", ("p23", 0.95)),), third, ["passages", "pairs"]),
            ((popping("q8"),), third, ["passages", "second keeps none"]),
            ((adding("q4", ("p16", 0.9)),), second, ["more passages", "first keeps more"]),
            ((adding("q8", ("p23", 0.37)),), third, []),
            ((adding("q8", ("p23", 0.37), ("p24", 0.85)),), third, ["pairs"]),
            ((renamed("q3", "p9", "p10"),), second, ["twice"]),
            ((scored("q8", "p22", 1),), third, []),
            ((scored("q8", "p22", 1.01),), third, ["score"]),
            ((scored("q4", "p14", 0),), second, []),
            ((scored("q4", "p14", -0.01),), second, ["score"]),
            ((scored("q3", "p10", 0.345),), second, ["score"]),
            ((scored("q7", "p16", 0.61),), third, []),
            ((scored("q7", "p16", 0.62),), third, ["tie"]),
            ((setting("wobble", 0),), second, ["wobble", "astray", "shaky"]),
            ((setting("wobble", 0.021),), second, ["wobble"]),
            ((setting("wobble", 0.01), scored("q3", "p12", 0.69), scored("q4", "p15", 0.46)), second, []),
            ((setting("minMargin", 0.051),), second, ["margin"]),
            ((setting("minMargin", 0.04),), second, ["above two wobbles"]),
            ((setting("minMargin", 0.22),), second, []),
            ((setting("minMargin", 0.23),), second, ["astray"]),
            ((scored("q3", "p12", 0.73),), second, ["shaky"]),
            ((scored("q8", "p22", 0.55),), third, []),
            ((scored("q8", "p22", 0.45),), third, ["second keeps none"]),
            ((close,), second, []),
            ((close, scored("q4", "p15", 0.71)), second, ["first keeps more"]),
            ((setting("perQuery", 5),), third, []),
            ((setting("perQuery", 6),), third, ["per query"]),
            ((scored("q7", "p18", 0.25),), third, []),
            ((scored("q7", "p18", 0.26),), third, ["cut"]),
        ]:
            self.assertEqual(broken_after(which, *changes), broken, (which, broken))
        with self.assertRaises(ValueError):
            broken_after(third, setting("perQuery", 0))


if __name__ == "__main__":
    unittest.main()
