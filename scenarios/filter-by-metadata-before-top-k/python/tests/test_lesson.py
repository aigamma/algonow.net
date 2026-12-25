"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every ranking is compared with
an independent one that selects the best remaining chunk k times
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, WORKSPACES, expected, id_list, run_alone, run_source_alone, select_best
from filtered_search import practice_answer
from filtered_search.solution import CHUNKS, K, filter_then_rank, ids, in_workspace, rank_then_filter, top_k


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_ten_chunks_in_three_workspaces(self):
        self.assertEqual((len(CHUNKS), K), (10, 3))
        self.assertEqual(len(set(id_list(CHUNKS))), 10, "every id is different")
        self.assertEqual(len({chunk["score"] for chunk in CHUNKS}), 10, "no two scores are equal")
        self.assertEqual([len(in_workspace(CHUNKS, name)) for name in WORKSPACES], [4, 4, 2])
        for chunk in CHUNKS:
            self.assertEqual(chunk["id"][0], chunk["workspace"][0], "an id starts with the first letter of its workspace")

    def test_top_k_ranks_by_score_and_breaks_ties_by_id(self):
        self.assertEqual(id_list(top_k(CHUNKS, 10)), ["g3", "g1", "a2", "i2", "a4", "g4", "a1", "i1", "a3", "g2"])
        self.assertEqual(id_list(top_k(CHUNKS, 3)), ["g3", "g1", "a2"])
        self.assertEqual(id_list(top_k(CHUNKS, 99)), id_list(top_k(CHUNKS, 10)), "asking for more than there is returns everything")
        tied = [{"id": "b", "workspace": "w", "score": 0.5}, {"id": "a", "workspace": "w", "score": 0.5}, {"id": "c", "workspace": "w", "score": 0.9}]
        self.assertEqual(id_list(top_k(tied, 3)), ["c", "a", "b"], "equal scores go by id, whatever the order of the index")
        self.assertEqual(id_list(top_k(tied[::-1], 2)), ["c", "a"])
        self.assertEqual(top_k([], 3), [])
        self.assertEqual(top_k(CHUNKS, 10), select_best(CHUNKS, 10))

    def test_in_workspace_keeps_the_original_order(self):
        self.assertEqual(id_list(in_workspace(CHUNKS, "acme")), ["a1", "a2", "a3", "a4"])
        self.assertEqual(id_list(in_workspace(CHUNKS, "initech")), ["i1", "i2"])
        self.assertEqual(in_workspace(CHUNKS, "nobody"), [])
        self.assertEqual(in_workspace(CHUNKS, "Acme"), [], "the comparison is exact")
        twins = [{"id": "x1", "workspace": "acme", "score": 0.5}, {"id": "x2", "workspace": "acme-eu", "score": 0.9}]
        self.assertEqual(id_list(in_workspace(twins, "acme")), ["x1"], "a longer name that starts the same way is another workspace")
        self.assertEqual(ids(filter_then_rank(twins, "acme", 3)), "x1")
        self.assertEqual(ids(rank_then_filter(twins, "acme-eu", 3)), "x2")

    def test_filtering_first_returns_the_best_of_the_workspace(self):
        self.assertEqual(ids(filter_then_rank(CHUNKS, "acme", K)), "a2 a4 a1")
        self.assertEqual(ids(filter_then_rank(CHUNKS, "globex", K)), "g3 g1 g4")
        self.assertEqual(ids(filter_then_rank(CHUNKS, "initech", K)), "i2 i1")
        self.assertEqual(ids(filter_then_rank(CHUNKS, "nobody", K)), "(none)")
        for name in WORKSPACES:
            for k in range(1, 6):
                self.assertEqual(filter_then_rank(CHUNKS, name, k), select_best(CHUNKS, k, name))

    def test_what_shipped_filters_the_overall_top_k(self):
        self.assertEqual(ids(rank_then_filter(CHUNKS, "acme", K)), "a2")
        self.assertEqual(ids(rank_then_filter(CHUNKS, "globex", K)), "g3 g1")
        self.assertEqual(ids(rank_then_filter(CHUNKS, "initech", K)), "(none)")
        self.assertEqual(ids(rank_then_filter(CHUNKS, "initech", 4)), "i2", "its best chunk ranks fourth")
        for name in WORKSPACES:
            self.assertEqual(rank_then_filter(CHUNKS, name, 10), filter_then_rank(CHUNKS, name, 10), "with k as large as the index the order of the steps stops mattering")

    def test_neither_order_returns_a_chunk_of_another_workspace(self):
        for search in (filter_then_rank, rank_then_filter):
            for name in WORKSPACES:
                for k in range(1, 11):
                    for chunk in search(CHUNKS, name, k):
                        self.assertEqual(chunk["workspace"], name)

    def test_invalid_inputs_are_rejected(self):
        for k in (0, -1):
            for call in (lambda: top_k(CHUNKS, k), lambda: filter_then_rank(CHUNKS, "acme", k), lambda: rank_then_filter(CHUNKS, "acme", k)):
                with self.assertRaises(ValueError) as caught:
                    call()
                self.assertEqual(str(caught.exception), "k must be at least 1")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(CHUNKS)
        top_k(CHUNKS, 4)
        filter_then_rank(CHUNKS, "acme", K)
        rank_then_filter(CHUNKS, "globex", K)
        practice_answer.overfetch_then_filter(CHUNKS, "initech", K, 2)
        self.assertEqual(CHUNKS, before, "sorted returns a new list, so the index keeps its order")
        self.assertEqual(ids([]), "(none)")
        self.assertEqual(ids(CHUNKS[:2]), "a1 a2")


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its overfetch_then_filter replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def overfetch_then_filter(chunks, workspace, k, factor):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: for acme with twice as many fetched, expected a2 a4; got a2\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_without_the_final_cut(self):
        uncut = '''def overfetch_then_filter(chunks, workspace, k, factor):
    return in_workspace(top_k(chunks, k * factor), workspace)'''
        result = run_source_alone(self.edited_starter(uncut))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: for acme with three times as many fetched, expected a2 a4 a1 and no more than 3; got a2 a4 a1 a3")
        self.assertEqual(result.stderr, "")

    def test_a_version_written_with_a_loop_also_prints_the_expected_output(self):
        looped = '''def overfetch_then_filter(chunks, workspace, k, factor):
    kept = []
    for chunk in top_k(chunks, k * factor):
        if chunk["workspace"] == workspace and len(kept) < k:
            kept.append(chunk)
    return kept'''
        result = run_source_alone(self.edited_starter(looped))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_fetches_more_then_filters_then_cuts(self):
        overfetch = practice_answer.overfetch_then_filter
        self.assertEqual(ids(overfetch(CHUNKS, "acme", K, 2)), "a2 a4")
        self.assertEqual(ids(overfetch(CHUNKS, "acme", K, 3)), "a2 a4 a1")
        self.assertEqual(ids(overfetch(CHUNKS, "initech", K, 2)), "i2")
        self.assertEqual(ids(overfetch(CHUNKS, "globex", K, 4)), "g3 g1 g4", "four are found and three are kept")
        for name in WORKSPACES:
            self.assertEqual(overfetch(CHUNKS, name, K, 1), rank_then_filter(CHUNKS, name, K), "a factor of 1 is what shipped")
            self.assertEqual(overfetch(CHUNKS, name, K, 4), filter_then_rank(CHUNKS, name, K), "fetching the whole index is filtering first")
        for factor in (0, -2):
            with self.assertRaises(ValueError) as caught:
                overfetch(CHUNKS, "acme", K, factor)
            self.assertEqual(str(caught.exception), "factor must be at least 1")
        with self.assertRaises(ValueError):
            overfetch(CHUNKS, "acme", 0, 2)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "# One query's similarity score"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def overfetch_then_filter"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, first, "def overfetch_then_filter"), segment(solution, first, 'if __name__ == "__main__":'),
                         "the practice runs on the same index with the same five functions")


