"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every merge is compared with
an independent one that marks each word position a hit covers and reads off
the runs (lesson_support.py). The seeded property checks and the measurement
of what shipped live beside this file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, covered, expected, merge_by_marking, run_alone, run_source_alone
from chunk_merge import practice_answer
from chunk_merge.solution import BUDGET, DOCS, HITS, count_words, merge_spans, passage

EXTRA = ("faq", 18, 26, 0.61)
MAX_GAP = 2


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_five_windows_of_eight_words_listed_best_first(self):
        self.assertEqual({doc: len(text.split()) for doc, text in DOCS.items()}, {"faq": 44, "guide": 9})
        self.assertEqual((len(HITS), BUDGET), (5, 32))
        for doc, start, end, _ in HITS:
            self.assertEqual(end - start, 8, "every hit is a window of 8 words")
            self.assertLessEqual(end, len(DOCS[doc].split()), "and lies inside its document")
            self.assertEqual(start % 4, 0, "the windows start every 4 words, so neighbours share 4")
        scores = [score for _, _, _, score in HITS]
        self.assertEqual(scores, sorted(scores, reverse=True), "the hits are listed best first, as the demonstration assumes")

    def test_the_merged_spans_of_the_lesson(self):
        merged = merge_spans(HITS)
        self.assertEqual(merged, [("faq", 0, 16, 0.84), ("faq", 28, 36, 0.72), ("guide", 0, 8, 0.58)])
        self.assertEqual(set(merged), merge_by_marking(HITS))
        self.assertEqual(covered(merged), covered(HITS), "the same words, no more and no fewer")

    def test_spans_that_overlap_or_touch_are_merged_and_spans_apart_are_not(self):
        self.assertEqual(merge_spans([("d", 0, 8, 0.5), ("d", 8, 16, 0.9)]), [("d", 0, 16, 0.9)], "touching spans are one passage, with the best score")
        self.assertEqual(merge_spans([("d", 0, 8, 0.5), ("d", 9, 16, 0.9)]), [("d", 9, 16, 0.9), ("d", 0, 8, 0.5)], "one word apart is two passages")
        self.assertEqual(merge_spans([("d", 0, 20, 0.5), ("d", 5, 10, 0.9)]), [("d", 0, 20, 0.9)], "a span inside another does not shorten it")
        self.assertEqual(merge_spans([("d", 0, 8, 0.5), ("e", 0, 8, 0.6)]), [("e", 0, 8, 0.6), ("d", 0, 8, 0.5)], "two documents are never merged")
        self.assertEqual(merge_spans([("d", 0, 4, 0.5), ("d", 0, 4, 0.5)]), [("d", 0, 4, 0.5)], "the same hit twice is one span")
        chain = [("d", 8, 12, 0.1), ("d", 0, 5, 0.2), ("d", 4, 9, 0.3)]
        self.assertEqual(merge_spans(chain), [("d", 0, 12, 0.3)], "a chain of overlaps becomes one span")

    def test_equal_scores_are_ordered_by_document_and_position(self):
        self.assertEqual(merge_spans([("b", 0, 4, 0.5), ("a", 9, 12, 0.5), ("a", 0, 4, 0.5)]), [("a", 0, 4, 0.5), ("a", 9, 12, 0.5), ("b", 0, 4, 0.5)])

    def test_the_text_of_a_passage_is_cut_from_the_document_once(self):
        self.assertEqual(passage(DOCS, ("faq", 0, 16, 0.84)), "To reset your password open the account page and choose security. Enter the code we send")
        self.assertEqual(passage(DOCS, ("guide", 0, 8, 0.58)), "Two factor codes are sent by text message")
        self.assertEqual(passage(DOCS, ("guide", 7, 20, 0.1)), "message only.", "a span that runs past the end gives the words that are there")
        pasted = " ".join(passage(DOCS, hit) for hit in HITS[:2])
        self.assertEqual(pasted.count("open the account page"), 2, "pasted one after another, the shared words appear twice")
        self.assertEqual(passage(DOCS, merge_spans(HITS)[0]).count("open the account page"), 1)

    def test_counting_words_tells_sent_from_different(self):
        self.assertEqual(count_words(HITS), (40, 32))
        self.assertEqual(count_words(merge_spans(HITS)), (32, 32))
        self.assertEqual(count_words([]), (0, 0))
        self.assertEqual(count_words([("d", 0, 4, 0.5), ("e", 0, 4, 0.5)]), (8, 8), "the same positions in two documents are different words")

    def test_the_order_of_the_hits_does_not_matter(self):
        merged = merge_spans(HITS)
        for reordered in (HITS[::-1], HITS[2:] + HITS[:2], sorted(HITS, key=lambda hit: hit[3])):
            self.assertEqual(merge_spans(reordered), merged)
        self.assertEqual(merge_spans(merged), merged, "merging what is already merged changes nothing")

    def test_invalid_inputs_are_rejected(self):
        for start, end in ((12, 12), (9, 4)):
            with self.assertRaises(ValueError) as caught:
                merge_spans([("faq", 0, 8, 0.9), ("faq", start, end, 0.5)])
            self.assertEqual(str(caught.exception), f"a span from {start} to {end} holds no words")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy((DOCS, HITS))
        merge_spans(HITS)
        practice_answer.merge_spans_bridging(HITS, MAX_GAP)
        count_words(HITS)
        self.assertEqual((DOCS, HITS), before, "sorted returns a new list, so the hits keep their order")
        self.assertEqual(merge_spans([]), [])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its merge_spans_bridging replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def merge_spans_bridging(hits, max_gap):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def version(self, condition):
        return f'''def merge_spans_bridging(hits, max_gap):
    merged = []
    for doc, start, end, score in sorted(hits):
        if merged and merged[-1][0] == doc and {condition}:
            last = merged[-1]
            merged[-1] = (doc, last[1], max(last[2], end), max(last[3], score))
        else:
            merged.append((doc, start, end, score))
    return sorted(merged, key=lambda span: (-span[3], span[0], span[1]))'''

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: with a max_gap of 2 expected faq 0 to 36 and guide 0 to 8; got 4 spans\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_bridges_one_word_too_many(self):
        result = run_source_alone(self.edited_starter(self.version("start <= merged[-1][2] + max_gap + 1")))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: a max_gap of 0 is the worked function, and a gap of 2 words is not bridged by a max_gap of 1")
        self.assertEqual(result.stderr, "")

    def test_a_version_that_measures_the_gap_also_prints_the_expected_output(self):
        result = run_source_alone(self.edited_starter(self.version("start - merged[-1][2] <= max_gap")))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_bridges_gaps_of_up_to_the_given_number_of_words(self):
        bridging = practice_answer.merge_spans_bridging
        hits = HITS + [EXTRA]
        self.assertEqual(bridging(hits, MAX_GAP), [("faq", 0, 36, 0.84), ("guide", 0, 8, 0.58)])
        self.assertEqual(bridging(hits, 1), merge_spans(hits), "a gap of 2 words is not bridged by a max_gap of 1")
        self.assertEqual(len(merge_spans(hits)), 4)
        for gap in (0, 1, 2, 5, 12):
            self.assertEqual(set(bridging(hits, gap)), merge_by_marking(hits, gap))
            self.assertEqual(set(bridging(HITS, gap)), merge_by_marking(HITS, gap))
        self.assertEqual(bridging(HITS, 0), merge_spans(HITS), "a max_gap of 0 is the worked function")
        self.assertEqual(bridging(HITS, 12), [("faq", 0, 36, 0.84), ("guide", 0, 8, 0.58)], "a wide enough gap joins everything in a document")
        self.assertEqual(bridging([("d", 0, 4, 0.5), ("e", 5, 9, 0.6)], 5), [("e", 5, 9, 0.6), ("d", 0, 4, 0.5)], "two documents are still never merged")
        with self.assertRaises(ValueError) as caught:
            bridging(HITS, -1)
        self.assertEqual(str(caught.exception), "max_gap must not be negative")
        with self.assertRaises(ValueError):
            bridging([("faq", 5, 5, 0.5)], MAX_GAP)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        self.assertEqual(segment(answer, "DOCS = {", "# --- answer begins ---"), segment(starter, "DOCS = {", "def merge_spans_bridging"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "DOCS = {", "def merge_spans_bridging"), segment(solution, "DOCS = {", 'if __name__ == "__main__":'),
                         "the practice runs on the same documents and hits with the same four functions")


