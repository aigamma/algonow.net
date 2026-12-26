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


def side(ranking, judged):
    """One ranking of one query, as the animation needs it."""
    grades = [judged.get(page, 0) for page in ranking[:K]]
    return {"pages": ranking[:K], "grades": grades, "judged": [page in judged for page in ranking[:K]],
            "parts": [four(gain(grade) / math.log2(rank + 1)) for rank, grade in enumerate(grades, start=1)],
            "dcg": four(dcg(grades)), "ndcg": four(ndcg(ranking, judged, K)), "rr": four(reciprocal_rank(ranking, judged))}


def derive_trace():
    """Everything the animation needs, from the real functions: the discount
    of each rank, for every query the best possible grades with their sum
    and both rankings with their grades, the part each rank adds, the sum,
    the score, and the reciprocal rank, the four means, the pages nobody
    judged, and the practice answer. The animation's JavaScript port must
    reproduce this exactly."""
    queries = []
    for text, judged, old, new in QUERIES:
        ideal = sorted(judged.values(), reverse=True)[:K]
        queries.append({"text": text, "ideal": {"grades": ideal, "dcg": four(dcg(ideal))}, "old": side(old, judged), "new": side(new, judged)})
    judged_only = [practice_answer.ndcg_judged_only(new, judged, K) for _, judged, _, new in QUERIES]
    return {
        "k": K,
        "discounts": [four(1 / math.log2(rank + 1)) for rank in range(1, K + 1)],
        "queries": queries,
        "means": {"rrOld": four(mean([reciprocal_rank(old, judged) for _, judged, old, _ in QUERIES])), "rrNew": four(mean([reciprocal_rank(new, judged) for _, judged, _, new in QUERIES])),
                  "ndcgOld": four(mean([ndcg(old, judged, K) for _, judged, old, _ in QUERIES])), "ndcgNew": four(mean([ndcg(new, judged, K) for _, judged, _, new in QUERIES]))},
        "unjudged": {"old": sum(1 for _, judged, old, _ in QUERIES for page in old if page not in judged), "new": sum(1 for _, judged, _, new in QUERIES for page in new if page not in judged), "results": K * len(QUERIES)},
        "practice": {"scores": [four(score) for score in judged_only], "mean": four(mean(judged_only))},
    }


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


if __name__ == "__main__":
    unittest.main()
