"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the cells and both searches
are compared with ones made another way (lesson_support.py), on the sixteen
chunks of the lesson and on seeded indexes. A seeded index of 1,500 vectors
is measured beside this file, in test_measurements.py."""
import json
import math
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, approximate_another_way, cells_another_way, exact_another_way, expected, run_alone, run_source_alone
from approximate_index import practice_answer, starter
from approximate_index.solution import CENTERS, CHUNKS, K, QUERIES, TARGET, approximate, cells_of, exact, probes_for, recall

CELLS = cells_of(CHUNKS, CENTERS)
QUERY = dict(QUERIES)


def seeded_index(rng, chunks=40, cells=6):
    """A small index of seeded points in the plane, with centers picked from the points."""
    points = [(f"p{number}", (round(10 * rng.random(), 2), round(10 * rng.random(), 2))) for number in range(chunks)]
    centers = [points[int(rng.random() * chunks)][1] for _ in range(cells)]
    return points, centers


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_sixteen_chunks_four_centers_and_five_queries(self):
        self.assertEqual([len(CHUNKS), len({name for name, vector in CHUNKS}), len({vector for name, vector in CHUNKS}), len(CENTERS), [name for name, vector in QUERIES], K, TARGET, all(0 <= value <= 10 for name, vector in CHUNKS + QUERIES for value in vector),
                          [len(cell) for cell in CELLS], [[name for name, vector in cell] for cell in CELLS][3]],
                         [16, 16, 16, 4, ["q1", "q2", "q3", "q4", "q5"], 3, 0.9, True, [5, 5, 4, 2], ["c15", "c16"]], "four cells of 5, 5, 4, and 2 chunks: one cell holds fewer chunks than a search asks for")

    def test_the_python_constructs_do_what_the_page_says(self):
        pairs = [(2.5, "b"), (1.0, "z"), (2.5, "a")]
        pairs.sort()
        self.assertEqual([math.dist((0, 0), (3, 4)), math.dist((1, 2, 3), (1, 2, 3)), pairs, pairs[:2], pairs[:9], set(["a", "b", "c"]) & set(["c", "a", "x"]), len(set(["a", "b"]) & set(["x"])), [1, 2] + [3], ", ".join(["c7", "c1"]), list(range(1, 4)), f"{0.6:.2f} {4.2:.1f} {'q1':<5}|"],
                         [5.0, 0.0, [(1.0, "z"), (2.5, "a"), (2.5, "b")], [(1.0, "z"), (2.5, "a")], [(1.0, "z"), (2.5, "a"), (2.5, "b")], {"a", "c"}, 0, [1, 2, 3], "c7, c1", [1, 2, 3], "0.60 4.2 q1   |"],
                         "pairs sort by their first part, and by their second when the first parts are equal; a slice past the end gives what there is")

    def test_cells_of_puts_every_chunk_into_the_cell_of_its_nearest_center(self):
        self.assertEqual([[[name for name, vector in cell] for cell in CELLS], CELLS == cells_another_way(CHUNKS, CENTERS), cells_of([], CENTERS), cells_of([("a", (1.0, 1.0)), ("b", (3.0, 1.0))], [(0.0, 1.0), (2.0, 1.0), (2.0, 1.0)])],
                         [[["c1", "c2", "c3", "c4", "c5"], ["c6", "c7", "c8", "c9", "c10"], ["c11", "c12", "c13", "c14"], ["c15", "c16"]], True, [[], [], [], []], [[("a", (1.0, 1.0))], [("b", (3.0, 1.0))], []]],
                         "of two centers that are equally near, the first takes the chunk; a center with no chunk has an empty cell")
        rng = random.Random(1201)
        for case in range(60):
            points, centers = seeded_index(rng)
            cells = cells_of(points, centers)
            self.assertEqual([cells, sum(len(cell) for cell in cells)], [cells_another_way(points, centers), len(points)], f"case {case}")

    def test_exact_gives_the_nearest_chunks_nearest_first(self):
        self.assertEqual([exact(QUERY["q1"], CHUNKS, 3), exact(QUERY["q1"], CHUNKS, 1), exact(QUERY["q4"], CHUNKS, 5), exact(QUERY["q1"], CHUNKS, 0), exact(QUERY["q1"], CHUNKS[:2], 3), exact(QUERY["q1"], [], 3), len(exact(QUERY["q2"], CHUNKS, 99))],
                         [["c7", "c1", "c6"], ["c7"], ["c7", "c16", "c8", "c9", "c15"], [], ["c1", "c2"], [], 16], "when fewer chunks are there than asked for, all of them come back")
        rng = random.Random(1202)
        for case in range(60):
            points, centers = seeded_index(rng)
            query = (round(10 * rng.random(), 2), round(10 * rng.random(), 2))
            for k in (1, 3, 7):
                self.assertEqual(exact(query, points, k), exact_another_way(query, points, k), f"case {case}")

    def test_approximate_measures_only_the_cells_of_the_nearest_centers(self):
        self.assertEqual([approximate(QUERY["q1"], CENTERS, CELLS, 1, K), approximate(QUERY["q1"], CENTERS, CELLS, 2, K), approximate(QUERY["q5"], CENTERS, CELLS, 2, K), approximate(QUERY["q5"], CENTERS, CELLS, 3, K), approximate(QUERY["q4"], CENTERS, CELLS, 1, K),
                          approximate(QUERY["q1"], CENTERS, CELLS, 0, K), approximate(QUERY["q1"], CENTERS, CELLS, 9, K)],
                         [(["c7", "c6", "c8"], 5), (["c7", "c1", "c6"], 10), (["c1", "c4", "c2"], 7), (["c1", "c7", "c4"], 12), (["c16", "c15"], 2), ([], 0), (["c7", "c1", "c6"], 16)], "q5 needs a third cell; the cell of q4 holds two chunks, so its search gives two names")
        rng = random.Random(1203)
        for case in range(60):
            points, centers = seeded_index(rng)
            cells = cells_of(points, centers)
            query = (round(10 * rng.random(), 2), round(10 * rng.random(), 2))
            for probes in (1, 2, 4, 6):
                self.assertEqual(approximate(query, centers, cells, probes, 5), approximate_another_way(query, centers, cells, probes, 5), f"case {case}, {probes} probes")
            self.assertEqual(approximate(query, centers, cells, len(centers), 5), (exact(query, points, 5), len(points)), "with every cell searched, the search is exact")

    def test_as_shipped_one_probe_finds_nine_of_fifteen_neighbors(self):
        hits = []
        for name, query in QUERIES:
            got, count = approximate(query, CENTERS, CELLS, 1, K)
            hits.append((name, len(set(got) & set(exact(query, CHUNKS, K))), count))
        self.assertEqual(hits, [("q1", 2, 5), ("q2", 3, 5), ("q3", 1, 4), ("q4", 1, 2), ("q5", 2, 5)], "only the query in the middle of its cell gets all three")

    def test_the_neighbor_that_is_missed_lies_just_across_a_border(self):
        query = QUERY["q1"]
        where = {name: place for place, cell in enumerate(CELLS) for name, vector in cell}
        vectors = dict(CHUNKS)
        own = min(range(4), key=lambda place: math.dist(query, CENTERS[place]))
        self.assertEqual([own, where["c7"], where["c6"], where["c1"], where["c8"], round(math.dist(query, vectors["c1"]), 2), round(math.dist(query, vectors["c8"]), 2)], [1, 1, 1, 0, 1, 2.16, 3.51],
                         "c1 is 2.16 away and in another cell; the search with one probe returns c8, which is 3.51 away")
        self.assertEqual([[round(math.dist(query, center), 2) for center in CENTERS], [(name, round(math.dist(query, vectors[name]), 2)) for name in ("c7", "c6", "c8", "c10", "c9")], [name for name, vector in CELLS[1]]],
                         [[3.62, 2.91, 4.39, 5.05], [("c7", 2.12), ("c6", 2.24), ("c8", 3.51), ("c10", 3.58), ("c9", 4.26)], ["c6", "c7", "c8", "c9", "c10"]], "the trace on the page")

    def test_recall_is_the_share_of_the_true_neighbors_that_are_found(self):
        self.assertEqual([recall(QUERIES, CHUNKS, CENTERS, CELLS, probes, K) for probes in (1, 2, 3, 4)], [(0.6, 4.2), (14 / 15, 8.0), (1.0, 12.8), (1.0, 16.0)], "9, 14, and 15 of 15 neighbors")
        self.assertEqual([recall(QUERIES[:1], CHUNKS, CENTERS, CELLS, 1, K), recall(QUERIES[1:2], CHUNKS, CENTERS, CELLS, 1, K), recall(QUERIES, CHUNKS, CENTERS, CELLS, 1, 1)], [(2 / 3, 5.0), (1.0, 5.0), (0.8, 4.2)])
        rng = random.Random(1204)
        for case in range(40):
            points, centers = seeded_index(rng)
            cells = cells_of(points, centers)
            queries = [(f"q{number}", (round(10 * rng.random(), 2), round(10 * rng.random(), 2))) for number in range(6)]
            shares = [recall(queries, points, centers, cells, probes, 4) for probes in range(1, 7)]
            self.assertEqual([shares[-1], all(later[0] >= earlier[0] and later[1] >= earlier[1] for earlier, later in zip(shares, shares[1:]))], [(1.0, 40.0), True], f"case {case}: more probes never find less, and never measure less")

    def test_the_more_neighbors_a_search_asks_for_the_more_of_them_one_probe_loses(self):
        self.assertEqual([[round(recall(QUERIES, CHUNKS, CENTERS, CELLS, probes, k)[0], 3) for probes in (1, 2, 3)] for k in (1, 3, 5, 8)], [[0.8, 1.0, 1.0], [0.6, 0.933, 1.0], [0.56, 0.88, 1.0], [0.475, 0.8, 0.975]],
                         "the nearest chunk alone is found for 4 of 5 queries with one probe; of the 8 nearest, under a half are found")

    def test_probes_for_is_the_smallest_number_of_probes_that_reaches_the_target(self):
        self.assertEqual([probes_for(QUERIES, CHUNKS, CENTERS, CELLS, target, K) for target in (0.5, 0.6, 0.61, 0.9, 14 / 15, 0.95, 1.0, 1.5)], [1, 1, 2, 2, 2, 3, 3, 4], "a recall of exactly the target counts; a target that nothing reaches takes every cell")

    def test_inputs_are_not_modified(self):
        chunks, centers, queries, cells = list(CHUNKS), list(CENTERS), list(QUERIES), [list(cell) for cell in CELLS]
        exact(QUERY["q1"], CHUNKS, K)
        approximate(QUERY["q1"], CENTERS, CELLS, 2, K)
        recall(QUERIES, CHUNKS, CENTERS, CELLS, 2, K)
        probes_for(QUERIES, CHUNKS, CENTERS, CELLS, TARGET, K)
        self.assertEqual([CHUNKS, CENTERS, QUERIES, CELLS], [chunks, centers, queries, cells])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its approximate replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def approximate(query, centers, cells, probes, k):")
        end = source.index("def recall(queries, chunks, centers, cells, probes, k):")
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    HEAD = '''def approximate(query, centers, cells, probes, k):
    order = []
    for place, center in enumerate(centers):
        order.append((math.dist(query, center), place))
    order.sort()
    candidates = []
'''

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a search for 3 chunks gives 3 names when the index holds as many; got ['c16', 'c15']\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.CHUNKS, starter.CENTERS, starter.QUERIES, starter.K, starter.TARGET, starter.approximate(QUERY["q4"], CENTERS, CELLS, 1, K), starter.recall(QUERIES, CHUNKS, CENTERS, CELLS, 1, K)], [CHUNKS, CENTERS, QUERIES, 3, 0.9, (["c16", "c15"], 2), (0.6, 4.2)],
                         "as shipped the practice file has the search of the worked example")

    def test_starter_check_catches_a_version_that_always_measures_one_more_cell(self):
        body = self.HEAD + '''    for distance, place in order[:probes + 1]:
        candidates = candidates + cells[place]
    return exact(query, candidates, k), len(candidates)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: q2 finds 3 chunks in its own cell, so 5 chunks are measured; got 7")

    def test_starter_check_catches_a_version_that_measures_every_cell_when_one_is_short(self):
        body = self.HEAD + '''    for distance, place in order[:probes]:
        candidates = candidates + cells[place]
    if len(candidates) < k:
        candidates = []
        for cell in cells:
            candidates = candidates + cell
    return exact(query, candidates, k), len(candidates)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: q4 needs one more cell and no further, so 7 chunks are measured; got 16")

    def test_starter_check_catches_a_version_that_runs_past_the_last_cell(self):
        body = self.HEAD + '''    searched = 0
    while searched < probes or len(candidates) < k:
        candidates = candidates + cells[order[searched][1]]
        searched += 1
    return exact(query, candidates, k), len(candidates)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: an index with two chunks gives both, and no error; got None")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = self.HEAD + '''    searched = 0
    while searched < len(order) and (searched < probes or len(candidates) < k):
        candidates = candidates + cells[order[searched][1]]
        searched += 1
    return exact(query, candidates, k), len(candidates)'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_goes_on_to_the_next_cell_while_it_has_too_few_chunks(self):
        search = practice_answer.approximate
        small = ([(0.0, 0.0), (5.0, 5.0)], [[("a", (0.0, 1.0))], [("b", (5.0, 4.0))]])
        self.assertEqual([search(QUERY["q4"], CENTERS, CELLS, 1, K), search(QUERY["q2"], CENTERS, CELLS, 1, K), search(QUERY["q4"], CENTERS, CELLS, 2, K), search(QUERY["q4"], CENTERS, CELLS, 1, 8), search((0.0, 0.0), small[0], small[1], 1, K), search(QUERY["q1"], CENTERS, CELLS, 0, K),
                          search(QUERY["q4"], CENTERS, CELLS, 1, 2), practice_answer.recall(QUERIES, CHUNKS, CENTERS, CELLS, 1, K)],
                         [(["c7", "c16", "c8"], 7), (["c1", "c4", "c5"], 5), (["c7", "c16", "c8"], 7), (["c7", "c16", "c8", "c9", "c15", "c10", "c1", "c6"], 12), (["a", "b"], 2), (["c7", "c6", "c8"], 5), (["c16", "c15"], 2), (11 / 15, 5.2)],
                         "q4 gets a second cell with one probe; a search for two chunks is content with its own cell; with one probe the recall is now 11 of 15")
        rng = random.Random(1205)
        for case in range(60):
            points, centers = seeded_index(rng)
            cells = cells_of(points, centers)
            query = (round(10 * rng.random(), 2), round(10 * rng.random(), 2))
            for probes in (1, 2, 3):
                mine, shipped = search(query, centers, cells, probes, 4), approximate(query, centers, cells, probes, 4)
                self.assertEqual([len(mine[0]), mine[1] >= shipped[1], mine == shipped or shipped[1] < 4], [4, True, True], f"case {case}: four names always, and the search of the worked example wherever that one had four chunks to choose from")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import math", "# --- answer begins ---"), segment(source, "import math", "def approximate(query, centers, cells, probes, k):"))
        self.assertEqual(segment(answer, "def recall(queries, chunks, centers, cells, probes, k):"), segment(source, "def recall(queries, chunks, centers, cells, probes, k):"))
        self.assertEqual(segment(source, "K = 3 ", "def approximate(query, centers, cells, probes, k):"), segment(solution, "K = 3 ", "def approximate(query, centers, cells, probes, k):"), "the practice file has the chunks, the centers, the queries, the cells, and the exact search of the worked example")
        self.assertEqual(segment(source, "def recall(queries, chunks, centers, cells, probes, k):", 'if __name__ == "__main__":'), segment(solution, "def recall(queries, chunks, centers, cells, probes, k):", "def probes_for(queries, chunks, centers, cells, target, k):"))
        self.assertIn("    for distance, place in order[:probes]:\n        candidates = candidates + cells[place]\n    return exact(query, candidates, k), len(candidates)\n\n\ndef recall", source)


def derive_trace():
    """Everything the animation shows, from the real functions: the
    chunks, the centers, and the cells; for every query its true
    neighbors, the cells in the order they are searched, and what the
    search finds with each number of probes; the recall with each number
    of probes; the number of probes that the rule chooses; and the
    practice variation."""
    queries = []
    for name, query in QUERIES:
        truth = exact(query, CHUNKS, K)
        order = [place for distance, place in sorted((math.dist(query, center), place) for place, center in enumerate(CENTERS))]
        by_probes = []
        for probes in range(1, len(CENTERS) + 1):
            got, count = approximate(query, CENTERS, CELLS, probes, K)
            by_probes.append({"probes": probes, "got": got, "hits": len(set(got) & set(truth)), "measured": count})
        queries.append({"name": name, "vector": list(query), "exact": truth, "order": order, "byProbes": by_probes})
    shares = []
    for probes in range(1, len(CENTERS) + 1):
        share, measured = recall(QUERIES, CHUNKS, CENTERS, CELLS, probes, K)
        shares.append({"probes": probes, "recall": share, "measured": measured})
    asked = QUERIES[3]
    got, count = practice_answer.approximate(asked[1], CENTERS, CELLS, 1, K)
    share, measured = practice_answer.recall(QUERIES, CHUNKS, CENTERS, CELLS, 1, K)
    return {"k": K, "target": TARGET, "chunks": [[name, list(vector)] for name, vector in CHUNKS], "centers": [list(center) for center in CENTERS], "cells": [[name for name, vector in cell] for cell in CELLS],
            "queries": queries, "recall": shares, "chosen": probes_for(QUERIES, CHUNKS, CENTERS, CELLS, TARGET, K),
            "practice": {"query": asked[0], "got": got, "measured": count, "recall": share, "measuredMean": measured}}


class AnimationFixtures(unittest.TestCase):
    def test_vectors_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "vectors.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"k": K, "target": TARGET, "chunks": [[name, list(vector)] for name, vector in CHUNKS], "centers": [list(center) for center in CENTERS], "queries": [[name, list(vector)] for name, vector in QUERIES], "practice": {"query": "q4"}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([trace["cells"][3], trace["queries"][0]["exact"], trace["queries"][0]["order"], trace["queries"][0]["byProbes"][:2], [one["byProbes"][0]["hits"] for one in trace["queries"]], trace["recall"], trace["chosen"], trace["practice"]],
                         [["c15", "c16"], ["c7", "c1", "c6"], [1, 0, 2, 3], [{"probes": 1, "got": ["c7", "c6", "c8"], "hits": 2, "measured": 5}, {"probes": 2, "got": ["c7", "c1", "c6"], "hits": 3, "measured": 10}], [2, 3, 1, 1, 2],
                          [{"probes": 1, "recall": 0.6, "measured": 4.2}, {"probes": 2, "recall": 14 / 15, "measured": 8.0}, {"probes": 3, "recall": 1.0, "measured": 12.8}, {"probes": 4, "recall": 1.0, "measured": 16.0}], 2,
                          {"query": "q4", "got": ["c7", "c16", "c8"], "measured": 7, "recall": 11 / 15, "measuredMean": 5.2}])


if __name__ == "__main__":
    unittest.main()
