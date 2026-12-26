"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every capped list is compared
with one found another way, by taking the best chunks of every document first
and then the best of that pool (lesson_support.py). The seeded property checks
and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import json
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, capped_another_way, expected, filled_another_way, ids_of, run_alone, run_source_alone
from document_cap import practice_answer
from document_cap.solution import ANSWERS, CAP, K, SCORED, answering, by_score, cell, count, top_capped, top_shipped

SHIPPED = ["handbook#12", "handbook#13", "handbook#07", "refund-policy#2", "handbook#14"]
RULE = ["handbook#12", "handbook#13", "refund-policy#2", "billing-faq#4", "release-notes#5"]


def chunk(name, document, score):
    return {"id": name, "document": document, "score": score}


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_chunks_seven_of_them_from_one_handbook(self):
        self.assertEqual(len(SCORED), 12)
        self.assertEqual({name: count(SCORED, name) for name in ("handbook", "refund-policy", "billing-faq", "release-notes")},
                         {"handbook": 7, "refund-policy": 2, "billing-faq": 2, "release-notes": 1})
        scores = [each["score"] for each in SCORED]
        self.assertEqual(scores, sorted(scores, reverse=True), "written from the best score down")
        self.assertEqual(len(set(scores)), 12)
        self.assertTrue(all(each["id"].startswith(each["document"] + "#") for each in SCORED))
        self.assertEqual([K, CAP, ANSWERS], [5, 2, ["refund-policy#2", "billing-faq#4"]])
        self.assertEqual([ids_of(SCORED).index(name) + 1 for name in ANSWERS], [4, 7], "the answering chunks stand fourth and seventh by score")

    def test_get_gives_a_count_that_may_not_be_there_and_zip_walks_two_lists(self):
        taken = {}
        self.assertEqual(taken.get("handbook", 0), 0, "get gives the second value for a key that is not there")
        taken["handbook"] = taken.get("handbook", 0) + 1
        self.assertEqual(taken, {"handbook": 1})
        self.assertEqual(list(zip(["a", "b"], [1, 2])), [("a", 1), ("b", 2)])
        self.assertEqual(sorted([("b", 0.8), ("a", 0.8), ("c", 0.9)], key=lambda pair: (-pair[1], pair[0])), [("c", 0.9), ("a", 0.8), ("b", 0.8)])
        self.assertEqual([1, 2, 3][:2], [1, 2])
        self.assertEqual(["answers" if name in ANSWERS else "" for name in ("billing-faq#4", "handbook#12")], ["answers", ""])
        seen = []
        for number in range(5):
            if number == 1:
                continue
            if number == 3:
                break
            seen.append(number)
        self.assertEqual(seen, [0, 2], "continue goes on with the next one, and break ends the loop")

    def test_by_score_puts_the_best_first_and_equal_scores_by_id(self):
        self.assertEqual(ids_of(by_score(SCORED)), ids_of(SCORED))
        mixed = list(SCORED)
        random.Random(60).shuffle(mixed)
        self.assertEqual(ids_of(by_score(mixed)), ids_of(SCORED), "whatever the order they come in")
        equal = [chunk("b#1", "b", 0.7), chunk("a#2", "a", 0.7), chunk("a#1", "a", 0.7), chunk("c#1", "c", 0.9)]
        self.assertEqual(ids_of(by_score(equal)), ["c#1", "a#1", "a#2", "b#1"])
        self.assertEqual(by_score([]), [])

    def test_what_shipped_takes_the_best_scores_whatever_they_come_from(self):
        self.assertEqual(ids_of(top_shipped(SCORED, K)), SHIPPED)
        self.assertEqual(count(top_shipped(SCORED, K), "handbook"), 4)
        self.assertEqual(ids_of(top_shipped(SCORED, 3)), SHIPPED[:3], "three places: the handbook alone")
        self.assertEqual(len(top_shipped(SCORED, 50)), 12)
        self.assertEqual(top_shipped(SCORED, 0), [])

    def test_the_rule_passes_over_a_chunk_whose_document_has_its_share(self):
        self.assertEqual(ids_of(top_capped(SCORED, K, CAP)), RULE)
        for cap in range(1, 8):
            chosen = top_capped(SCORED, K, cap)
            for name in ("handbook", "refund-policy", "billing-faq", "release-notes"):
                self.assertLessEqual(count(chosen, name), cap, (cap, name))
        self.assertEqual(ids_of(top_capped(SCORED, K, 4)), SHIPPED, "a cap that the best five do not reach changes nothing")
        self.assertEqual(ids_of(top_capped(SCORED, K, 3)), ["handbook#12", "handbook#13", "handbook#07", "refund-policy#2", "billing-faq#4"])
        self.assertEqual(ids_of(top_capped(SCORED, K, 1)), ["handbook#12", "refund-policy#2", "billing-faq#4", "release-notes#5"],
                         "one chunk for a document: four documents, and one place stays empty, which is the practice variation")
        self.assertEqual(ids_of(top_capped(SCORED, 3, CAP)), ["handbook#12", "handbook#13", "refund-policy#2"])
        self.assertEqual([top_capped(SCORED, 0, CAP), top_capped(SCORED, K, 0), top_capped([], K, CAP)], [[], [], []])
        self.assertEqual(top_capped(SCORED, K, -1), [], "a cap below nothing lets nothing in: it does not turn the cap off")

    def test_every_capped_list_is_the_best_of_each_documents_best(self):
        for k in range(0, 14):
            for cap in range(1, 9):
                self.assertEqual(ids_of(top_capped(SCORED, k, cap)), capped_another_way(SCORED, k, cap), (k, cap))
        mixed = list(SCORED)
        random.Random(61).shuffle(mixed)
        self.assertEqual(ids_of(top_capped(mixed, K, CAP)), RULE, "the order in which the chunks come does not matter")

    def test_count_and_answering(self):
        self.assertEqual([count(SCORED, "handbook"), count(SCORED, "release-notes"), count(SCORED, "nothing"), count([], "handbook")], [7, 1, 0, 0])
        self.assertEqual([answering(SCORED, ANSWERS), answering(SCORED[:4], ANSWERS), answering(SCORED[:3], ANSWERS), answering(SCORED, [])], [2, 1, 0, 0])

    def test_the_two_ways_on_the_twelve_chunks(self):
        old, new = top_shipped(SCORED, K), top_capped(SCORED, K, CAP)
        self.assertEqual([count(old, "handbook"), answering(old, ANSWERS)], [4, 1])
        self.assertEqual([count(new, "handbook"), answering(new, ANSWERS)], [2, 2])
        self.assertEqual([name for name in ids_of(old) if name not in ids_of(new)], ["handbook#07", "handbook#14"], "two chunks of the handbook make room")
        self.assertEqual([name for name in ids_of(new) if name not in ids_of(old)], ["billing-faq#4", "release-notes#5"])
        self.assertEqual([round(sum(each["score"] for each in old), 2), round(sum(each["score"] for each in new), 2)], [3.94, 3.78], "the rule gives up some score for the spread")
        self.assertEqual(len({each["document"] for each in new}), 4, "every document has a place")

    def test_cell_writes_a_chunk_with_its_score_and_a_mark_when_it_answers(self):
        self.assertEqual(cell(SCORED[0], ANSWERS), "handbook#12      0.82         ")
        self.assertEqual(cell(SCORED[3], ANSWERS), "refund-policy#2  0.77  answers")
        self.assertEqual(len(cell(SCORED[0], ANSWERS)), len(cell(SCORED[3], ANSWERS)), "every cell is as wide as the next, so two of them stand in columns")

    def test_equal_scores_are_taken_in_order_of_id_under_the_cap(self):
        equal = [chunk("a#2", "a", 0.7), chunk("b#1", "b", 0.7), chunk("a#1", "a", 0.7), chunk("a#3", "a", 0.7), chunk("c#1", "c", 0.6)]
        self.assertEqual(ids_of(top_capped(equal, 3, 1)), ["a#1", "b#1", "c#1"])
        self.assertEqual(ids_of(top_capped(equal, 3, 2)), ["a#1", "a#2", "b#1"])
        self.assertEqual(ids_of(top_shipped(equal, 3)), ["a#1", "a#2", "a#3"])

    def test_inputs_are_not_modified_and_the_chunks_themselves_are_handed_on(self):
        before = copy.deepcopy(SCORED)
        old, new = top_shipped(SCORED, K), top_capped(SCORED, K, CAP)
        self.assertEqual(SCORED, before)
        self.assertIs(old[0], SCORED[0])
        self.assertIs(new[4], SCORED[8])
        self.assertIsNot(top_capped(SCORED, K, CAP), new)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its top_capped replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def top_capped(scored, k, cap):")
        end = starter.index("def ids(chunks):")
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def version(self, last_line, test="taken.get(document, 0) < cap"):
        return ('def top_capped(scored, k, cap):\n    chosen = []\n    passed = []\n    taken = {}\n    for chunk in by_score(scored):\n'
                '        document = chunk["document"]\n        if len(chosen) < k and ' + test + ':\n'
                '            taken[document] = taken.get(document, 0) + 1\n            chosen.append(chunk)\n        else:\n            passed.append(chunk)\n'
                '    free = k - len(chosen)\n    return ' + last_line)

    COUNT = "NOT OK: with at most 1 chunk from a document the four documents fill 4 of the 5 places, and the best chunk that was passed over takes the fifth; got "
    WHICH = "NOT OK: the place that is left goes to handbook#13, the best chunk that was passed over, and the five stand in order of score; got "
    NOTHING = "NOT OK: with at most 2 from a document no place is left free, so nothing is filled in; got "

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), self.COUNT + "4 chunks\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_the_answer_as_built_here_passes_the_checks(self):
        result = run_source_alone(self.edited_starter(self.version("by_score(chosen + passed[:free])")))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_starter_check_catches_a_version_that_adds_everything_that_was_passed_over(self):
        self.assertEqual(self.first_line_of(self.version("by_score(chosen + passed)")), self.COUNT + "12 chunks")

    def test_starter_check_catches_a_version_that_fills_in_the_worst_of_them(self):
        self.assertEqual(self.first_line_of(self.version("by_score(chosen + passed[len(passed) - free:])")),
                         self.WHICH + "handbook#12 refund-policy#2 billing-faq#4 release-notes#5 billing-faq#1")

    def test_starter_check_catches_a_version_that_leaves_the_filled_chunk_at_the_end(self):
        self.assertEqual(self.first_line_of(self.version("chosen + passed[:free]")),
                         self.WHICH + "handbook#12 refund-policy#2 billing-faq#4 release-notes#5 handbook#13")

    def test_starter_check_catches_a_version_whose_cap_is_one_too_high(self):
        self.assertEqual(self.first_line_of(self.version("by_score(chosen + passed[:free])", test="taken.get(document, 0) <= cap")),
                         self.NOTHING + "handbook#12 handbook#13 handbook#07 refund-policy#2 billing-faq#4", "with a cap of 1 it lets two in, which is what the fill would give anyway")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def top_capped(scored, k, cap):
    chosen = top_capped_shipped(scored, k, cap)
    for chunk in by_score(scored):
        if len(chosen) == k:
            break
        if chunk not in chosen:
            chosen.append(chunk)
    return by_score(chosen)'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_fills_the_places_that_the_cap_leaves_free(self):
        filled, strict = practice_answer.top_capped, practice_answer.top_capped_shipped
        self.assertEqual([practice_answer.SCORED, practice_answer.K, practice_answer.ANSWERS], [SCORED, K, ANSWERS], "the practice has the chunks of the worked example")
        self.assertEqual(ids_of(filled(SCORED, K, 1)), ["handbook#12", "handbook#13", "refund-policy#2", "billing-faq#4", "release-notes#5"])
        self.assertEqual(ids_of(strict(SCORED, K, 1)), ["handbook#12", "refund-policy#2", "billing-faq#4", "release-notes#5"])
        self.assertEqual(ids_of(filled(SCORED, 7, 1)), ["handbook#12", "handbook#13", "handbook#07", "refund-policy#2", "handbook#14", "billing-faq#4", "release-notes#5"],
                         "seven places and four documents: the three best chunks that were passed over fill up")
        for k in range(0, 14):
            for cap in range(0, 9):
                got = ids_of(filled(SCORED, k, cap))
                self.assertEqual(got, filled_another_way(SCORED, k, cap), (k, cap))
                self.assertEqual(len(got), min(k, len(SCORED)), "the context is full whenever there are chunks enough")
                self.assertEqual(ids_of(strict(SCORED, k, cap)), ids_of(top_capped(SCORED, k, cap)), "the practice file carries the worked function unchanged")
                if len(strict(SCORED, k, cap)) == k:
                    self.assertEqual(got, ids_of(strict(SCORED, k, cap)), "when the cap leaves no place free, nothing is filled in")
        self.assertEqual(ids_of(filled(SCORED, K, 0)), ids_of(top_shipped(SCORED, K)), "a cap of nothing fills every place from what was passed over: the best five")
        self.assertEqual(practice_answer.ids(SCORED[:2]), "handbook#12 handbook#13")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def top_capped(scored, k, cap):"))
        self.assertEqual(segment(answer, "def ids(chunks):"), segment(starter, "def ids(chunks):"))
        self.assertEqual(segment(starter, "ANSWERS = [", "def top_capped_shipped("), segment(text, "ANSWERS = [", "def top_shipped("), "the practice has the chunks and by_score of the worked example")
        body = segment(text, "    chosen = []\n    taken = {}", "def count(chunks, document):")
        self.assertEqual(starter.count(body.rstrip("\n")), 2, "the worked function is in the starter twice: as top_capped_shipped, and as the place to start from")


