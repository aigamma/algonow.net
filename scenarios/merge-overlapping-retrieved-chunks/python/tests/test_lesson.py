"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every merge is compared with
an independent one that marks each word position a hit covers and reads off
the runs (lesson_support.py). The seeded property checks and the measurement
of what shipped live beside this file in test_measurements.py."""
import copy
import json
import re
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


def derive_trace(docs=DOCS, hits=HITS, budget=BUDGET, extra=EXTRA, max_gap=MAX_GAP):
    """Everything the animation needs, from the real functions: the number of
    words of each document, every hit with its text and the merged span it
    ends up in, the merged spans with their text, the word counts of both, how
    many hits fit the budget, and the practice answer's spans with one more
    hit. The animation's JavaScript port must reproduce this exactly."""
    hits = [tuple(hit) for hit in hits]
    extra = tuple(extra)
    merged = merge_spans(hits)

    def home(hit):
        return [index for index, span in enumerate(merged) if span[0] == hit[0] and span[1] <= hit[1] and hit[2] <= span[2]][0]

    fits = 0
    used = 0
    for _, start, end, _ in hits:
        if used + end - start <= budget:
            used += end - start
            fits += 1
    more = hits + [extra]
    plain = merge_spans(more)
    bridged = practice_answer.merge_spans_bridging(more, max_gap)
    return {
        "docs": {doc: len(text.split()) for doc, text in docs.items()},
        "hits": [{"doc": hit[0], "start": hit[1], "end": hit[2], "score": hit[3], "text": passage(docs, hit), "span": home(hit)} for hit in hits],
        "merged": [{"doc": span[0], "start": span[1], "end": span[2], "score": span[3], "text": passage(docs, span)} for span in merged],
        "words": {"sent": count_words(hits)[0], "different": count_words(hits)[1], "merged": count_words(merged)[0]},
        "budget": {"words": budget, "fits": fits},
        "practice": {"extra": list(extra), "maxGap": max_gap, "plain": [list(span) for span in plain],
                     "bridged": [list(span) for span in bridged],
                     "plainWords": count_words(plain)[0], "bridgedWords": count_words(bridged)[0]},
    }


def trace_of(data):
    """The trace of one set of hits as the fixtures store it."""
    return derive_trace(data["docs"], data["hits"], data["budget"], data["practice"]["extra"], data["practice"]["maxGap"])


def listed(values):
    return str(values[0]) if len(values) == 1 else f"{', '.join(values[:-1])} and {values[-1]}"


def captions(trace):
    """The seven captions of a trace, written as the figure's model writes them."""
    docs, hits, merged, words, budget, practice = (trace[key] for key in ("docs", "hits", "merged", "words", "budget", "practice"))
    first, second = list(docs)
    size = hits[0]["end"] - hits[0]["start"]
    family = sorted((hit for hit in hits if hit["span"] == 0), key=lambda hit: hit["start"])
    overlap = family[0]["end"] - family[1]["start"]
    near = family[0]["doc"]
    dropped = hits[budget["fits"]]
    if sum(hit["doc"] == dropped["doc"] for hit in hits) == 1:
        drops = f"the one from the {dropped['doc']}"
    else:
        drops = f"its last, words {dropped['start']} to {dropped['end']} of the {dropped['doc']}"
    extra, gap, best = practice["extra"], practice["maxGap"], practice["bridged"][0]
    sent, again = words["sent"], words["sent"] - words["different"]
    return [
        f"2 documents, drawn as strips of words: the {first} has {docs[first]} words and the {second} has {docs[second]}. "
        f"They were cut into windows of {size} words that overlap by {overlap}.",
        f"A query retrieved {len(hits)} windows. {len(family)} of them are neighbours in the {near}: "
        f"words {listed([str(hit['start']) + ' to ' + str(hit['end']) for hit in family])}.",
        f"What shipped pasted all {len(hits)} windows into the prompt: {sent} words. But words {family[1]['start']} to "
        f"{family[-1]['start'] + overlap - 1} of the {near} are in two windows each, so {again} of the {sent} were sent for the second time.",
        "Sort the windows by document and start. One that starts at or before the end of the span being built extends it. "
        f"The {len(family)} neighbours become words {merged[0]['start']} to {merged[0]['end']}, with their best score, {merged[0]['score']:.2f}.",
        f"{len(merged)} passages are cut from the documents, each once: {words['merged']} words, and none repeated.",
        f"With room for {budget['words']} words, what shipped fits {budget['fits']} of its {len(hits)} windows and drops {drops}. "
        f"The merged passages fit, all {words['merged']} words of them.",
        f"Practice variation: with one more hit, words {extra[1]} to {extra[2]}, three {extra[0]} spans lie only {gap} words apart. "
        f"Bridging gaps of up to {gap} words makes them one passage from {best[1]} to {best[2]}.",
    ]


