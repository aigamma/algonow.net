"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every score is compared with
one whose best possible ranking was found by trying every order of the
judged pages (lesson_support.py). The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import json
import math
import re
import unittest

from lesson_support import FIXTURES, PACKAGE, best_by_trying, discounted, expected, run_alone, run_source_alone, score_by_trying
from graded_ranking import practice_answer
from graded_ranking.solution import K, QUERIES, dcg, gain, mean, ndcg, reciprocal_rank


def four(value):
    return f"{value:.4f}"


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_four_queries_with_grades_and_two_top_fives(self):
        self.assertEqual((len(QUERIES), K), (4, 5))
        for text, judged, old, new in QUERIES:
            self.assertTrue(set(judged.values()) <= {0, 1, 2} and 2 in judged.values(), text)
            self.assertEqual((len(old), len(new), len(set(old)), len(set(new))), (5, 5, 5, 5), "five different pages from each ranker")
            self.assertTrue(set(old) <= set(judged), "every page of the old ranker was judged")
        self.assertEqual(sum(1 for _, judged, _, new in QUERIES for page in new if page not in judged), 3, "three pages of the new ranker were not")

    def test_the_gain_and_the_discount(self):
        self.assertEqual([gain(grade) for grade in (0, 1, 2, 3)], [0, 1, 3, 7])
        self.assertEqual(dcg([]), 0.0)
        self.assertEqual(dcg([2]), 3.0, "the first rank is not discounted")
        self.assertEqual([four(dcg([0] * rank + [1])) for rank in range(5)], ["1.0000", "0.6309", "0.5000", "0.4307", "0.3869"])
        self.assertTrue(math.isclose(dcg([2, 1, 0, 0, 0]), 3 + 1 / math.log2(3)))
        for grades in ([2, 1, 0], [0, 0, 2, 1, 1], [1], [2, 2, 2, 2, 2, 2]):
            self.assertTrue(math.isclose(dcg(grades), discounted(grades), rel_tol=1e-12), grades)

    def test_the_scores_of_the_four_queries(self):
        old = [four(ndcg(ranking, judged, K)) for _, judged, ranking, _ in QUERIES]
        new = [four(ndcg(ranking, judged, K)) for _, judged, _, ranking in QUERIES]
        self.assertEqual((old, new), (["0.8790", "0.9639", "0.9871", "0.4382"], ["0.7076", "0.6885", "0.6788", "0.6313"]))
        for _, judged, first, second in QUERIES:
            for ranking in (first, second):
                self.assertTrue(math.isclose(ndcg(ranking, judged, K), score_by_trying(ranking, judged, K), rel_tol=1e-12))

    def test_the_best_possible_ranking_is_the_grades_sorted_and_scores_one(self):
        for _, judged, _, _ in QUERIES:
            ideal = sorted(judged, key=lambda page: -judged[page])
            self.assertEqual(ndcg(ideal, judged, K), 1.0)
            self.assertTrue(math.isclose(dcg(sorted(judged.values(), reverse=True)[:K]), best_by_trying(judged, K), rel_tol=1e-12), "no order of the judged pages does better than the sorted one")
            self.assertLess(ndcg(list(reversed(ideal)), judged, K), 1.0)

    def test_only_the_first_k_results_count(self):
        _, judged, old, _ = QUERIES[0]
        self.assertEqual(ndcg(old, judged, 1), 1.0, "the answer is first")
        self.assertEqual(ndcg(["d", "a", "b"], judged, 1), 0.0)
        self.assertEqual(ndcg(old + ["c"], judged, K), ndcg(old, judged, K), "a sixth result changes nothing at 5")
        self.assertTrue(math.isclose(ndcg(["a"], judged, K), 3 / dcg([2, 1, 1]), rel_tol=1e-12), "a short ranking is compared with the best five")

    def test_a_page_nobody_judged_counts_as_grade_zero(self):
        _, judged, _, new = QUERIES[2]
        self.assertNotIn("x1", judged)
        self.assertEqual(ndcg(new, judged, K), ndcg(["c", "e", "a", "d", "b"], judged, K), "the same as a judged page of grade 0 in its place")
        self.assertEqual(ndcg(["x", "y", "z"], judged, K), 0.0)

    def test_a_query_that_cannot_be_scored_is_refused(self):
        with self.assertRaises(ValueError) as caught:
            ndcg(["a", "b"], {"a": 0, "b": 0}, K)
        self.assertEqual(str(caught.exception), "no judged page is relevant, so there is no best ranking to compare with")
        with self.assertRaises(ValueError):
            ndcg(["a"], {}, K)
        for k in (0, -2):
            with self.assertRaises(ValueError) as caught:
                ndcg(["a"], {"a": 2}, k)
            self.assertEqual(str(caught.exception), "k must be at least 1")

    def test_what_shipped_looks_for_the_first_page_with_any_grade(self):
        rr_old = [reciprocal_rank(old, judged) for _, judged, old, _ in QUERIES]
        rr_new = [reciprocal_rank(new, judged) for _, judged, _, new in QUERIES]
        self.assertEqual((rr_old, rr_new), ([1.0, 1.0, 1.0, 0.25], [1.0, 1.0, 1.0, 1.0]))
        self.assertEqual(reciprocal_rank(["d", "e", "c"], QUERIES[0][1]), 1 / 3)
        self.assertEqual(reciprocal_rank(["d", "e", "x"], QUERIES[0][1]), 0.0)
        self.assertEqual(reciprocal_rank([], QUERIES[0][1]), 0.0)

    def test_the_means_of_the_lesson(self):
        self.assertEqual(mean([1, 2, 3, 6]), 3.0)
        rr = (mean([reciprocal_rank(old, judged) for _, judged, old, _ in QUERIES]), mean([reciprocal_rank(new, judged) for _, judged, _, new in QUERIES]))
        scores = (mean([ndcg(old, judged, K) for _, judged, old, _ in QUERIES]), mean([ndcg(new, judged, K) for _, judged, _, new in QUERIES]))
        self.assertEqual(rr, (0.8125, 1.0))
        self.assertEqual((four(scores[0]), four(scores[1])), ("0.8171", "0.6765"))

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(QUERIES)
        for _, judged, old, new in QUERIES:
            ndcg(old, judged, K)
            ndcg(new, judged, 3)
            reciprocal_rank(new, judged)
            practice_answer.ndcg_judged_only(new, judged, K)
        grades = [2, 0, 1]
        dcg(grades)
        self.assertEqual((QUERIES, grades), (before, [2, 0, 1]))


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its ndcg_judged_only replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def ndcg_judged_only(ranking, judged, k):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: without the page nobody judged, the new ranker scores 0.78 for the third query; got 0.68\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_cuts_the_ranking_before_it_takes_pages_out(self):
        early = '''def ndcg_judged_only(ranking, judged, k):
    known = []
    for page in ranking[:k]:
        if page in judged:
            known.append(page)
    return ndcg(known, judged, k)'''
        self.assertEqual(self.first_line_of(early), "NOT OK: when the two pages above it were never judged, a page of grade 2 is the first result that counts; got 0.00 at k = 1")

    def test_starter_check_catches_a_version_that_keeps_only_the_relevant_pages(self):
        relevant = '''def ndcg_judged_only(ranking, judged, k):
    known = []
    for page in ranking:
        if judged.get(page, 0) > 0:
            known.append(page)
    return ndcg(known, judged, k)'''
        self.assertEqual(self.first_line_of(relevant), "NOT OK: without the page nobody judged, the new ranker scores 0.78 for the third query; got 0.81")

    def test_a_version_that_builds_a_new_list_another_way_also_prints_the_expected_output(self):
        other = '''def ndcg_judged_only(ranking, judged, k):
    known = list(ranking)
    for page in ranking:
        if page not in judged:
            known.remove(page)
    return ndcg(known, judged, k)'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_scores_the_ranking_without_the_pages_nobody_judged(self):
        judged_only = practice_answer.ndcg_judged_only
        self.assertEqual([four(judged_only(new, judged, K)) for _, judged, _, new in QUERIES], ["0.7076", "0.6885", "0.7760", "0.7967"])
        for _, judged, old, new in QUERIES:
            self.assertEqual(judged_only(old, judged, K), ndcg(old, judged, K), "a ranking with no such page scores as before")
            self.assertEqual(judged_only(new, judged, K), ndcg([page for page in new if page in judged], judged, K))
            self.assertGreaterEqual(judged_only(new, judged, K), ndcg(new, judged, K) - 1e-12, "taking out a page of grade 0 never lowers the score")
        self.assertEqual(judged_only(["x", "y", "a"], {"a": 2, "b": 0}, 1), 1.0)
        self.assertEqual(judged_only(["x", "y"], {"a": 2}, K), 0.0, "a ranking of pages nobody judged scores 0")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import math"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def ndcg_judged_only"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "# Each query:", "def mean("), segment(text, "# Each query:", "def reciprocal_rank("), "the practice has the queries, gain, dcg, and ndcg of the worked example")
        self.assertEqual(segment(starter, "def mean(values):", "def ndcg_judged_only"), segment(text, "def mean(values):", 'if __name__ == "__main__":'))


def side(ranking, judged, k=K):
    """One ranking of one query, as the animation needs it."""
    grades = [judged.get(page, 0) for page in ranking[:k]]
    return {"pages": ranking[:k], "grades": grades, "judged": [page in judged for page in ranking[:k]],
            "parts": [four(gain(grade) / math.log2(rank + 1)) for rank, grade in enumerate(grades, start=1)],
            "dcg": four(dcg(grades)), "ndcg": four(ndcg(ranking, judged, k)), "rr": four(reciprocal_rank(ranking, judged))}


def derive_trace(data=None):
    """Everything the animation needs, from the real functions: the discount
    of each rank, for every query the best possible grades with their sum
    and both rankings with their grades, the part each rank adds, the sum,
    the score, and the reciprocal rank, the four means, the pages nobody
    judged, and the practice answer. The animation's JavaScript port must
    reproduce this exactly. For a further input, its queries as JavaScript
    reads them, where a whole number written 2.0 is the number 2."""
    if data is None:
        data = {"k": K, "queries": [{"text": text, "judged": judged, "old": old, "new": new} for text, judged, old, new in QUERIES]}
    data = normalized(data)
    k = data["k"]
    given = [(query["text"], query["judged"], query["old"], query["new"]) for query in data["queries"]]
    queries = []
    for text, judged, old, new in given:
        ideal = sorted(judged.values(), reverse=True)[:k]
        queries.append({"text": text, "ideal": {"grades": ideal, "dcg": four(dcg(ideal))}, "old": side(old, judged, k), "new": side(new, judged, k)})
    judged_only = [practice_answer.ndcg_judged_only(new, judged, k) for _, judged, _, new in given]
    return {
        "k": k,
        "discounts": [four(1 / math.log2(rank + 1)) for rank in range(1, k + 1)],
        "queries": queries,
        "means": {"rrOld": four(mean([reciprocal_rank(old, judged) for _, judged, old, _ in given])), "rrNew": four(mean([reciprocal_rank(new, judged) for _, judged, _, new in given])),
                  "ndcgOld": four(mean([ndcg(old, judged, k) for _, judged, old, _ in given])), "ndcgNew": four(mean([ndcg(new, judged, k) for _, judged, _, new in given]))},
        "unjudged": {"old": sum(1 for _, judged, old, _ in given for page in old if page not in judged), "new": sum(1 for _, judged, _, new in given for page in new if page not in judged), "results": k * len(given)},
        "practice": {"scores": [four(score) for score in judged_only], "mean": four(mean(judged_only))},
    }


# ---------------------------------------------------------- further inputs
#
# After each rest the figure replays two further inputs (alternate-inputs.json), traced by derive_trace above. The
# figure turns away an input it could not draw truthfully, with the reason: limits_broken() mirrors those limits in
# the model's order, and limit_cases() holds the inputs at their edges, which the node suite builds as well.

DURATIONS = {"intro": 4.0, "shipped": 4.4, "old": 4.6, "fresh": 4.4, "best": 4.4, "table": 4.6, "unjudged": 4.2, "practice": 4.0}
FIELDS = ["k", "queries"]
QUERY_FIELDS = ["text", "judged", "old", "new"]
RANKS, QUERY_COUNT, TEXT_MAX, TABLE_MAX, JUDGED_MIN, REACH, PACE = 5, 4, 26, 42, 5, 736, 60
CELL_X, SCALE = 232, 104                 # where the ranks begin, and the pixels of one unit of gain
TEXT = re.compile(r"[!-~]+(?: [!-~]+)*")
# The names JavaScript finds on every object, on Object.prototype: the figure would look a grade up there.
INHERITED = {"constructor", "__defineGetter__", "__defineSetter__", "hasOwnProperty", "__lookupGetter__", "__lookupSetter__",
             "isPrototypeOf", "propertyIsEnumerable", "toString", "valueOf", "__proto__", "toLocaleString"}
LIMITS = ["fields", "k", "queries", "texts", "text length", "distinct texts", "judged", "rankings", "inherited", "twice",
          "relevant", "judged pages", "answer", "old first", "new first", "answer kept", "old parts", "reach", "old judged",
          "unjudged", "halfway", "difference halfway", "mrr up", "ndcg down", "practice below", "captions pace"]
FURTHER_CAPTIONS = [
    [
        "One query, and the top 5 of two rankers. Judges graded every page: 2 if it answers the question, 1 if it relates to it, and 0 otherwise.",
        "What shipped looks for the first page with any grade. Both rankers have one at rank 1, so both get a reciprocal rank of 1.00. It does not see that one of them answers and the other only relates.",
        "nDCG gives every result a gain: 3 for a grade of 2, 1 for a grade of 1. Each gain is divided by a discount that grows with the rank. For the old ranker that is 3.00, 0.50, and 0.39, a sum of 3.89.",
        "The new ranker has the page that answers at rank 5, where its 3 points are divided by 2.58 and count 1.16. Its sum is 3.29.",
        "Divide by the best that any order of the judged pages could reach, 4.56. The old ranker scores 0.85, and the new one 0.72.",
        "Over the 4 queries, MRR goes from 0.75 up to 1.00, and nDCG at 5 goes from 0.80 down to 0.69. The two metrics point in opposite directions.",
        "A caution about the grades: 2 of the new ranker's 20 results were never judged, and count as grade 0 here. Every result of the old ranker was judged.",
        "Practice variation: leave the pages nobody judged out of the ranking. The new ranker then scores 0.71, still 0.09 below the old ranker.",
    ],
    [
        "One query, and the top 5 of two rankers. Judges graded every page: 2 if it answers the question, 1 if it relates to it, and 0 otherwise.",
        "What shipped looks for the first page with any grade. Both rankers have one at rank 1, so both get a reciprocal rank of 1.00. It does not see that one of them answers and the other only relates.",
        "nDCG gives every result a gain: 3 for a grade of 2, 1 for a grade of 1. Each gain is divided by a discount that grows with the rank. For the old ranker that is 3.00 and 0.43, a sum of 3.43.",
        "The new ranker has the page that answers at rank 3, where its 3 points are divided by 2.00 and count 1.50. Its sum is 2.50.",
        "Divide by the best that any order of the judged pages could reach, 3.63. The old ranker scores 0.94, and the new one 0.69.",
        "Over the 4 queries, MRR goes from 0.71 up to 1.00, and nDCG at 5 goes from 0.78 down to 0.65. The two metrics point in opposite directions.",
        "A caution about the grades: 4 of the new ranker's 20 results were never judged, and count as grade 0 here. Every result of the old ranker was judged.",
        "Practice variation: leave the pages nobody judged out of the ranking. The new ranker then scores 0.73, still 0.05 below the old ranker.",
    ],
]


def normalized(value):
    """An input as JavaScript reads it: a whole number written 2.0 is the number 2."""
    if isinstance(value, dict):
        return {key: normalized(inner) for key, inner in value.items()}
    if isinstance(value, list):
        return [normalized(inner) for inner in value]
    if isinstance(value, float) and value.is_integer():
        return int(value)
    return value


def is_int(value):
    """A whole number as JavaScript's Number.isInteger sees it: JSON's 2.0 is the number 2 there, and true is none."""
    return not isinstance(value, bool) and isinstance(value, (int, float)) and math.isfinite(value) and float(value).is_integer()


def keyed(value, keys):
    return isinstance(value, dict) and sorted(value) == sorted(keys)


def is_text(value):
    """Words of printable ASCII one space apart: every character as wide as the others."""
    return isinstance(value, str) and TEXT.fullmatch(value) is not None


def two(text):
    """A number the trace keeps to four places, drawn to two."""
    return f"{float(text):.2f}"


def units(text):
    """A number the trace keeps to four places, in ten-thousandths."""
    return round(float(text) * 10000)


def listed(parts):
    return f"{', '.join(parts[:-1])}, and {parts[-1]}" if len(parts) > 2 else " and ".join(parts)


def captions_of(trace):
    """The eight captions of a trace, each with its kind and its seconds, written from the trace alone."""
    first, means, unjudged, practice = trace["queries"][0], trace["means"], trace["unjudged"], trace["practice"]
    answer_at = first["new"]["grades"].index(2) + 1
    parts = [two(part) for part in first["old"]["parts"] if float(part) > 0]
    below = f"{abs(float(means['ndcgOld']) - float(practice['mean'])):.2f}"
    captions = [
        ("intro", f"One query, and the top {trace['k']} of two rankers. Judges graded every page: 2 if it answers the question, 1 if it relates to it, and 0 otherwise."),
        ("shipped", f"What shipped looks for the first page with any grade. Both rankers have one at rank 1, so both get a reciprocal rank of {two(first['old']['rr'])}. "
                    "It does not see that one of them answers and the other only relates."),
        ("old", "nDCG gives every result a gain: 3 for a grade of 2, 1 for a grade of 1. Each gain is divided by a discount that grows with the rank. "
                f"For the old ranker that is {listed(parts)}, a sum of {two(first['old']['dcg'])}."),
        ("fresh", f"The new ranker has the page that answers at rank {answer_at}, where its 3 points are divided by {math.log2(answer_at + 1):.2f} and count "
                  f"{two(first['new']['parts'][answer_at - 1])}. Its sum is {two(first['new']['dcg'])}."),
        ("best", f"Divide by the best that any order of the judged pages could reach, {two(first['ideal']['dcg'])}. The old ranker scores {two(first['old']['ndcg'])}, "
                 f"and the new one {two(first['new']['ndcg'])}."),
        ("table", f"Over the {len(trace['queries'])} queries, MRR goes from {two(means['rrOld'])} up to {two(means['rrNew'])}, and nDCG at {trace['k']} goes from "
                  f"{two(means['ndcgOld'])} down to {two(means['ndcgNew'])}. The two metrics point in opposite directions."),
        ("unjudged", f"A caution about the grades: {unjudged['new']} of the new ranker's {unjudged['results']} results were never judged, and count as grade 0 here. "
                     "Every result of the old ranker was judged."),
        ("practice", f"Practice variation: leave the pages nobody judged out of the ranking. The new ranker then scores {two(practice['mean'])}, still {below} below the old ranker."),
    ]
    return [(kind, DURATIONS[kind], caption) for kind, caption in captions]


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, FIELDS):
        return "fields"
    k, queries = data["k"], data["queries"]
    if not (is_int(k) and k == RANKS):
        return "k"
    if not (isinstance(queries, list) and len(queries) == QUERY_COUNT and all(keyed(query, QUERY_FIELDS) for query in queries)):
        return "queries"
    texts = [query["text"] for query in queries]
    if not all(is_text(text) for text in texts):
        return "texts"
    if any(len(text) > (TEXT_MAX if index == 0 else TABLE_MAX) for index, text in enumerate(texts)):
        return "text length"
    if len(set(texts)) != QUERY_COUNT:
        return "distinct texts"
    # The grades and the rankings.
    if not all(isinstance(query["judged"], dict) and all(is_int(grade) and grade in (0, 1, 2) for grade in query["judged"].values()) for query in queries):
        return "judged"
    rankings = [ranking for query in queries for ranking in (query["old"], query["new"])]
    if not all(isinstance(ranking, list) and len(ranking) == RANKS and all(isinstance(page, str) for page in ranking) for ranking in rankings):
        return "rankings"
    if any(name in INHERITED for query in queries for name in [*query["judged"], *query["old"], *query["new"]]):
        return "inherited"
    if any(len(set(ranking)) != RANKS for ranking in rankings):
        return "twice"
    if any(not any(grade >= 1 for grade in query["judged"].values()) for query in queries):
        return "relevant"
    # The first query, as the captions tell it.
    judged, old, new = queries[0]["judged"], queries[0]["old"], queries[0]["new"]
    if len(judged) < JUDGED_MIN:
        return "judged pages"
    answers = [page for page, grade in judged.items() if grade == 2]
    if len(answers) != 1:
        return "answer"
    if old[0] != answers[0]:
        return "old first"
    if judged.get(new[0], 0) != 1:
        return "new first"
    if answers[0] not in new:
        return "answer kept"
    if sum(1 for page in old if judged.get(page, 0) >= 1) < 2:
        return "old parts"
    if CELL_X + dcg(sorted(normalized(list(judged.values())), reverse=True)[:RANKS]) * SCALE > REACH:
        return "reach"
    # The pages nobody judged.
    if any(page not in query["judged"] for query in queries for page in query["old"]):
        return "old judged"
    if sum(1 for query in queries for page in query["new"] if page not in query["judged"]) < 2:
        return "unjudged"
    # The numbers drawn to two decimals: none halfway, and the directions the captions name.
    trace = derive_trace(data)
    first, means, practice = trace["queries"][0], trace["means"], trace["practice"]
    drawn = [*first["old"]["parts"], *first["new"]["parts"], first["ideal"]["dcg"], first["old"]["dcg"], first["new"]["dcg"], first["old"]["ndcg"],
             first["new"]["ndcg"], first["old"]["rr"], first["new"]["rr"],
             *[value for query in trace["queries"] for value in (query["old"]["rr"], query["new"]["rr"], query["old"]["ndcg"], query["new"]["ndcg"])],
             means["rrOld"], means["rrNew"], means["ndcgOld"], means["ndcgNew"], practice["mean"]]
    if any(units(value) % 100 == 50 for value in drawn):
        return "halfway"
    better = units(means["rrNew"]) - units(means["rrOld"])
    worse = units(means["ndcgOld"]) - units(means["ndcgNew"])
    below = units(means["ndcgOld"]) - units(practice["mean"])
    if any(abs(gap) % 100 == 50 for gap in (better, worse, below)):
        return "difference halfway"
    if not (float(two(means["rrNew"])) > float(two(means["rrOld"])) and better > 50):
        return "mrr up"
    if not (float(two(means["ndcgNew"])) < float(two(means["ndcgOld"])) and worse > 50):
        return "ndcg down"
    if not (float(two(practice["mean"])) < float(two(means["ndcgOld"])) and below > 50):
        return "practice below"
    if any(len(caption) / seconds > PACE for _, seconds, caption in captions_of(trace)):
        return "captions pace"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


GONE = object()


def lesson_input():
    return json.loads((FIXTURES / "queries.json").read_text(encoding="utf-8"))


def changed(data, changes):
    """The input with changes made: a change sets the value at a path of names and places, or with GONE takes the name away."""
    for path, value in changes:
        holder = data
        for part in path[:-1]:
            holder = holder[part]
        if value is GONE:
            del holder[path[-1]]
        else:
            holder[path[-1]] = value
    return data


def edited(*changes):
    return changed(lesson_input(), changes)


def renamed(data, place, names):
    """The input with pages of one query given other names, in its grades and in both its rankings."""
    query = data["queries"][place]
    query["judged"] = {names.get(page, page): grade for page, grade in query["judged"].items()}
    for side in ("old", "new"):
        query[side] = [names.get(page, page) for page in query[side]]
    return data


def ranked(*changes):
    """The lesson's input with rankings changed: each change is a query's place, a side, and the ranking."""
    return edited(*[(("queries", place, side), ranking) for place, side, ranking in changes])


def widest():
    """Every text at its longest, the first query's best sum at its reach, the old ranker with four parts, and ten
    pages nobody judged."""
    return {"k": 5, "queries": [
        {"text": "when will my refund arrive", "judged": {"a": 2, "b": 1, "c": 1, "d": 1, "e": 0, "f": 0},
         "old": ["a", "b", "c", "d", "e"], "new": ["b", "c", "x1", "x2", "a"]},
        {"text": "reset my password with the email I use now", "judged": {"a": 2, "b": 1, "c": 0, "d": 0, "e": 0},
         "old": ["c", "a", "b", "d", "e"], "new": ["b", "x3", "x4", "c", "x5"]},
        {"text": "export every order I made to a spreadsheet", "judged": {"a": 2, "b": 2, "c": 1, "d": 0, "e": 0, "f": 0},
         "old": ["a", "b", "d", "c", "e"], "new": ["c", "x6", "d", "x7", "e"]},
        {"text": "change the address on my next two invoices", "judged": {"a": 2, "b": 1, "c": 0, "d": 0, "e": 0},
         "old": ["c", "d", "e", "b", "a"], "new": ["b", "x8", "x9", "c", "x10"]},
    ]}


def limit_cases():
    """The inputs at the edges of the figure's limits, each with the keys of the limits it breaks: the first, or none.
    The node suite builds the same inputs and checks the model refuses each at the first key, with its reason."""
    q1_five = edited((("queries", 0, "judged", "f"), GONE), (("queries", 0, "old"), ["a", "b", "d", "c", "e"]))
    one_word = edited((("queries", 1, "text"), "password"))
    cases = [
        ("the lesson's queries", lesson_input(), []),
        ("the lesson's queries with k and every grade written with a decimal point", normalized_back(lesson_input()), []),
        # The input and its queries.
        ("an input without k", edited((("k",), GONE)), ["fields"]),
        ("an input with a further field", edited((("kind",), "help search")), ["fields"]),
        ("an input with a further field in place of k", edited((("k",), GONE), (("kind",), 5)), ["fields"]),
        ("the queries alone, without k", lesson_input()["queries"], ["fields"]),
        ("k of 4", edited((("k",), 4)), ["k"]),
        ("k of 6", edited((("k",), 6)), ["k"]),
        ("k written as text", edited((("k",), "5")), ["k"]),
        ("k of true", edited((("k",), True)), ["k"]),
        ("three queries", changed(lesson_input(), [(("queries",), lesson_input()["queries"][:3])]), ["queries"]),
        ("five queries", changed(lesson_input(), [(("queries",), lesson_input()["queries"] + [lesson_input()["queries"][0]])]), ["queries"]),
        ("a query without its new ranking", edited((("queries", 2, "new"), GONE)), ["queries"]),
        ("a query with a further field", edited((("queries", 1, "id"), 2)), ["queries"]),
        ("a query with a further field in place of its new ranking", edited((("queries", 2, "new"), GONE), (("queries", 2, "id"), 2)), ["queries"]),
        ("the queries as a record", edited((("queries",), {"first": lesson_input()["queries"][0]})), ["queries"]),
        # The texts.
        ("a query of one word", one_word, []),
        ("a query with punctuation", edited((("queries", 2, "text"), "export my data (csv)?")), []),
        ("a query with two spaces between words", edited((("queries", 1, "text"), "reset my  password")), ["texts"]),
        ("a query that ends in a space", edited((("queries", 1, "text"), "reset my password ")), ["texts"]),
        ("an empty query", edited((("queries", 3, "text"), "")), ["texts"]),
        ("a query with a tab", edited((("queries", 1, "text"), "reset my\tpassword")), ["texts"]),
        ("a query that is a number", edited((("queries", 2, "text"), 42)), ["texts"]),
        ("a query with an accented letter", edited((("queries", 2, "text"), "export my caf\u00e9 data")), ["texts"]),
        ("a query with a unit separator", edited((("queries", 1, "text"), "reset my\x1fpassword")), ["texts"]),
        ("a first query of 26 characters", edited((("queries", 0, "text"), "when will my refund arrive")), []),
        ("a first query of 27 characters", edited((("queries", 0, "text"), "when will my refunds arrive")), ["text length"]),
        ("a last query of 42 characters", edited((("queries", 3, "text"), "change the address on my next two invoices")), []),
        ("a last query of 43 characters", edited((("queries", 3, "text"), "change the address on the next two invoices")), ["text length"]),
        ("two queries with the same text", edited((("queries", 2, "text"), "reset my password")), ["distinct texts"]),
        ("two queries whose texts differ only in case", edited((("queries", 1, "text"), "Export my data")), []),
        # The grades and the rankings.
        ("a grade of 3", edited((("queries", 1, "judged", "a"), 3)), ["judged"]),
        ("a grade of -1", edited((("queries", 1, "judged", "c"), -1)), ["judged"]),
        ("a grade of 1.5", edited((("queries", 2, "judged", "c"), 1.5)), ["judged"]),
        ("a grade written as text", edited((("queries", 3, "judged", "b"), "1")), ["judged"]),
        ("a grade of true", edited((("queries", 1, "judged", "b"), True)), ["judged"]),
        ("judged pages as a list", edited((("queries", 2, "judged"), [2, 2, 1, 0, 0, 0])), ["judged"]),
        ("judged pages of null", edited((("queries", 3, "judged"), None)), ["judged"]),
        ("an old ranking of four pages", edited((("queries", 1, "old"), ["a", "c", "b", "d"])), ["rankings"]),
        ("a new ranking of six pages", edited((("queries", 2, "new"), ["c", "x1", "a", "d", "b", "e"])), ["rankings"]),
        ("a ranking that names a page by a number", edited((("queries", 3, "new", 1), 2)), ["rankings"]),
        ("a ranking that is text", edited((("queries", 1, "old"), "a c b d e")), ["rankings"]),
        ("a ranking written as one text of five letters", edited((("queries", 1, "old"), "acbde")), ["rankings"]),
        ("pages named prototype and hasownproperty", renamed(lesson_input(), 1, {"a": "prototype", "b": "hasownproperty"}), []),
        ("a page nobody judged, named constructor", edited((("queries", 1, "new", 4), "constructor")), ["inherited"]),
        ("a judged page named toString", renamed(lesson_input(), 2, {"f": "toString"}), ["inherited"]),
        ("a page named __proto__ in a ranking", edited((("queries", 3, "new", 1), "__proto__")), ["inherited"]),
        ("an old ranking that lists a page twice", edited((("queries", 1, "old", 4), "a")), ["twice"]),
        ("a new ranking that lists a page nobody judged twice", edited((("queries", 3, "new", 2), "x2")), ["twice"]),
        ("a later query whose judged pages all have grade 0", edited((("queries", 3, "judged", "a"), 0), (("queries", 3, "judged", "b"), 0)), ["relevant"]),
        ("a later query with no judged pages", edited((("queries", 2, "judged"), {})), ["relevant"]),
        ("a later query with one page of grade 1 and none of grade 2", edited((("queries", 3, "judged", "a"), 1), (("queries", 3, "judged", "b"), 0)), []),
        # The first query, as the captions tell it.
        ("a first query with exactly five judged pages", q1_five, []),
        ("a first query with four judged pages", edited((("queries", 0, "judged", "e"), GONE), (("queries", 0, "judged", "f"), GONE)), ["judged pages"]),
        ("a first query with two pages of grade 2", edited((("queries", 0, "judged", "b"), 2)), ["answer"]),
        ("a first query with no page of grade 2", edited((("queries", 0, "judged", "a"), 1)), ["answer"]),
        ("an old ranker that puts a page that only relates first", ranked((0, "old", ["b", "a", "d", "e", "f"])), ["old first"]),
        ("an old ranker that puts a page of grade 0 first", ranked((0, "old", ["d", "a", "b", "e", "f"])), ["old first"]),
        ("a new ranker that puts the page that answers first", ranked((0, "new", ["a", "c", "d", "b", "e"])), ["new first"]),
        ("a new ranker that puts a page of grade 0 first", ranked((0, "new", ["d", "b", "c", "a", "e"])), ["new first"]),
        ("a new ranker that puts a page nobody judged first", ranked((0, "new", ["x9", "c", "d", "a", "e"])), ["new first"]),
        ("a new ranker with the page that answers at rank 2", ranked((0, "new", ["b", "a", "d", "c", "e"])), []),
        ("a new ranker with the page that answers at rank 5", ranked((0, "new", ["b", "c", "d", "e", "a"])), []),
        ("a new ranker without the page that answers", ranked((0, "new", ["b", "c", "d", "e", "f"])), ["answer kept"]),
        ("an old ranker with its second page with a grade at rank 5", ranked((0, "old", ["a", "d", "e", "f", "b"])), []),
        ("an old ranker with no page with a grade but the one that answers",
         edited((("queries", 0, "judged", "g"), 0), (("queries", 0, "old"), ["a", "d", "e", "f", "g"])), ["old parts"]),
        ("a first query with three pages of grade 1, its best sum drawn to 706.4 px", edited((("queries", 0, "judged", "d"), 1)), []),
        ("a first query with four pages of grade 1, its best sum drawn to 746.6 px", edited((("queries", 0, "judged", "d"), 1), (("queries", 0, "judged", "e"), 1)), ["reach"]),
        # The pages nobody judged.
        ("an old ranker with a page nobody judged", edited((("queries", 2, "old", 4), "x9")), ["old judged"]),
        ("two pages nobody judged", ranked((3, "new", ["b", "x2", "d", "a", "c"])), []),
        ("one page nobody judged", ranked((2, "new", ["c", "e", "a", "d", "b"]), (3, "new", ["b", "d", "x3", "a", "c"])), ["unjudged"]),
        ("no page nobody judged", ranked((2, "new", ["c", "e", "a", "d", "b"]), (3, "new", ["b", "d", "e", "a", "c"])), ["unjudged"]),
        # The numbers drawn to two decimals.
        ("an nDCG of the new ranker of 0.7549, one below halfway", ranked((3, "new", ["a", "x2", "x3", "b", "c"])), []),
        ("a mean MRR of the old ranker of 0.6250, halfway, which JavaScript rounds up and Python down", ranked((2, "old", ["e", "f", "d", "c", "a"])), ["halfway"]),
        ("a mean MRR of the old ranker of 0.8750, halfway, which both round up", ranked((3, "old", ["c", "a", "e", "b", "d"])), ["halfway"]),
        ("a mean MRR of the new ranker of 0.8750, halfway", ranked((1, "new", ["c", "b", "a", "d", "e"])), ["halfway"]),
        ("an nDCG in the table of 0.5950, halfway", ranked((3, "new", ["b", "x2", "x3", "c", "a"])), ["halfway"]),
        ("a mean nDCG of the old ranker of 0.8150, halfway", ranked((2, "old", ["a", "b", "d", "e", "c"])), ["halfway"]),
        ("a mean nDCG of the practice of 0.7750, halfway", ranked((2, "new", ["b", "x1", "a", "d", "e"])), ["halfway"]),
        ("nDCG down by 0.1750, halfway", ranked((3, "new", ["d", "x2", "b", "a", "c"])), ["difference halfway"]),
        ("the practice below by 0.0450, halfway", ranked((2, "old", ["a", "e", "d", "b", "c"])), ["difference halfway"]),
        ("MRR up by 0.1250, halfway", ranked((2, "old", ["f", "c", "d", "b", "a"]), (3, "new", ["e", "d", "x4", "b", "x2"])), ["difference halfway"]),
        # The directions the captions name.
        ("MRR up from 0.80 to 0.81, by 0.0125", edited((("queries", 3, "judged", "f"), 0), (("queries", 3, "old"), ["c", "d", "e", "f", "a"]),
                                                       (("queries", 3, "new"), ["x2", "x3", "c", "a", "b"])), []),
        ("MRR the same for both rankers", ranked((3, "new", ["d", "x2", "x3", "a", "c"])), ["mrr up"]),
        ("MRR down", ranked((1, "new", ["x1", "c", "x2", "d", "e"])), ["mrr up"]),
        ("MRR up from 0.41 to 0.42 in two decimals, by only 0.0042",
         edited((("queries", 1, "old"), ["c", "d", "e", "a", "b"]), (("queries", 1, "new"), ["c", "x1", "b", "a", "d"]),
                (("queries", 2, "judged", "g"), 0), (("queries", 2, "old"), ["d", "e", "f", "g", "a"]), (("queries", 2, "new"), ["d", "x2", "c", "a", "b"]),
                (("queries", 3, "judged", "f"), 0), (("queries", 3, "old"), ["c", "d", "e", "f", "a"]), (("queries", 3, "new"), ["c", "d", "e", "x2", "x3"])), ["mrr up"]),
        ("nDCG down from 0.82 to 0.81, by 0.0095", ranked((2, "new", ["b", "f", "a", "d", "x4"]), (3, "new", ["a", "b", "x3", "x2", "x4"])), []),
        ("nDCG up", ranked((2, "old", ["d", "f", "a", "c", "e"])), ["ndcg down"]),
        ("nDCG down from 0.82 to 0.81 in two decimals, by only 0.0041", ranked((3, "new", ["a", "x2", "x4", "d", "b"]), (1, "new", ["a", "x1", "e", "d", "b"])), ["ndcg down"]),
        ("nDCG down by 0.0060 but 0.74 in two decimals both", ranked((2, "old", ["d", "b", "c", "a", "e"]), (2, "new", ["a", "c", "e", "b", "x4"])), ["ndcg down"]),
        ("the practice below the old ranker by 0.0060", ranked((1, "old", ["b", "c", "a", "d", "e"])), []),
        ("the practice above the old ranker", ranked((2, "old", ["a", "f", "d", "c", "e"])), ["practice below"]),
        ("the practice below in two decimals, by only 0.0039", ranked((2, "old", ["c", "d", "a", "b", "e"])), ["practice below"]),
        ("the practice below by 0.0064 but 0.76 in two decimals both", ranked((2, "old", ["b", "d", "e", "f", "a"]), (2, "new", ["x2", "x1", "a", "d", "b"])), ["practice below"]),
        # The widest: every text at its longest, and the captions at their fastest.
        ("every text at its longest", widest(), []),
    ]
    return cases


def normalized_back(data):
    """The input with k and every grade written as a number with a decimal point, as JSON can write them."""
    data["k"] = float(data["k"])
    for query in data["queries"]:
        query["judged"] = {page: float(grade) for page, grade in query["judged"].items()}
    return data


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on queries.json and replays
    expected-trace.json; both are pinned to the lesson files here, so the
    picture cannot drift."""

    def test_queries_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "queries.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"k": K, "queries": [{"text": text, "judged": judged, "old": old, "new": new} for text, judged, old, new in QUERIES]})

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual(trace["discounts"], ["1.0000", "0.6309", "0.5000", "0.4307", "0.3869"])
        first = trace["queries"][0]
        self.assertEqual((first["ideal"], first["old"]["grades"], first["new"]["grades"]), ({"grades": [2, 1, 1, 0, 0], "dcg": "4.1309"}, [2, 1, 0, 0, 0], [1, 1, 0, 2, 0]))
        self.assertEqual((first["new"]["parts"], first["new"]["dcg"], first["new"]["ndcg"], first["new"]["rr"]), (["1.0000", "0.6309", "0.0000", "1.2920", "0.0000"], "2.9230", "0.7076", "1.0000"))
        self.assertEqual(trace["means"], {"rrOld": "0.8125", "rrNew": "1.0000", "ndcgOld": "0.8171", "ndcgNew": "0.6765"})
        self.assertEqual(trace["unjudged"], {"old": 0, "new": 3, "results": 20})
        self.assertEqual(trace["practice"], {"scores": ["0.7076", "0.6885", "0.7760", "0.7967"], "mean": "0.7422"})


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further inputs, and turns away any input it could not draw truthfully.
    These pin both further inputs to the lesson's functions, and the limits to their edges."""

    def claims_hold(self, data, trace, what):
        """What the captions say of an input, checked against its queries apart from the trace: one page answers the
        first query, the old ranker puts it at rank 1 and the new ranker a page that only relates, with the page that
        answers further down; the old ranker's parts that are not zero, as drawn, add up to its sum as drawn; every
        score is the one found with the best order by trying every order; over the four queries the mean reciprocal
        rank goes up and the mean nDCG down, each by 0.01 or more, drawn and to four places; several pages of the new
        ranker were never judged and none of the old; the practice stays below the old ranker, by 0.01 or more; and no
        number drawn to two decimals, nor any difference drawn, is halfway at four places."""
        queries = normalized(data)["queries"]
        first = queries[0]
        judged = first["judged"]
        answers = [page for page, grade in judged.items() if grade == 2]
        self.assertEqual(answers, [first["old"][0]], f"{what}: one page answers the first query, and the old ranker puts it first")
        self.assertEqual(judged.get(first["new"][0], 0), 1, f"{what}: the new ranker puts a page that only relates first")
        self.assertIn(answers[0], first["new"][1:], f"{what}: and has the page that answers further down")
        parts = [discounted([0] * (rank - 1) + [judged.get(page, 0)]) for rank, page in enumerate(first["old"], start=1)]
        shown = [float(two(four(part))) for part in parts if part > 0]
        total = discounted([judged.get(page, 0) for page in first["old"]])
        self.assertTrue(len(shown) >= 2 and abs(math.fsum(shown) - float(two(four(total)))) < 0.005, f"{what}: the old ranker's parts, as drawn, add up to its sum, as drawn")

        def first_rank(ranking, grades):
            return next((1 / rank for rank, page in enumerate(ranking, start=1) if grades.get(page, 0) >= 1), 0.0)

        found = {"rrOld": [], "rrNew": [], "ndcgOld": [], "ndcgNew": [], "practice": []}
        for index, query in enumerate(queries):
            for side, key in (("old", "Old"), ("new", "New")):
                score = score_by_trying(query[side], query["judged"], 5)
                self.assertTrue(math.isclose(float(trace["queries"][index][side]["ndcg"]), score, abs_tol=5e-5), f"{what}: query {index + 1}, the {side} ranker")
                found["ndcg" + key].append(score)
                found["rr" + key].append(first_rank(query[side], query["judged"]))
            found["practice"].append(score_by_trying([page for page in query["new"] if page in query["judged"]], query["judged"], 5))
        means = {key: math.fsum(values) / len(values) for key, values in found.items()}

        def up(high, low):
            return float(two(four(high))) > float(two(four(low))) and units(four(high)) - units(four(low)) > 50

        self.assertTrue(up(means["rrNew"], means["rrOld"]), f"{what}: MRR goes up by 0.01 or more")
        self.assertTrue(up(means["ndcgOld"], means["ndcgNew"]), f"{what}: nDCG goes down by 0.01 or more")
        self.assertTrue(up(means["ndcgOld"], means["practice"]), f"{what}: the practice stays below the old ranker by 0.01 or more")
        self.assertEqual(sum(1 for query in queries for page in query["old"] if page not in query["judged"]), 0, f"{what}: every result of the old ranker was judged")
        self.assertGreaterEqual(sum(1 for query in queries for page in query["new"] if page not in query["judged"]), 2, f"{what}: several of the new were not")
        drawn = [*trace["queries"][0]["old"]["parts"], *trace["queries"][0]["new"]["parts"], trace["queries"][0]["ideal"]["dcg"],
                 *[trace["queries"][0][side][key] for side in ("old", "new") for key in ("dcg", "ndcg", "rr")],
                 *[query[side][key] for query in trace["queries"] for side in ("old", "new") for key in ("rr", "ndcg")], *trace["means"].values(), trace["practice"]["mean"]]
        self.assertTrue(all(units(value) % 100 != 50 for value in drawn), f"{what}: every number drawn rounds one way")
        gaps = [units(four(means["rrNew"])) - units(four(means["rrOld"])), units(four(means["ndcgOld"])) - units(four(means["ndcgNew"])),
                units(four(means["ndcgOld"])) - units(four(means["practice"]))]
        self.assertTrue(all(abs(gap) % 100 != 50 for gap in gaps), f"{what}: every difference drawn rounds one way")

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further inputs (alternate-inputs.json): the developer docs of an API,
        whose first query, about rotating a key, has three pages that relate beside the one that answers, and a travel
        help center, whose first query, about cancelling a booking, has one. Each trace (alternate-traces.json) is what
        the real functions give, every score is the one found with the best order by trying every order, and the
        captions say what was measured."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = json.loads((FIXTURES / "queries.json").read_text(encoding="utf-8"))
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own queries are traced as before")
        for data, trace in zip([own, *inputs], [derive_trace(), *traces]):
            self.assertEqual(limits_broken(data), [])
            self.claims_hold(data, trace, data["queries"][0]["text"])
        self.assertEqual([(trace["queries"][0]["ideal"], trace["queries"][0]["old"]["grades"], trace["queries"][0]["old"]["ndcg"],
                           trace["queries"][0]["new"]["grades"], trace["queries"][0]["new"]["ndcg"]) for trace in traces],
                         [({"grades": [2, 1, 1, 1, 0], "dcg": "4.5616"}, [2, 0, 1, 0, 1], "0.8521", [1, 1, 1, 0, 2], "0.7216"),
                          ({"grades": [2, 1, 0, 0, 0], "dcg": "3.6309"}, [2, 0, 0, 1, 0], "0.9448", [1, 0, 2, 0, 0], "0.6885")])
        self.assertEqual([(trace["means"], trace["unjudged"], trace["practice"]["mean"]) for trace in traces],
                         [({"rrOld": "0.7500", "rrNew": "1.0000", "ndcgOld": "0.8002", "ndcgNew": "0.6900"}, {"old": 0, "new": 2, "results": 20}, "0.7115"),
                          ({"rrOld": "0.7083", "rrNew": "1.0000", "ndcgOld": "0.7791", "ndcgNew": "0.6499"}, {"old": 0, "new": 4, "results": 20}, "0.7335")])
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        self.assertEqual(captions_of(derive_trace())[2][2], "nDCG gives every result a gain: 3 for a grade of 2, 1 for a grade of 1. Each gain is divided by a discount "
                                                            "that grows with the rank. For the old ranker that is 3.00 and 0.63, a sum of 3.63.", "the lesson's own caption is as before")
        for trace in traces:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. One limit stands behind the others and refuses
        nothing they let through, as the next test shows."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (95, 95))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 20)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS) - {"captions pace"}, "every limit but one refuses an input first")
        # k and grades written 5.0 and 2.0 are the lesson's, as JavaScript reads them.
        self.assertEqual(derive_trace(drawn["the lesson's queries with k and every grade written with a decimal point"]), derive_trace())
        # Where the two languages part, the limits refuse the input in both. Python rounds a number halfway at two
        # decimals to the even digit, where JavaScript rounds it up; JavaScript finds a page named constructor on every
        # object, where a dict holds only its own keys; and Python's True is the number 1.
        self.assertEqual((f"{0.125:.2f}", f"{0.625:.2f}", f"{0.375:.2f}"), ("0.12", "0.62", "0.38"))
        self.assertEqual(("constructor" in {"a": 2}, True == 1, isinstance(True, int)), (False, True, True))
        for name, data in drawn.items():
            with self.subTest(name):
                self.claims_hold(data, derive_trace(data), name)

    def test_the_limit_that_stands_behind_the_others_refuses_nothing_they_let_through(self):
        """The model checks that no caption is read faster than 60 characters a second, and that cannot refuse an
        input the other limits let through. The caption of what shipped is the fastest, read at 44.1 characters a
        second, and it says the same for every input. The caption of the old ranker is the next: it names at most four
        parts, as the first query has one page that answers and at most three that relate, so it holds at most 202
        characters, read at 43.9 a second. The others say numbers of a fixed width and a count of at most two digits:
        none is read at more than 36 characters a second."""
        cases = {name: data for name, data, _ in limit_cases()}
        widest = captions_of(derive_trace(cases["every text at its longest"]))
        paces = {kind: len(caption) / seconds for kind, seconds, caption in widest}
        self.assertEqual(max(paces, key=paces.get), "shipped")
        self.assertEqual((round(paces["shipped"], 2), round(paces["old"], 2)), (44.09, 43.91))
        self.assertLessEqual(max(pace for kind, pace in paces.items() if kind not in ("shipped", "old")), 36)
        self.assertEqual([len(query["text"]) for query in cases["every text at its longest"]["queries"]], [TEXT_MAX, TABLE_MAX, TABLE_MAX, TABLE_MAX])
        for data in cases.values():
            if not limits_broken(data):
                self.assertLessEqual(max(len(caption) / seconds for _, seconds, caption in captions_of(derive_trace(data))), 194 / 4.4 + 1e-9)


if __name__ == "__main__":
    unittest.main()