def derive_trace():
    """Everything the animation needs, from the real functions: the number of
    words of each document, every hit with its text and the merged span it
    ends up in, the merged spans with their text, the word counts of both, how
    many hits fit the budget, and the practice answer's spans with one more
    hit. The animation's JavaScript port must reproduce this exactly."""
    merged = merge_spans(HITS)

    def home(hit):
        return [index for index, span in enumerate(merged) if span[0] == hit[0] and span[1] <= hit[1] and hit[2] <= span[2]][0]

    fits = 0
    used = 0
    for _, start, end, _ in HITS:
        if used + end - start <= BUDGET:
            used += end - start
            fits += 1
    more = HITS + [EXTRA]
    return {
        "docs": {doc: len(text.split()) for doc, text in DOCS.items()},
        "hits": [{"doc": hit[0], "start": hit[1], "end": hit[2], "score": hit[3], "text": passage(DOCS, hit), "span": home(hit)} for hit in HITS],
        "merged": [{"doc": span[0], "start": span[1], "end": span[2], "score": span[3], "text": passage(DOCS, span)} for span in merged],
        "words": {"sent": count_words(HITS)[0], "different": count_words(HITS)[1], "merged": count_words(merged)[0]},
        "budget": {"words": BUDGET, "fits": fits},
        "practice": {"extra": list(EXTRA), "maxGap": MAX_GAP, "plain": [list(span) for span in merge_spans(more)],
                     "bridged": [list(span) for span in practice_answer.merge_spans_bridging(more, MAX_GAP)],
                     "plainWords": count_words(merge_spans(more))[0], "bridgedWords": count_words(practice_answer.merge_spans_bridging(more, MAX_GAP))[0]},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on hits.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift."""

    def test_hits_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "hits.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"docs": DOCS, "hits": [list(hit) for hit in HITS], "budget": BUDGET, "practice": {"extra": list(EXTRA), "maxGap": MAX_GAP}})
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertIn('hits = HITS + [("faq", 18, 26, 0.61)]', starter, "the extra hit is the one the practice file uses")
        self.assertIn("merge_spans_bridging(hits, 2)", starter)

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual([hit["span"] for hit in trace["hits"]], [0, 0, 1, 0, 2], "three hits end up in the first merged span")
        self.assertEqual([(span["doc"], span["start"], span["end"]) for span in trace["merged"]], [("faq", 0, 16), ("faq", 28, 36), ("guide", 0, 8)])
        self.assertEqual((trace["words"], trace["budget"]), ({"sent": 40, "different": 32, "merged": 32}, {"words": 32, "fits": 4}))
        self.assertEqual((len(trace["practice"]["plain"]), len(trace["practice"]["bridged"]), trace["practice"]["plainWords"], trace["practice"]["bridgedWords"]), (4, 2, 40, 44))


if __name__ == "__main__":
    unittest.main()