FACTORS = (1, 2, 3, 4)


def derive_trace():
    """Everything the animation needs, from the real functions: the ranking of
    the whole index, and for every workspace how many chunks it holds and what
    each order of the two steps returns; then the practice answer's results at
    every factor and the smallest factor that matches filtering first. The
    animation's JavaScript port must reproduce this exactly."""
    factors = []
    smallest = 0
    for factor in FACTORS:
        results = {}
        complete = True
        for name in WORKSPACES:
            found = practice_answer.overfetch_then_filter(CHUNKS, name, K, factor)
            results[name] = id_list(found)
            complete = complete and found == filter_then_rank(CHUNKS, name, K)
        factors.append({"factor": factor, "fetched": min(K * factor, len(CHUNKS)), "results": results})
        if complete and smallest == 0:
            smallest = factor
    return {
        "k": K,
        "ranked": [{"id": chunk["id"], "workspace": chunk["workspace"], "score": chunk["score"]} for chunk in top_k(CHUNKS, len(CHUNKS))],
        "workspaces": [{"name": name, "available": len(in_workspace(CHUNKS, name)),
                        "filterFirst": id_list(filter_then_rank(CHUNKS, name, K)),
                        "shipped": id_list(rank_then_filter(CHUNKS, name, K))} for name in WORKSPACES],
        "practice": {"factors": factors, "smallest": smallest},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on index.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift."""

    def test_index_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "index.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"chunks": CHUNKS, "k": K, "workspaces": WORKSPACES, "factors": list(FACTORS)})
        output = expected("expected-output.txt")
        for name in WORKSPACES:
            self.assertIn(f"\n{name} ", output, "the fixture's workspaces are the ones the solution prints")

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual([chunk["id"] for chunk in trace["ranked"]], ["g3", "g1", "a2", "i2", "a4", "g4", "a1", "i1", "a3", "g2"])
        self.assertEqual([(w["name"], w["available"], w["filterFirst"], w["shipped"]) for w in trace["workspaces"]],
                         [("acme", 4, ["a2", "a4", "a1"], ["a2"]), ("globex", 4, ["g3", "g1", "g4"], ["g3", "g1"]), ("initech", 2, ["i2", "i1"], [])])
        self.assertEqual(trace["practice"]["smallest"], 3)
        self.assertEqual(trace["practice"]["factors"][1], {"factor": 2, "fetched": 6, "results": {"acme": ["a2", "a4"], "globex": ["g3", "g1", "g4"], "initech": ["i2"]}})


if __name__ == "__main__":
    unittest.main()
