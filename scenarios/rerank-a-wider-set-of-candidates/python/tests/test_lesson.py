"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every list is compared with
one from a rerank written another way, which takes the best chunk again and
again in place of sorting (lesson_support.py). The seeded property checks and
the measurement of what shipped live beside this file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, best_another_way, expected, rerank_another_way, run_alone, run_source_alone
from wide_rerank import practice_answer, starter
from wide_rerank.solution import CHUNKS, FLOOR, KEEP, QUERIES, SLOW, TEXTS, WIDE, best, cheap, found, place, rerank, retrieve_shipped, slow, words

IDS = [chunk for chunk, text in CHUNKS]
SHIPPED = {"reset password": ["c01", "c02", "c03", "c04", "c05"], "cancel subscription refund": ["c06", "c07", "c08", "c09", "c10"],
           "export notes pdf": ["c15", "c16", "c01", "c02", "c03"], "sync devices": ["c15", "c01", "c02", "c03", "c04"]}
KEPT = {"reset password": ["c02", "c01", "c03", "c04", "c05"], "cancel subscription refund": ["c13", "c07", "c06", "c08", "c11"],
        "export notes pdf": ["c16", "c15", "c01", "c02", "c03"], "sync devices": ["c15", "c01", "c02", "c03", "c04"]}


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_sixteen_chunks_and_four_queries_with_their_answers(self):
        self.assertEqual([IDS, KEEP, WIDE, FLOOR, TEXTS == dict(CHUNKS)], [[f"c{number:02d}" for number in range(1, 17)], 5, 10, 0.05, True])
        self.assertEqual(QUERIES, [("reset password", "c02"), ("cancel subscription refund", "c13"), ("export notes pdf", "c14"), ("sync devices", "c15")])
        self.assertEqual(sorted(SLOW), sorted(query for query, answer in QUERIES))
        for query, answer in QUERIES:
            self.assertEqual(max(SLOW[query], key=SLOW[query].get), answer, "the slow scorer rates the answer of each query highest")
            self.assertTrue(all(FLOOR < score <= 1 and chunk in TEXTS for chunk, score in SLOW[query].items()))

    def test_a_sort_keeps_the_order_of_equal_items_and_a_function_can_be_handed_over(self):
        marks = {"a": 1, "b": 1, "c": 2}
        self.assertEqual([sorted(["b", "a", "c"], key=lambda one: -marks[one]), sorted(["a", "b", "c"], key=lambda one: -marks[one])], [["c", "b", "a"], ["c", "a", "b"]],
                         "items with one key stay in the order they came in")
        self.assertEqual([["a", "b", "c"][:2], ["a", "b", "c"][:9], ["a", "b", "c"][:0], {"x": 0.9}.get("x", 0.05), {"x": 0.9}.get("y", 0.05), ["a", "b"].index("b") + 1], [["a", "b"], ["a", "b", "c"], [], 0.9, 0.05, 2])

        def twice(query, one):
            return 2 * len(one)

        score = twice
        kept, reads = (["c13"], 10)
        self.assertEqual([score("q", "abc"), kept, reads, f"{'c13':<8}|", f"{0.75:.0%}"], [6, ["c13"], 10, "c13     |", "75%"], "a function is a value: a name can hold it, and call it later")

    def test_the_fast_scorer_counts_the_words_of_the_query_that_a_chunk_holds(self):
        self.assertEqual(words("After you cancel, money for the unused months comes back within a week."), ["after", "you", "cancel", "money", "for", "the", "unused", "months", "comes", "back", "within", "a", "week"])
        self.assertEqual([cheap("reset password", chunk) for chunk in ("c01", "c02", "c03", "c05", "c06")], [2, 2, 1, 1, 0])
        self.assertEqual([cheap("cancel subscription refund", chunk) for chunk in ("c06", "c07", "c13", "c14")], [2, 2, 1, 0])
        self.assertEqual([cheap("sync devices", "c15"), cheap("sync devices", "c01"), cheap("Reset, PASSWORD!", "c02"), cheap("", "c02")], [2, 0, 2, 0], "device is not devices, and capitals and marks do not matter")

    def test_the_slow_scorer_is_a_stand_in_that_looks_its_answer_up(self):
        self.assertEqual([slow("cancel subscription refund", "c13"), slow("cancel subscription refund", "c10"), slow("cancel subscription refund", "c01"), slow("sync devices", "c15")], [0.93, 0.06, 0.05, 0.97])
        self.assertEqual(slow("export notes pdf", "c14"), 0.88, "it rates a chunk that shares no word with the query")

    def test_best_gives_the_ids_that_a_scorer_rates_highest_in_a_steady_order(self):
        self.assertEqual([best("reset password", IDS, cheap, 5), best("reset password", IDS, cheap, 2), best("reset password", IDS, cheap, 0)], [SHIPPED["reset password"], ["c01", "c02"], []])
        self.assertEqual(best("reset password", IDS, cheap, 99), ["c01", "c02", "c03", "c04", "c05"] + [chunk for chunk in IDS if chunk > "c05"], "more than there are gives all, and equal scores stay in order")
        self.assertEqual(best("reset password", list(reversed(IDS)), cheap, 3), ["c02", "c01", "c05"], "the order of equal scores is the order that came in, not the order of the ids")
        for query, answer in QUERIES:
            for scorer in (cheap, slow):
                for count in (1, 5, 10, 16):
                    self.assertEqual(best(query, IDS, scorer, count), best_another_way(query, IDS, scorer, count), (query, count))

    def test_what_shipped_hands_the_best_five_of_the_fast_scorer_to_the_model(self):
        for query, answer in QUERIES:
            self.assertEqual(retrieve_shipped(query, IDS, KEEP), SHIPPED[query], query)
        self.assertEqual([answer in retrieve_shipped(query, IDS, KEEP) for query, answer in QUERIES], [True, False, False, True])
        self.assertEqual([place(best(query, IDS, cheap, 16), answer) for query, answer in QUERIES], [2, 8, 16, 1], "where the answer of each query stands with the fast scorer")

    def test_rerank_keeps_the_best_five_of_the_slow_scorer_among_the_best_ten_of_the_fast_one(self):
        for query, answer in QUERIES:
            self.assertEqual(rerank(query, IDS, WIDE, KEEP, cheap, slow), (KEPT[query], 10), query)
            for wide in (5, 10, 16):
                self.assertEqual(rerank(query, IDS, wide, KEEP, cheap, slow), rerank_another_way(query, IDS, wide, KEEP, cheap, slow), (query, wide))
        self.assertEqual([place(KEPT[query], answer) for query, answer in QUERIES], [1, 1, None, 1])
        self.assertEqual(rerank("export notes pdf", IDS, 16, KEEP, cheap, slow), (["c14", "c16", "c15", "c01", "c02"], 16), "with every chunk read, the answer that shares no word is first")

    def test_the_width_and_the_two_scorers_are_handed_in(self):
        for query, answer in QUERIES:
            self.assertEqual(rerank(query, IDS, KEEP, KEEP, cheap, cheap)[0], retrieve_shipped(query, IDS, KEEP), "with one scorer twice, it is what shipped")
        self.assertEqual([rerank("reset password", IDS, 3, 5, cheap, slow), rerank("reset password", IDS, 99, 2, cheap, slow), rerank("reset password", [], 10, 5, cheap, slow)],
                         [(["c02", "c01", "c03"], 3), (["c02", "c01"], 16), ([], 0)], "a width under five gives fewer than five, and a width over all reads all")
        self.assertEqual(rerank("sync devices", IDS, 10, 5, cheap, slow)[0][2:], ["c02", "c03", "c04"], "chunks that the slow scorer rates alike stay in the order of the fast one")

    def test_the_rerank_has_its_limits(self):
        self.assertEqual([place(best("export notes pdf", IDS, cheap, 16), "c14"), "c14" in rerank("export notes pdf", IDS, WIDE, KEEP, cheap, slow)[0]], [16, False],
                         "an answer that the first stage does not pass on cannot be found by the second")
        self.assertEqual(["c10" in retrieve_shipped("cancel subscription refund", IDS, KEEP), "c10" in rerank("cancel subscription refund", IDS, WIDE, KEEP, cheap, slow)[0]], [True, False],
                         "a chunk that shipped had is lost when the slow scorer rates it low: the rerank is only as right as its scorer")
        self.assertEqual(sum(rerank(query, IDS, 16, KEEP, cheap, slow)[1] for query, answer in QUERIES), 64, "every chunk that is read is paid for: 64 reads for four queries")

    def test_place_and_found_say_where_a_chunk_stands(self):
        self.assertEqual([place(["a", "b", "c"], "a"), place(["a", "b", "c"], "c"), place(["a"], "z"), place([], "a")], [1, 3, None, None])
        self.assertEqual([found(["a", "b"], "b"), found(["a", "b"], "z")], ["found, place 2", "missing"])

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy([CHUNKS, QUERIES, SLOW, IDS])
        kept, reads = rerank("reset password", IDS, WIDE, KEEP, cheap, slow)
        kept.append("changed")
        best("reset password", IDS, cheap, 5).append("changed")
        self.assertEqual([[CHUNKS, QUERIES, SLOW, IDS], rerank("reset password", IDS, WIDE, KEEP, cheap, slow)[0]], [before, KEPT["reset password"]], "every call builds new lists")


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its first_stage_recall replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def first_stage_recall(queries, ids, wide):")
        end = source.index('if __name__ == "__main__":')
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: at a width of 5 the first stage passes on 2 of the 4 answers, which is 0.5; got 0.0\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual(starter.first_stage_recall(QUERIES, IDS, 16), 0.0, "as shipped nothing is measured")

    def test_starter_check_catches_a_version_that_asks_the_rerank(self):
        body = '''def first_stage_recall(queries, ids, wide):
    if not queries:
        return 0.0
    hits = 0
    for query, answer in queries:
        if answer in rerank(query, ids, wide, KEEP, cheap, slow)[0]:
            hits += 1
    return hits / len(queries)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the first stage is asked, and not the rerank: c10 is among its first ten chunks for this query; got 0.0")

    def test_starter_check_catches_a_version_that_does_not_look_at_the_width(self):
        body = '''def first_stage_recall(queries, ids, wide):
    if not queries:
        return 0.0
    hits = 0
    for query, answer in queries:
        if answer in best(query, ids, cheap, KEEP):
            hits += 1
    return hits / len(queries)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the width decides: 3 of 4 at 10, and 4 of 4 at 16; got [0.5, 0.5]")

    def test_starter_check_catches_a_version_that_says_one_for_no_queries(self):
        body = '''def first_stage_recall(queries, ids, wide):
    hits = 0
    for query, answer in queries:
        if answer in best(query, ids, cheap, wide):
            hits += 1
    if hits == len(queries):
        return 1.0
    return hits / len(queries)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: with no queries the share is 0.0; got 1.0")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def first_stage_recall(queries, ids, wide):
    passed = []
    for query, answer in queries:
        order = best(query, ids, cheap, len(ids))
        if order.index(answer) < wide:
            passed.append(query)
    if queries:
        return len(passed) / len(queries)
    return 0.0'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_the_share_of_the_answers_that_the_first_stage_passes_on(self):
        answer = practice_answer.first_stage_recall
        self.assertEqual([practice_answer.CHUNKS, practice_answer.QUERIES, practice_answer.SLOW, practice_answer.KEEP, practice_answer.WIDE], [CHUNKS, QUERIES, SLOW, KEEP, WIDE], "the practice has the chunks and the queries of the worked example")
        self.assertEqual([answer(QUERIES, IDS, wide) for wide in (1, 2, 5, 7, 8, 10, 15, 16, 99)], [0.25, 0.5, 0.5, 0.5, 0.75, 0.75, 0.75, 1.0, 1.0])
        self.assertEqual([answer([], IDS, 5), answer([("cancel subscription refund", "c10")], IDS, 5), answer([("cancel subscription refund", "c10")], IDS, 4), answer(QUERIES[:1], IDS, 1)], [0.0, 1.0, 0.0, 0.0])
        for wide in (5, 10, 16):
            kept = sum(1 for query, answer_chunk in QUERIES if answer_chunk in rerank(query, IDS, wide, KEEP, cheap, slow)[0])
            self.assertEqual(kept, round(answer(QUERIES, IDS, wide) * len(QUERIES)), "the rerank keeps every answer that the first stage passes on")
            self.assertEqual(answer(QUERIES, IDS, wide), sum(1 for query, answer_chunk in QUERIES if answer_chunk in best_another_way(query, IDS, cheap, wide)) / 4)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def first_stage_recall(queries, ids, wide):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertEqual(segment(source, "KEEP = 5", "def first_stage_recall("), segment(text, "KEEP = 5", 'if __name__ == "__main__":'), "the practice has the chunks, the queries, the scorers, and the functions of the worked example")
        self.assertIn('    """Your change goes here. As shipped nothing is measured."""\n    return 0.0\n', source)


def derive_trace():
    """Everything the animation shows, from the real functions: for every
    query its answer, the chunks in the order of the fast scorer with
    their counts, the five that shipped, the ten candidates with what the
    slow scorer says, the five that are kept, and where the answer stands
    each time; what three widths find and cost; and the practice
    variation."""
    rows = []
    for query, answer in QUERIES:
        order = best(query, IDS, cheap, len(IDS))
        shipped = retrieve_shipped(query, IDS, KEEP)
        candidates = best(query, IDS, cheap, WIDE)
        kept, reads = rerank(query, IDS, WIDE, KEEP, cheap, slow)
        rows.append({"query": query, "answer": answer, "order": order, "fast": [cheap(query, chunk) for chunk in order], "shipped": shipped,
                     "slow": [slow(query, chunk) for chunk in candidates], "kept": kept, "reads": reads,
                     "fastPlace": place(order, answer), "shippedPlace": place(shipped, answer), "keptPlace": place(kept, answer)})
    widths = []
    for wide in (KEEP, WIDE, len(IDS)):
        hits = sum(1 for query, answer in QUERIES if answer in rerank(query, IDS, wide, KEEP, cheap, slow)[0])
        reads = sum(rerank(query, IDS, wide, KEEP, cheap, slow)[1] for query, answer in QUERIES)
        widths.append({"wide": wide, "hits": hits, "reads": reads, "passed": practice_answer.first_stage_recall(QUERIES, IDS, wide)})
    return {"keep": KEEP, "wide": WIDE, "texts": TEXTS, "queries": rows, "widths": widths}


class AnimationFixtures(unittest.TestCase):
    def test_chunks_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "chunks.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"keep": KEEP, "wide": WIDE, "floor": FLOOR, "chunks": [list(chunk) for chunk in CHUNKS], "queries": [list(query) for query in QUERIES], "slow": SLOW})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