def limits_broken(trace):
    """The limits refuse() in the figure's model enforces, by name and in its
    order. The model stops at the first; a further input must break none."""
    docs, hits, merged, words, budget, practice = (trace[key] for key in ("docs", "hits", "merged", "words", "budget", "practice"))
    broken = []
    names = list(docs)

    def hundredth(value):
        return 0 < value <= 1 and abs(value * 100 - round(value * 100)) < 1e-9

    def whole(value):
        return isinstance(value, int) and not isinstance(value, bool)

    if len(names) != 2:
        broken.append("documents")
    if any(not re.fullmatch(r"[a-z]{1,6}", name) for name in names):
        broken.append("name")
    if docs[names[0]] > 45:
        broken.append("first strip")
    if len(names) > 1 and docs[names[1]] > 14:
        broken.append("second strip")
    if len(hits) > 6:
        broken.append("hits")
    size = hits[0]["end"] - hits[0]["start"]
    if any(hit["end"] - hit["start"] != size for hit in hits):
        broken.append("size")
    if any(not (whole(hit["start"]) and whole(hit["end"]) and hit["start"] >= 0 and hit["end"] <= docs[hit["doc"]]) for hit in hits):
        broken.append("inside")
    if any(not hundredth(hit["score"]) for hit in hits):
        broken.append("score")
    if any(hits[k]["score"] >= hits[k - 1]["score"] for k in range(1, len(hits))):
        broken.append("best first")
    if len({(hit["doc"], hit["start"]) for hit in hits}) < len(hits):
        broken.append("twin")
    family = sorted((hit for hit in hits if hit["span"] == 0), key=lambda hit: hit["start"])
    if len(family) < 2:
        broken.append("neighbours")
    if any(sum(hit["span"] == k for hit in hits) > 1 for k in range(1, len(merged))):
        broken.append("crowd")
    count = {}
    for hit in hits:
        for index in range(hit["start"], hit["end"]):
            count[(hit["doc"], index)] = count.get((hit["doc"], index), 0) + 1
    if len(family) >= 2:
        if family[0]["doc"] != names[0]:
            broken.append("first document")
        overlap = family[0]["end"] - family[1]["start"]
        if overlap < 1:
            broken.append("overlap")
        elif size - overlap >= 1 and any(hit["start"] % (size - overlap) for hit in hits):
            broken.append("grid")
        if max(count.values()) > 2:
            broken.append("three windows")
        run = {(names[0], index) for index in range(family[1]["start"], family[-1]["start"] + overlap)}
        if {key for key, seen in count.items() if seen == 2} != run:
            broken.append("sent twice")
    if not whole(budget["words"]):
        broken.append("room")
    if budget["fits"] != len(hits) - 1:
        broken.append("drops one")
    if words["merged"] > budget["words"]:
        broken.append("merged fit")
    line = 450 + budget["words"] * 9 + 0.5
    at = 450 + words["merged"] * 9 + 8
    if at - 2 < line < at + len(f"{words['merged']} words") * 10.5 * 0.62 + 2:
        broken.append("budget line")
    if words["sent"] > 42:
        broken.append("sent")
    doc, start, end, score = practice["extra"]
    if doc != names[0]:
        broken.append("practice document")
    if not (whole(start) and whole(end) and start >= 0 and end <= docs[names[0]]):
        broken.append("practice inside")
    if not hundredth(score):
        broken.append("practice score")
    gap = practice["maxGap"]
    if not (whole(gap) and gap >= 1):
        broken.append("gap")
    outer = practice["bridged"][0]
    inner = sorted((span for span in practice["plain"] if span[0] == outer[0] and span[1] >= outer[1] and span[2] <= outer[2]), key=lambda span: span[1])
    if len(inner) != 3:
        broken.append("three spans")
    if not any(span[1] == start and span[2] == end for span in inner):
        broken.append("own span")
    if any(inner[k][1] - inner[k - 1][2] != gap for k in range(1, len(inner))):
        broken.append("apart")
    return broken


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

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further sets of hits; their
        traces are the real functions' and every merged span, repeated word,
        fit and practice passage is confirmed again by marking words, each
        caption is written out, and every limit of the figure's model is held
        at its edge."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        stored = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        traces = [trace_of(data) for data in inputs]
        self.assertEqual(stored, traces)
        for data, trace in zip(inputs, traces):
            hits = [tuple(hit) for hit in data["hits"]]
            extra = tuple(data["practice"]["extra"])
            gap = data["practice"]["maxGap"]
            merged = [(span["doc"], span["start"], span["end"], span["score"]) for span in trace["merged"]]
            self.assertEqual(set(merged), merge_by_marking(hits), "the merged spans, against marking every word a hit covers")
            self.assertEqual(covered(merged), covered(hits), "every retrieved word is still sent")
            self.assertEqual(trace["words"]["merged"], len(covered(hits)), "and sent once")
            for hit in trace["hits"]:
                home = merged[hit["span"]]
                self.assertTrue(home[0] == hit["doc"] and home[1] <= hit["start"] and hit["end"] <= home[2])
            self.assertEqual(set(map(tuple, trace["practice"]["plain"])), merge_by_marking(hits + [extra]))
            self.assertEqual(set(map(tuple, trace["practice"]["bridged"])), merge_by_marking(hits + [extra], gap))
            size = hits[0][2] - hits[0][1]
            family = sorted((hit for hit in trace["hits"] if hit["span"] == 0), key=lambda hit: hit["start"])
            overlap = family[0]["end"] - family[1]["start"]
            self.assertTrue(all(end - start == size and start % (size - overlap) == 0 for _, start, end, _ in hits), "windows of one size on one grid")
            count = {}
            for doc, start, end, _ in hits:
                for index in range(start, end):
                    count[(doc, index)] = count.get((doc, index), 0) + 1
            self.assertEqual({key for key, seen in count.items() if seen == 2},
                             {(family[0]["doc"], index) for index in range(family[1]["start"], family[-1]["start"] + overlap)},
                             "the words in two windows are exactly the run the captions name")
            self.assertEqual(trace["words"]["sent"] - trace["words"]["different"], sum(seen - 1 for seen in count.values()))
            used = 0
            taken = []
            for _, start, end, _ in hits:
                taken.append(used + end - start <= data["budget"])
                used += (end - start) if taken[-1] else 0
            self.assertEqual(taken, [True] * (len(hits) - 1) + [False], "what shipped drops its last window and only that")
            self.assertTrue(trace["words"]["merged"] <= data["budget"])
            outer = trace["practice"]["bridged"][0]
            inner = sorted((span for span in trace["practice"]["plain"] if span[0] == outer[0] and outer[1] <= span[1] and span[2] <= outer[2]), key=lambda span: span[1])
            self.assertEqual([span[1] - inner[k][2] for k, span in enumerate(inner[1:])], [gap, gap], "three spans, each the gap apart")
            self.assertIn([extra[0], extra[1], extra[2], extra[3]], inner, "the practice's hit is one of them")
            self.assertEqual(limits_broken(trace), [])
        self.assertEqual([(trace["docs"], [hit["span"] for hit in trace["hits"]], [(span["doc"], span["start"], span["end"], span["score"]) for span in trace["merged"]],
                           trace["words"], trace["budget"], [span[:3] for span in trace["practice"]["bridged"]],
                           trace["practice"]["plainWords"], trace["practice"]["bridgedWords"]) for trace in traces],
                         [({"manual": 45, "memo": 11}, [0, 0, 1, 0, 0, 2], [("manual", 9, 24, 0.88), ("manual", 36, 42, 0.76), ("memo", 0, 6, 0.52)],
                           {"sent": 36, "different": 27, "merged": 27}, {"words": 34, "fits": 5}, [["manual", 9, 42], ["memo", 0, 6]], 33, 39),
                          ({"policy": 45, "notice": 12}, [0, 1, 0, 2], [("policy", 30, 45, 0.93), ("notice", 0, 10, 0.79), ("policy", 0, 10, 0.6)],
                           {"sent": 40, "different": 35, "merged": 35}, {"words": 35, "fits": 3}, [["policy", 0, 45], ["notice", 0, 10]], 45, 55)])
        self.assertEqual([captions(trace) for trace in traces], [[
            "2 documents, drawn as strips of words: the manual has 45 words and the memo has 11. They were cut into windows of 6 words that overlap by 3.",
            "A query retrieved 6 windows. 4 of them are neighbours in the manual: words 9 to 15, 12 to 18, 15 to 21 and 18 to 24.",
            "What shipped pasted all 6 windows into the prompt: 36 words. But words 12 to 20 of the manual are in two windows each, so 9 of the 36 were sent for the second time.",
            "Sort the windows by document and start. One that starts at or before the end of the span being built extends it. The 4 neighbours become words 9 to 24, with their best score, 0.88.",
            "3 passages are cut from the documents, each once: 27 words, and none repeated.",
            "With room for 34 words, what shipped fits 5 of its 6 windows and drops the one from the memo. The merged passages fit, all 27 words of them.",
            "Practice variation: with one more hit, words 27 to 33, three manual spans lie only 3 words apart. Bridging gaps of up to 3 words makes them one passage from 9 to 42.",
        ], [
            "2 documents, drawn as strips of words: the policy has 45 words and the notice has 12. They were cut into windows of 10 words that overlap by 5.",
            "A query retrieved 4 windows. 2 of them are neighbours in the policy: words 30 to 40 and 35 to 45.",
            "What shipped pasted all 4 windows into the prompt: 40 words. But words 35 to 39 of the policy are in two windows each, so 5 of the 40 were sent for the second time.",
            "Sort the windows by document and start. One that starts at or before the end of the span being built extends it. The 2 neighbours become words 30 to 45, with their best score, 0.93.",
            "3 passages are cut from the documents, each once: 35 words, and none repeated.",
            "With room for 35 words, what shipped fits 3 of its 4 windows and drops its last, words 0 to 10 of the policy. The merged passages fit, all 35 words of them.",
            "Practice variation: with one more hit, words 15 to 25, three policy spans lie only 5 words apart. Bridging gaps of up to 5 words makes them one passage from 0 to 45.",
        ]])
        self.assertEqual(captions(derive_trace())[5], "With room for 32 words, what shipped fits 4 of its 5 windows and drops the one from the guide. The merged passages fit, all 32 words of them.")
        self.assertEqual(limits_broken(derive_trace()), [], "the lesson's own hits fit as well")

        def filler(count):
            return " ".join(f"w{k}" for k in range(count))

        def broken_after(which, *changes):
            data = copy.deepcopy(inputs[which])
            for change in changes:
                change(data)
            return limits_broken(trace_of(data))

        def hit_to(k, value):
            def change(data):
                data["hits"][k] = list(value)
            return change

        def score_of(k, value):
            def change(data):
                data["hits"][k][3] = value
            return change

        def named(old, new):
            def change(data):
                data["docs"] = {(new if name == old else name): text for name, text in data["docs"].items()}
                for hit in data["hits"] + [data["practice"]["extra"]]:
                    hit[0] = new if hit[0] == old else hit[0]
            return change

        def worded(doc, count):
            def change(data):
                data["docs"][doc] = filler(count)
            return change

        def hits_are(*values):
            def change(data):
                data["hits"] = [list(value) for value in values]
            return change

        def budget(words):
            def change(data):
                data["budget"] = words
            return change

        def practice(extra=None, gap=None, score=None):
            def change(data):
                if extra is not None:
                    data["practice"]["extra"] = list(extra)
                if gap is not None:
                    data["practice"]["maxGap"] = gap
                if score is not None:
                    data["practice"]["extra"][3] = score
            return change

        def adding_doc(name, text):
            def change(data):
                data["docs"][name] = text
            return change

        def dropping_doc(name):
            def change(data):
                del data["docs"][name]
                data["hits"] = [hit for hit in data["hits"] if hit[0] != name]
            return change

        def adding_hit(value):
            def change(data):
                data["hits"].append(list(value))
            return change

        def popping_first(data):
            data["hits"].pop(0)

        second, third = 0, 1
        for changes, which, broken in [
            ((adding_doc("faq", "Two more words."),), second, ["documents"]),
            ((dropping_doc("memo"),), second, ["documents", "drops one"]),
            ((named("manual", "manual"),), second, []),
            ((named("manual", "manuals"),), second, ["name"]),
            ((named("memo", "Memo"),), second, ["name"]),
            ((named("memo", "memo2"),), second, ["name"]),
            ((worded("manual", 46),), second, ["first strip"]),
            ((worded("memo", 14),), second, []),
            ((worded("memo", 15),), second, ["second strip"]),
            ((adding_hit(("manual", 0, 6, 0.5)),), second, ["hits", "drops one", "budget line", "three spans"]),
            ((hit_to(5, ("memo", 0, 5, 0.52)),), second, ["size"]),
            ((hit_to(5, ("memo", 3, 9, 0.52)),), second, []),
            ((hit_to(5, ("memo", 6, 12, 0.52)),), second, ["inside"]),
            ((hit_to(5, ("memo", -3, 3, 0.52)),), second, ["inside"]),
            ((score_of(0, 1),), third, []),
            ((score_of(0, 1.01),), third, ["score"]),
            ((score_of(3, 0.01),), third, []),
            ((score_of(3, 0),), third, ["score"]),
            ((score_of(3, 0.605),), third, ["score"]),
            ((score_of(3, 0.75),), second, []),
            ((score_of(3, 0.76),), second, ["best first"]),
            ((hit_to(3, ("policy", 35, 45, 0.6)),), third, ["twin", "three windows", "sent twice", "three spans"]),
            ((hits_are(("policy", 0, 10, 0.95), ("policy", 35, 45, 0.93), ("notice", 0, 10, 0.79), ("policy", 30, 40, 0.71)),), third, ["neighbours", "crowd"]),
            ((hit_to(1, ("policy", 5, 15, 0.79)),), third, ["crowd", "sent twice", "budget line", "three spans", "own span"]),
            ((hits_are(("memo", 3, 9, 0.9), ("memo", 0, 6, 0.85), ("manual", 9, 15, 0.8), ("manual", 36, 42, 0.7)),), second,
             ["first document", "sent twice", "drops one", "three spans", "own span"]),
            ((hit_to(2, ("policy", 25, 35, 0.71)),), third, ["overlap", "merged fit", "three spans", "own span"]),
            ((hit_to(5, ("memo", 1, 7, 0.52)),), second, ["grid"]),
            ((hits_are(("policy", 2, 12, 0.93), ("notice", 0, 10, 0.79), ("policy", 0, 10, 0.71), ("policy", 4, 14, 0.6)),), third,
             ["three windows", "sent twice", "three spans", "apart"]),
            ((popping_first, budget(27)), second, ["sent twice"]),
            ((budget(34.5),), second, ["room"]),
            ((budget(35),), second, []),
            ((budget(36),), second, ["drops one"]),
            ((budget(29),), second, ["drops one", "budget line"]),
            ((budget(34),), third, ["merged fit"]),
            ((budget(33),), second, ["budget line"]),
            ((budget(36),), third, ["budget line"]),
            ((practice(extra=("memo", 0, 6, 0.58)),), second, ["practice document", "three spans", "own span"]),
            ((practice(extra=("manual", 40, 46, 0.58)),), second, ["practice inside", "three spans", "own span"]),
            ((practice(score=0.585),), second, ["practice score"]),
            ((practice(gap=0),), second, ["gap", "three spans", "own span"]),
            ((practice(gap=2.5),), second, ["gap", "three spans", "own span"]),
            ((practice(gap=2),), second, ["three spans", "own span"]),
            ((practice(extra=("manual", 0, 6, 0.58)),), second, ["three spans"]),
            ((hit_to(5, ("manual", 0, 6, 0.52)),), second, ["three spans"]),
            ((hit_to(5, ("manual", 0, 6, 0.52)), practice(extra=("manual", 9, 15, 0.58), gap=12)), second, ["own span", "apart"]),
            ((practice(gap=4),), second, ["apart"]),
        ]:
            self.assertEqual(broken_after(which, *changes), broken, (which, broken))
        with self.assertRaisesRegex(ValueError, "max_gap must not be negative"):
            broken_after(second, practice(gap=-1))
        with self.assertRaisesRegex(ValueError, "a span from 6 to 6 holds no words"):
            broken_after(second, hit_to(5, ("memo", 6, 6, 0.52)))
        # Made-up hits at the limits, as the figure's test draws them: the widest neighbours, the widest gap, and 42
        # words sent, the most the prompt's row has room for; and 48 words sent.
        wide = {"abcdef": filler(45), "ghijkl": filler(14)}
        for data, broken in [
            ({"docs": wide, "hits": [["abcdef", 24, 30, 0.9], ["abcdef", 15, 21, 0.8], ["ghijkl", 6, 12, 0.7], ["abcdef", 21, 27, 0.6], ["abcdef", 36, 42, 0.5], ["abcdef", 18, 24, 0.4]],
              "budget": 35, "practice": {"extra": ["abcdef", 31, 35, 0.55], "maxGap": 1}}, []),
            ({"docs": wide, "hits": [["abcdef", 3, 9, 0.9], ["abcdef", 36, 42, 0.8], ["ghijkl", 6, 12, 0.7], ["abcdef", 0, 6, 0.6]],
              "budget": 21, "practice": {"extra": ["abcdef", 20, 25, 0.5], "maxGap": 11}}, []),
            ({"docs": {"manual": inputs[0]["docs"]["manual"], "notice": inputs[1]["docs"]["notice"]},
              "hits": [["manual", 0, 7, 0.9], ["manual", 16, 23, 0.85], ["notice", 0, 7, 0.8], ["manual", 4, 11, 0.75], ["manual", 28, 35, 0.7], ["manual", 36, 43, 0.6]],
              "budget": 39, "practice": {"extra": ["manual", 12, 15, 0.5], "maxGap": 1}}, []),
            ({"docs": DOCS, "hits": [["faq", 0, 8, 0.9], ["faq", 4, 12, 0.85], ["faq", 8, 16, 0.8], ["faq", 24, 32, 0.75], ["faq", 36, 44, 0.7], ["guide", 0, 8, 0.6]],
              "budget": 40, "practice": {"extra": ["faq", 18, 22, 0.5], "maxGap": 2}}, ["sent"]),
        ]:
            self.assertEqual(limits_broken(trace_of(data)), broken, data["hits"][0])


if __name__ == "__main__":
    unittest.main()
