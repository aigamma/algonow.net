"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every listing in reading order
is compared with one made another way, with a group for each document
(lesson_support.py). The measurement of what shipped on seeded questions lives
beside this file in test_measurements.py."""
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, out_of_order, reading_order_another_way, run_alone, run_source_alone
from reading_order import practice_answer, starter
from reading_order.solution import CHUNKS, K, QUESTION, by_score, in_reading_order, places

SHIPPED = by_score(CHUNKS, K)
RULED = in_reading_order(SHIPPED)
SHORT = lambda listing: [(chunk[0], chunk[1]) for chunk in listing]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_seven_chunks_of_three_documents(self):
        self.assertEqual([QUESTION, K, SHORT(CHUNKS), [chunk[2] for chunk in CHUNKS], len({chunk[2] for chunk in CHUNKS}), [len(chunk) for chunk in CHUNKS]],
                         ["how do I move my data to another workspace", 4, [("guide", 1), ("guide", 2), ("guide", 3), ("guide", 4), ("faq", 1), ("faq", 2), ("pricing", 1)], [0.84, 0.41, 0.79, 0.88, 0.35, 0.8, 0.22], 7, [4] * 7])
        self.assertEqual([CHUNKS[3][3], CHUNKS[0][3], max(len(chunk[3]) for chunk in CHUNKS)], ["delete the data of the old workspace", "export the data of the old workspace", 43], "the chunk with the highest score is the last step of the guide")

    def test_a_pair_as_a_sort_key_orders_by_its_first_item_and_then_by_its_second(self):
        self.assertEqual([sorted([(1, 3), (0, 9), (1, 1)]), (0, 9) < (1, 1), (1, 1) < (1, 3), sorted(["b", "a", "c"], key=lambda letter: -ord(letter)), sorted([("x", 2), ("y", 1), ("z", 2)], key=lambda pair: -pair[1])],
                         [[(0, 9), (1, 1), (1, 3)], True, True, ["c", "b", "a"], [("x", 2), ("z", 2), ("y", 1)]], "pairs are compared by their first items, and by their second items only when the first are equal; equal keys keep their order")
        seen = []
        for place, word in enumerate(["first", "second"]):
            seen.append((place, word))
        numbers = [3, 1, 2]
        self.assertEqual([seen, sorted(numbers), numbers, numbers[:2], numbers[:9], {}.get("guide"), "guide" not in {"faq": 0}, f"{'faq':<6}{2:<3}{0.8:<6.2f}|"],
                         [[(0, "first"), (1, "second")], [1, 2, 3], [3, 1, 2], [3, 1], [3, 1, 2], None, True, "faq   2  0.80  |"], "enumerate counts from 0, sorted gives a new list and leaves the old one, and a slice past the end is the whole list")

    def test_what_shipped_lists_the_best_chunks_best_first(self):
        self.assertEqual([SHORT(SHIPPED), [chunk[2] for chunk in SHIPPED]], [[("guide", 4), ("guide", 1), ("faq", 2), ("guide", 3)], [0.88, 0.84, 0.8, 0.79]])
        self.assertEqual([by_score(CHUNKS, 0), len(by_score(CHUNKS, 7)), len(by_score(CHUNKS, 20)), SHORT(by_score(CHUNKS, 1)), SHORT(by_score([("b", 1, 0.5, ""), ("a", 1, 0.5, ""), ("c", 1, 0.9, "")], 3))],
                         [[], 7, 7, [("guide", 4)], [("c", 1), ("b", 1), ("a", 1)]], "chunks with the same score keep the order in which they came, whatever their names")
        for k in range(8):
            scores = [chunk[2] for chunk in by_score(CHUNKS, k)]
            self.assertEqual(scores, sorted((chunk[2] for chunk in CHUNKS), reverse=True)[:k])

    def test_in_reading_order_puts_the_chunks_of_a_document_in_the_order_of_their_places(self):
        self.assertEqual([SHORT(RULED), [chunk[2] for chunk in RULED]], [[("guide", 1), ("guide", 3), ("guide", 4), ("faq", 2)], [0.84, 0.79, 0.88, 0.8]])
        for k in range(8):
            chosen = by_score(CHUNKS, k)
            self.assertEqual(in_reading_order(chosen), reading_order_another_way(chosen), k)

    def test_the_document_of_the_best_chunk_comes_first_and_the_others_follow_in_the_order_of_their_best_chunk(self):
        chosen = [("b", 2, 0.9, ""), ("a", 5, 0.8, ""), ("b", 1, 0.7, ""), ("c", 1, 0.6, ""), ("a", 2, 0.5, "")]
        self.assertEqual([SHORT(in_reading_order(chosen)), SHORT(in_reading_order(list(reversed(chosen))))], [[("b", 1), ("b", 2), ("a", 2), ("a", 5), ("c", 1)], [("a", 2), ("a", 5), ("c", 1), ("b", 1), ("b", 2)]],
                         "the documents stand in the order in which each first appears in the list, which is the order of their best chunks")
        self.assertEqual([RULED[0][0], SHIPPED[0][0], in_reading_order(chosen) == reading_order_another_way(chosen)], ["guide", "guide", True])

    def test_the_rule_shows_the_same_chunks_and_changes_only_their_order(self):
        self.assertEqual([sorted(RULED) == sorted(SHIPPED), RULED != SHIPPED, in_reading_order(RULED) == RULED, in_reading_order([]), in_reading_order(SHIPPED[:1]) == SHIPPED[:1]], [True, True, True, [], True])
        one_each = [CHUNKS[5], CHUNKS[6], CHUNKS[0]]
        self.assertEqual(in_reading_order(one_each), one_each, "with one chunk of each document, the order of the scores is kept")

    def test_places_gives_the_places_of_one_document_in_the_order_of_a_listing(self):
        self.assertEqual([places(SHIPPED, "guide"), places(RULED, "guide"), places(SHIPPED, "faq"), places(SHIPPED, "pricing"), places([], "guide"), places(CHUNKS, "guide")], [[4, 1, 3], [1, 3, 4], [2], [], [], [1, 2, 3, 4]])

    def test_as_shipped_the_last_step_of_the_guide_comes_first(self):
        self.assertEqual([SHIPPED[0][3], RULED.index(SHIPPED[0]), out_of_order(SHIPPED), out_of_order(RULED), [chunk[0] for chunk in SHIPPED], [chunk[0] for chunk in RULED]],
                         ["delete the data of the old workspace", 2, 2, 0, ["guide", "guide", "faq", "guide"], ["guide", "guide", "guide", "faq"]],
                         "as shipped two pairs of steps stand the wrong way round, and a chunk of the questions page stands between two steps of the guide")

    def test_the_listings_in_the_output_are_the_ones_made_another_way(self):
        lines = expected("expected-output.txt").splitlines()
        self.assertEqual([lines[0], lines[2], lines[8], len(lines), lines[-1]], ["4 of 7 chunks chosen by score for: how do I move my data to another workspace", "as shipped, best first", "by the rule, in reading order", 18, "OK"])
        best = sorted(CHUNKS, key=lambda chunk: chunk[2], reverse=True)[:4]
        for rows, listing in ((lines[3:7], best), (lines[9:13], reading_order_another_way(best))):
            self.assertEqual(rows, [f"  {document:<6}{place:<3}{score:<6.2f}{text}" for document, place, score, text in listing])
        self.assertEqual(lines[14:16], ["as shipped: the steps of the guide are read in the order [4, 1, 3]", "by the rule: the steps of the guide are read in the order [1, 3, 4]"])

    def test_the_rule_has_its_limits(self):
        self.assertEqual([RULED.index(SHIPPED[0]), places(RULED, "guide"), CHUNKS[1] in RULED], [2, [1, 3, 4], False], "the best chunk is no longer first, and step 2 of the guide was not chosen, so it stays missing and nothing says so")
        same_place = [("a", 1, 0.9, "new"), ("a", 1, 0.8, "old")]
        self.assertEqual(in_reading_order(same_place), same_place, "two chunks with the same place keep the order of their scores")
        self.assertEqual(SHORT(in_reading_order([("a", 2, 0.9, ""), ("b", 1, 0.8, ""), ("a", 1, 0.1, "")])), [("a", 1), ("a", 2), ("b", 1)], "a weak chunk of the first document stands before a strong chunk of the second")

    def test_inputs_are_not_modified(self):
        before = list(CHUNKS)
        chosen = by_score(CHUNKS, K)
        copy = list(chosen)
        in_reading_order(chosen)
        places(chosen, "guide")
        self.assertEqual([CHUNKS, chosen, len(before)], [before, copy, 7])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its with_gaps replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def with_gaps(listing):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: place 2 is missing between places 1 and 3: GAP stands there; got ['first', 'third']\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual(starter.with_gaps(starter.LISTING), [chunk[2] for chunk in starter.LISTING], "as shipped the texts follow each other, and nothing says that a step is missing")

    def test_starter_check_catches_a_version_that_marks_the_gap_after_the_later_chunk(self):
        body = '''def with_gaps(listing):
    lines = []
    before = None
    for document, place, text in listing:
        lines.append(text)
        if before is not None and before[0] == document and place > before[1] + 1:
            lines.append(GAP)
        before = (document, place)
    return lines'''
        self.assertEqual(self.first_line_of(body), "NOT OK: place 2 is missing between places 1 and 3: GAP stands there; got ['first', 'third', '[a part of this document is left out here]']")

    def test_starter_check_catches_a_version_that_marks_a_gap_between_any_two_chunks_of_a_document(self):
        body = '''def with_gaps(listing):
    lines = []
    before = None
    for document, place, text in listing:
        if before == document:
            lines.append(GAP)
        lines.append(text)
        before = document
    return lines'''
        self.assertEqual(self.first_line_of(body), "NOT OK: place 4 follows place 3, so nothing is missing; got ['third', '[a part of this document is left out here]', 'fourth']")

    def test_starter_check_catches_a_version_that_compares_the_places_and_forgets_the_document(self):
        body = '''def with_gaps(listing):
    lines = []
    before = None
    for document, place, text in listing:
        if before is not None and place > before + 1:
            lines.append(GAP)
        lines.append(text)
        before = place
    return lines'''
        self.assertEqual(self.first_line_of(body), "NOT OK: another document begins, so nothing is missing there; got ['fourth', '[a part of this document is left out here]', 'sixth']")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def with_gaps(listing):
    lines = []
    for number in range(len(listing)):
        document, place, text = listing[number]
        if number > 0:
            document_before, place_before, text_before = listing[number - 1]
            if document_before == document and place - place_before > 1:
                lines.append(GAP)
        lines.append(text)
    return lines'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_marks_a_gap_only_between_two_chunks_of_one_document_with_a_place_missing(self):
        gaps, GAP = practice_answer.with_gaps, practice_answer.GAP
        self.assertEqual(gaps(practice_answer.LISTING), ["export the data of the old workspace", GAP, "import the file into the new workspace", "delete the data of the old workspace", "moving data does not move the members"])
        self.assertEqual([gaps([]), gaps([("guide", 2, "second")]), gaps([("guide", 1, "a"), ("guide", 5, "e"), ("guide", 6, "f"), ("guide", 8, "h")]), gaps([("guide", 4, "d"), ("faq", 6, "f"), ("faq", 8, "h")]), gaps([("guide", 1, "a"), ("guide", 2, "b")])],
                         [[], ["second"], ["a", GAP, "e", "f", GAP, "h"], ["d", "f", GAP, "h"], ["a", "b"]],
                         "three places that are missing make one GAP; a document that begins at place 2 gets none in front, because only what lies between two shown chunks is marked")
        for listing in ([("a", 1, "x"), ("a", 3, "y"), ("b", 1, "z"), ("b", 2, "w"), ("b", 9, "v")], practice_answer.LISTING):
            want = []
            for number, (document, place, text) in enumerate(listing):
                if number and listing[number - 1][0] == document and place - listing[number - 1][1] > 1:
                    want.append(GAP)
                want.append(text)
            self.assertEqual(gaps(listing), want)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def with_gaps(listing):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertIn("    for document, place, text in listing:\n        lines.append(text)\n    return lines\n", source)
        self.assertEqual([practice_answer.LISTING, starter.LISTING, practice_answer.GAP], [[(document, place, text) for document, place, score, text in RULED]] * 2 + ["[a part of this document is left out here]"],
                         "the practice has the four chosen chunks of the worked example, in reading order")


def derive_trace():
    """Everything the animation shows, from the real functions: the seven
    chunks, the four that are chosen as shipped, the same four by the rule,
    the places of the steps of the first document in both, and the practice
    variation."""
    document = SHIPPED[0][0]
    return {"question": QUESTION, "k": K, "chunks": [list(chunk) for chunk in CHUNKS], "shipped": [list(chunk) for chunk in SHIPPED], "ruled": [list(chunk) for chunk in RULED],
            "document": document, "stepsShipped": places(SHIPPED, document), "stepsRuled": places(RULED, document),
            "practice": {"lines": practice_answer.with_gaps(practice_answer.LISTING), "gaps": practice_answer.with_gaps(practice_answer.LISTING).count(practice_answer.GAP), "shipped": starter.with_gaps(starter.LISTING)}}


class AnimationFixtures(unittest.TestCase):
    def test_chunks_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "chunks.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"question": QUESTION, "chunks": [list(chunk) for chunk in CHUNKS], "k": K, "practice": {"listing": [list(chunk) for chunk in practice_answer.LISTING], "gap": practice_answer.GAP}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([[chunk[:2] for chunk in trace["shipped"]], [chunk[:2] for chunk in trace["ruled"]], trace["document"], trace["stepsShipped"], trace["stepsRuled"], trace["practice"]["gaps"], len(trace["practice"]["lines"]), len(trace["practice"]["shipped"])],
                         [[["guide", 4], ["guide", 1], ["faq", 2], ["guide", 3]], [["guide", 1], ["guide", 3], ["guide", 4], ["faq", 2]], "guide", [4, 1, 3], [1, 3, 4], 1, 5, 4])


if __name__ == "__main__":
    unittest.main()