def derive_trace():
    """Everything the animation shows, from the real functions: the twelve
    chunks in order of score with what each way does with them, the two
    contexts with their counts, and the practice variation."""
    old, new = top_shipped(SCORED, K), top_capped(SCORED, K, CAP)
    last = ids_of(by_score(SCORED)).index(ids_of(new)[-1])
    rows = []
    for place, each in enumerate(by_score(SCORED)):
        rows.append({"id": each["id"], "document": each["document"], "score": each["score"], "answers": each["id"] in ANSWERS,
                     "shipped": each in old, "rule": each in new, "passed": each not in new and place < last})
    strict = practice_answer.top_capped_shipped(SCORED, K, 1)
    filled = practice_answer.top_capped(SCORED, K, 1)
    return {
        "k": K,
        "cap": CAP,
        "chunks": rows,
        "shipped": {"ids": ids_of(old), "handbook": count(old, "handbook"), "answering": answering(old, ANSWERS)},
        "rule": {"ids": ids_of(new), "handbook": count(new, "handbook"), "answering": answering(new, ANSWERS)},
        "answers": len(ANSWERS),
        "practice": {"strict": len(strict), "filled": [name for name in ids_of(filled) if name not in ids_of(strict)], "ids": ids_of(filled)},
    }


class AnimationFixtures(unittest.TestCase):
    def test_chunks_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "chunks.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"k": K, "cap": CAP, "answers": ANSWERS, "scored": SCORED})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
