"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every capped list is compared
with one found another way, by taking the best chunks of every document first
and then the best of that pool (lesson_support.py). The last pin the page's
animation, its further inputs and the limits of what it can draw. The seeded
property checks and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import json
import math
import random
import re
import unittest
from decimal import ROUND_HALF_UP, Decimal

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


def derive_trace(data=None):
    """Everything the animation shows, from the real functions: the twelve
    chunks in order of score with what each way does with them, the two
    contexts with their counts, and the practice variation. Of the lesson's
    own chunks, or of any input of the same fields, whose k, cap, answers
    and chunks the real functions are given in place of the lesson's."""
    if data is None:
        k, cap, answers, scored = K, CAP, ANSWERS, SCORED
    else:
        # JSON may write the 5 and the 2 as 5.0 and 2.0, which JavaScript reads as 5 and 2.
        k, cap, answers, scored = int(data["k"]), int(data["cap"]), data["answers"], data["scored"]
    old, new = top_shipped(scored, k), top_capped(scored, k, cap)
    last = ids_of(by_score(scored)).index(ids_of(new)[-1])
    rows = []
    for place, each in enumerate(by_score(scored)):
        rows.append({"id": each["id"], "document": each["document"], "score": each["score"], "answers": each["id"] in answers,
                     "shipped": each in old, "rule": each in new, "passed": each not in new and place < last})
    strict = practice_answer.top_capped_shipped(scored, k, 1)
    filled = practice_answer.top_capped(scored, k, 1)
    return {
        "k": k,
        "cap": cap,
        "chunks": rows,
        "shipped": {"ids": ids_of(old), "handbook": count(old, "handbook"), "answering": answering(old, answers)},
        "rule": {"ids": ids_of(new), "handbook": count(new, "handbook"), "answering": answering(new, answers)},
        "answers": len(answers),
        "practice": {"strict": len(strict), "filled": [name for name in ids_of(filled) if name not in ids_of(strict)], "ids": ids_of(filled)},
    }


# The limits of the figure (documentCapModel.js), mirrored in its order: the model refuses, with the first limit an input
# breaks, any chunks whose two contexts it cannot tell truthfully or whose picture it cannot hold.
PREFIX = "these chunks cannot be drawn truthfully: "
FIELDS = ["k", "cap", "answers", "scored"]
CHUNK_FIELDS = ["id", "document", "score"]
COUNT = 12          # the title counts twelve chunks
PLACES = 5          # and five places in the context
CAP_DRAWN = 2       # with a cap of 1 four documents fill four places; with 3 or more one handbook chunk at most stays out
DOCUMENTS = ["handbook", "refund-policy", "billing-faq", "release-notes"]
LONGEST = 22        # an id of 22 characters, written from 56 px, ends at 194.6, short of the bar at 196
SCORES = [0.01, 0.93]   # a score of 0.93, written 8 px past its bar, ends at 415.2 px, short of the mark at 416
CHAR = 6.3          # a character of the 10.5 px text, 0.6 em, as the audits measure it
LIMITS = ["fields", "k", "cap", "scored", "chunk", "document", "id", "score", "repeated", "documents", "handbook", "answers", "shipped", "rule"]
DURATION = {"intro": 4.2, "answers": 4.0, "shipped": 4.4, "walk": 5.0, "result": 4.4, "cost": 4.2, "practice": 4.4}
FURTHER_CAPTIONS = [
    [
        "12 chunks in order of score. 8 of them are from one long handbook, which uses the words of nearly every question.",
        "2 chunks answer the question. They stand at places 3 and 10, in two other documents.",
        "As shipped the 5 best scores go into the context: 4 of them from the handbook, and 1 of the 2 chunks that answer.",
        "The rule walks down the list and passes over a chunk when its document already has 2 in the context: handbook#18, handbook#26, handbook#11, handbook#09, and handbook#22.",
        "The 5 places now go to 4 documents: 2 chunks from the handbook, and 2 of the 2 that answer.",
        "The price: handbook#18 at 0.80 and handbook#26 at 0.77 stay outside, for chunks at 0.69 and 0.67.",
        "Practice variation: with a cap of 1 the documents fill 4 of the 5 places. The change fills the last one with handbook#05, the best chunk that was passed over.",
    ],
    [
        "12 chunks in order of score. 6 of them are from one long handbook, which uses the words of nearly every question.",
        "2 chunks answer the question. They stand at places 5 and 8, in two other documents.",
        "As shipped the 5 best scores go into the context: 4 of them from the handbook, and 1 of the 2 chunks that answer.",
        "The rule walks down the list and passes over a chunk when its document already has 2 in the context: handbook#33, handbook#08, and billing-faq#5.",
        "The 5 places now go to 3 documents: 2 chunks from the handbook, and 2 of the 2 that answer.",
        "The price: handbook#33 at 0.83 and handbook#08 at 0.81 stay outside, for chunks at 0.75 and 0.70.",
        "Practice variation: with a cap of 1 the documents fill 4 of the 5 places. The change fills the last one with handbook#16, the best chunk that was passed over.",
    ],
]


def keyed(value, keys):
    """A mapping of exactly these keys, as JSON reads an object."""
    return isinstance(value, dict) and len(value) == len(keys) and all(key in value for key in keys)


def is_number(value):
    """A number as JavaScript reads one from JSON: an int or a float, and neither True nor False."""
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def js_round(value):
    """JavaScript's Math.round of a number that is not negative: the nearest integer, and of two as near, the greater."""
    low = math.floor(value)
    return low + 1 if value - low >= 0.5 else low


def is_id(name, document):
    """Its document's name, a # and a number, in at most 22 characters."""
    return (isinstance(name, str) and len(name) <= LONGEST and name.startswith(document + "#")
            and re.fullmatch(r"[0-9]+", name[len(document) + 1:]) is not None)


def is_score(score):
    """A number of two decimals from 0.01 to 0.93, which the figure writes as it is."""
    return is_number(score) and SCORES[0] <= score <= SCORES[1] and js_round(score * 100) / 100 == score


def home_of(scored, name):
    """The document of the chunk with this id, or None when no chunk has it."""
    return next((chunk["document"] for chunk in scored if chunk["id"] == name), None)


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, FIELDS):
        return "fields"
    k, cap, answers, scored = data["k"], data["cap"], data["answers"], data["scored"]
    if not (is_number(k) and k == PLACES):
        return "k"
    if not (is_number(cap) and cap == CAP_DRAWN):
        return "cap"
    if not (isinstance(scored, list) and len(scored) == COUNT):
        return "scored"
    if not all(keyed(chunk, CHUNK_FIELDS) for chunk in scored):
        return "chunk"
    if not all(isinstance(chunk["document"], str) and chunk["document"] in DOCUMENTS for chunk in scored):
        return "document"
    if not all(is_id(chunk["id"], chunk["document"]) for chunk in scored):
        return "id"
    if not all(is_score(chunk["score"]) for chunk in scored):
        return "score"
    if len({chunk["id"] for chunk in scored}) < COUNT:
        return "repeated"
    held = [count(scored, document) for document in DOCUMENTS]
    if 0 in held:
        return "documents"
    if not all(chunks < held[0] for chunks in held[1:]):
        return "handbook"
    homes = [home_of(scored, name) for name in answers] if isinstance(answers, list) else []
    if not (isinstance(answers, list) and len(answers) == 2 and all(home is not None and home != "handbook" for home in homes) and homes[0] != homes[1]):
        return "answers"
    best = top_shipped(scored, PLACES)
    if not (count(best, "handbook") == 4 and answering(best, answers) == 1):
        return "shipped"
    if answering(top_capped(scored, PLACES, CAP_DRAWN), answers) != 2:
        return "rule"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


def two(score):
    """A score with two decimals, as JavaScript's toFixed(2) writes it: of two as near, the greater."""
    return str(Decimal(score).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def and_of(words):
    """Words joined with commas, and with 'and' before the last, as the figure's caption joins them."""
    return "".join(words) if len(words) < 2 else ", ".join(words[:-1]) + ", and " + words[-1]


def captions_of(trace):
    """The figure's seven captions of a trace, with the seconds each is on show, as buildTimeline writes them."""
    chunks, k, cap, shipped, rule, practice, answers = (trace[key] for key in ("chunks", "k", "cap", "shipped", "rule", "practice", "answers"))
    handbook = sum(1 for chunk in chunks if chunk["document"] == "handbook")
    places = [str(place + 1) for place, chunk in enumerate(chunks) if chunk["answers"]]
    passed = [chunk["id"] for chunk in chunks if chunk["passed"]]
    out = [chunk for chunk in chunks if chunk["shipped"] and not chunk["rule"]]
    brought = [chunk for chunk in chunks if chunk["rule"] and not chunk["shipped"]]
    documents = len({chunk["document"] for chunk in chunks if chunk["rule"]})
    return [
        ("intro", DURATION["intro"], f"{len(chunks)} chunks in order of score. {handbook} of them are from one long handbook, which uses the words of nearly every question."),
        ("answers", DURATION["answers"], f"{answers} chunks answer the question. They stand at places {' and '.join(places)}, in two other documents."),
        ("shipped", DURATION["shipped"], f"As shipped the {k} best scores go into the context: {shipped['handbook']} of them from the handbook, and {shipped['answering']} of the {answers} chunks that answer."),
        ("walk", DURATION["walk"], f"The rule walks down the list and passes over a chunk when its document already has {cap} in the context: {and_of(passed)}."),
        ("result", DURATION["result"], f"The {k} places now go to {documents} documents: {rule['handbook']} chunks from the handbook, and {rule['answering']} of the {answers} that answer."),
        ("cost", DURATION["cost"], f"The price: {' and '.join(chunk['id'] + ' at ' + two(chunk['score']) for chunk in out)} stay outside, for chunks at {' and '.join(two(chunk['score']) for chunk in brought)}."),
        ("practice", DURATION["practice"], f"Practice variation: with a cap of 1 the documents fill {practice['strict']} of the {k} places. The change fills the last one with {' and '.join(practice['filled'])}, the best chunk that was passed over."),
    ]


def lines_of(trace):
    """The four lines under the list of the finished picture, as drawScene writes them."""
    chunks, k, shipped, rule, practice, answers = (trace[key] for key in ("chunks", "k", "shipped", "rule", "practice", "answers"))
    out = [two(chunk["score"]) for chunk in chunks if chunk["shipped"] and not chunk["rule"]]
    brought = [two(chunk["score"]) for chunk in chunks if chunk["rule"] and not chunk["shipped"]]
    return [
        f"as shipped: {shipped['handbook']} of {k} chunks are from the handbook, and {shipped['answering']} of the {answers} answering chunks is in the context",
        f"with the rule: {rule['handbook']} of {k} chunks are from the handbook, and {rule['answering']} of the {answers} answering chunks are in the context",
        f"the price: chunks at {' and '.join(out)} stay outside, for chunks at {' and '.join(brought)}",
        f"practice: with a cap of 1, {practice['strict']} of {k} places are filled; the change gives the last one to {' and '.join(practice['filled'])}",
    ]


GONE = "@gone@"
# Inputs at the edges of the limits: the same list, under the same names, as the node suite's. Each is the lesson's
# chunks, the bill's or the annual plan's with changes, a path and a value each (GONE takes the name away), or a whole
# input. Each is drawn (key None), or refused at the first limit it breaks.
LIMIT_CASES = json.loads(r"""[
  {"name": "an input without its answers", "base": "lesson", "changes": [[["answers"], "@gone@"]], "key": "fields"},
  {"name": "an input with a fifth field, the question", "base": "lesson", "changes": [[["question"], "why did my bill go up"]], "key": "fields"},
  {"name": "an input that is a list", "base": null, "input": [5, 2, ["refund-policy#2", "billing-faq#4"], [{"id": "handbook#12", "document": "handbook", "score": 0.82}, {"id": "handbook#13", "document": "handbook", "score": 0.8}, {"id": "handbook#07", "document": "handbook", "score": 0.79}, {"id": "refund-policy#2", "document": "refund-policy", "score": 0.77}, {"id": "handbook#14", "document": "handbook", "score": 0.76}, {"id": "handbook#03", "document": "handbook", "score": 0.74}, {"id": "billing-faq#4", "document": "billing-faq", "score": 0.73}, {"id": "handbook#21", "document": "handbook", "score": 0.71}, {"id": "release-notes#5", "document": "release-notes", "score": 0.66}, {"id": "refund-policy#1", "document": "refund-policy", "score": 0.64}, {"id": "handbook#02", "document": "handbook", "score": 0.61}, {"id": "billing-faq#1", "document": "billing-faq", "score": 0.58}]], "key": "fields"},
  {"name": "an input that is null", "base": null, "input": null, "key": "fields"},
  {"name": "an input with a fifth field named __proto__", "base": null, "input": {"k": 5, "cap": 2, "answers": ["refund-policy#2", "billing-faq#4"], "scored": [{"id": "handbook#12", "document": "handbook", "score": 0.82}, {"id": "handbook#13", "document": "handbook", "score": 0.8}, {"id": "handbook#07", "document": "handbook", "score": 0.79}, {"id": "refund-policy#2", "document": "refund-policy", "score": 0.77}, {"id": "handbook#14", "document": "handbook", "score": 0.76}, {"id": "handbook#03", "document": "handbook", "score": 0.74}, {"id": "billing-faq#4", "document": "billing-faq", "score": 0.73}, {"id": "handbook#21", "document": "handbook", "score": 0.71}, {"id": "release-notes#5", "document": "release-notes", "score": 0.66}, {"id": "refund-policy#1", "document": "refund-policy", "score": 0.64}, {"id": "handbook#02", "document": "handbook", "score": 0.61}, {"id": "billing-faq#1", "document": "billing-faq", "score": 0.58}], "__proto__": {}}, "key": "fields"},
  {"name": "an input whose fields come in another order", "base": null, "input": {"scored": [{"id": "handbook#12", "document": "handbook", "score": 0.82}, {"id": "handbook#13", "document": "handbook", "score": 0.8}, {"id": "handbook#07", "document": "handbook", "score": 0.79}, {"id": "refund-policy#2", "document": "refund-policy", "score": 0.77}, {"id": "handbook#14", "document": "handbook", "score": 0.76}, {"id": "handbook#03", "document": "handbook", "score": 0.74}, {"id": "billing-faq#4", "document": "billing-faq", "score": 0.73}, {"id": "handbook#21", "document": "handbook", "score": 0.71}, {"id": "release-notes#5", "document": "release-notes", "score": 0.66}, {"id": "refund-policy#1", "document": "refund-policy", "score": 0.64}, {"id": "handbook#02", "document": "handbook", "score": 0.61}, {"id": "billing-faq#1", "document": "billing-faq", "score": 0.58}], "answers": ["refund-policy#2", "billing-faq#4"], "cap": 2, "k": 5}, "key": null},
  {"name": "room for four", "base": "lesson", "changes": [[["k"], 4]], "key": "k"},
  {"name": "room for six", "base": "lesson", "changes": [[["k"], 6]], "key": "k"},
  {"name": "room for five, written 5.0", "base": "lesson", "changes": [[["k"], 5.0]], "key": null},
  {"name": "room for five, written as text", "base": "lesson", "changes": [[["k"], "5"]], "key": "k"},
  {"name": "room that is true", "base": "lesson", "changes": [[["k"], true]], "key": "k"},
  {"name": "room that is null", "base": "lesson", "changes": [[["k"], null]], "key": "k"},
  {"name": "a cap of 1", "base": "lesson", "changes": [[["cap"], 1]], "key": "cap"},
  {"name": "a cap of 3", "base": "lesson", "changes": [[["cap"], 3]], "key": "cap"},
  {"name": "a cap of 2, written 2.0", "base": "lesson", "changes": [[["cap"], 2.0]], "key": null},
  {"name": "a cap of 2.5", "base": "lesson", "changes": [[["cap"], 2.5]], "key": "cap"},
  {"name": "a cap that is a list of 2", "base": "lesson", "changes": [[["cap"], [2]]], "key": "cap"},
  {"name": "a cap of 0 in the bill", "base": "bill", "changes": [[["cap"], 0]], "key": "cap"},
  {"name": "eleven chunks", "base": "lesson", "changes": [[["scored"], [{"id": "handbook#12", "document": "handbook", "score": 0.82}, {"id": "handbook#13", "document": "handbook", "score": 0.8}, {"id": "handbook#07", "document": "handbook", "score": 0.79}, {"id": "refund-policy#2", "document": "refund-policy", "score": 0.77}, {"id": "handbook#14", "document": "handbook", "score": 0.76}, {"id": "handbook#03", "document": "handbook", "score": 0.74}, {"id": "billing-faq#4", "document": "billing-faq", "score": 0.73}, {"id": "handbook#21", "document": "handbook", "score": 0.71}, {"id": "release-notes#5", "document": "release-notes", "score": 0.66}, {"id": "refund-policy#1", "document": "refund-policy", "score": 0.64}, {"id": "handbook#02", "document": "handbook", "score": 0.61}]]], "key": "scored"},
  {"name": "thirteen chunks", "base": "lesson", "changes": [[["scored"], [{"id": "handbook#12", "document": "handbook", "score": 0.82}, {"id": "handbook#13", "document": "handbook", "score": 0.8}, {"id": "handbook#07", "document": "handbook", "score": 0.79}, {"id": "refund-policy#2", "document": "refund-policy", "score": 0.77}, {"id": "handbook#14", "document": "handbook", "score": 0.76}, {"id": "handbook#03", "document": "handbook", "score": 0.74}, {"id": "billing-faq#4", "document": "billing-faq", "score": 0.73}, {"id": "handbook#21", "document": "handbook", "score": 0.71}, {"id": "release-notes#5", "document": "release-notes", "score": 0.66}, {"id": "refund-policy#1", "document": "refund-policy", "score": 0.64}, {"id": "handbook#02", "document": "handbook", "score": 0.61}, {"id": "billing-faq#1", "document": "billing-faq", "score": 0.58}, {"id": "handbook#44", "document": "handbook", "score": 0.5}]]], "key": "scored"},
  {"name": "chunks that are an object", "base": "lesson", "changes": [[["scored"], {"handbook#12": 0.82}]], "key": "scored"},
  {"name": "chunks that are null", "base": "lesson", "changes": [[["scored"], null]], "key": "scored"},
  {"name": "a chunk without its score", "base": "lesson", "changes": [[["scored", 4, "score"], "@gone@"]], "key": "chunk"},
  {"name": "a chunk with a fourth field, its text", "base": "lesson", "changes": [[["scored", 4, "text"], "Refunds are issued within 30 days."]], "key": "chunk"},
  {"name": "a chunk that is a list", "base": "lesson", "changes": [[["scored", 4], ["handbook#14", "handbook", 0.76]]], "key": "chunk"},
  {"name": "a chunk that is null", "base": "lesson", "changes": [[["scored", 11], null]], "key": "chunk"},
  {"name": "a chunk with a field named __proto__ in place of its score", "base": null, "input": {"k": 5, "cap": 2, "answers": ["refund-policy#2", "billing-faq#4"], "scored": [{"id": "handbook#12", "document": "handbook", "score": 0.82}, {"id": "handbook#13", "document": "handbook", "score": 0.8}, {"id": "handbook#07", "document": "handbook", "score": 0.79}, {"id": "refund-policy#2", "document": "refund-policy", "score": 0.77}, {"id": "handbook#14", "document": "handbook", "score": 0.76}, {"id": "handbook#03", "document": "handbook", "score": 0.74}, {"id": "billing-faq#4", "document": "billing-faq", "score": 0.73}, {"id": "handbook#21", "document": "handbook", "score": 0.71}, {"id": "release-notes#5", "document": "release-notes", "score": 0.66}, {"id": "refund-policy#1", "document": "refund-policy", "score": 0.64}, {"id": "handbook#02", "document": "handbook", "score": 0.61}, {"id": "billing-faq#1", "document": "billing-faq", "__proto__": 0.58}]}, "key": "chunk"},
  {"name": "a document that the key does not name", "base": "lesson", "changes": [[["scored", 8, "id"], "faq#5"], [["scored", 8, "document"], "faq"]], "key": "document"},
  {"name": "a document written with a capital letter", "base": "lesson", "changes": [[["scored", 0, "id"], "Handbook#12"], [["scored", 0, "document"], "Handbook"]], "key": "document"},
  {"name": "a document that is a number", "base": "lesson", "changes": [[["scored", 0, "document"], 1]], "key": "document"},
  {"name": "a document that is a list holding handbook", "base": "lesson", "changes": [[["scored", 0, "document"], ["handbook"]]], "key": "document"},
  {"name": "a document named __proto__", "base": "lesson", "changes": [[["scored", 11, "id"], "__proto__#1"], [["scored", 11, "document"], "__proto__"]], "key": "document"},
  {"name": "an id of 22 characters", "base": "lesson", "changes": [[["scored", 0, "id"], "handbook#1111111111111"]], "key": null},
  {"name": "an id of 23 characters", "base": "lesson", "changes": [[["scored", 0, "id"], "handbook#11111111111111"]], "key": "id"},
  {"name": "an id of 22 characters from the release notes", "base": "lesson", "changes": [[["scored", 8, "id"], "release-notes#55555555"]], "key": null},
  {"name": "an id of 23 characters from the release notes", "base": "lesson", "changes": [[["scored", 8, "id"], "release-notes#555555555"]], "key": "id"},
  {"name": "an id that names another document than its own", "base": "lesson", "changes": [[["scored", 0, "id"], "billing-faq#12"]], "key": "id"},
  {"name": "an id without a number", "base": "lesson", "changes": [[["scored", 0, "id"], "handbook#"]], "key": "id"},
  {"name": "an id without its #", "base": "lesson", "changes": [[["scored", 0, "id"], "handbook12"]], "key": "id"},
  {"name": "an id with a letter after its number", "base": "lesson", "changes": [[["scored", 0, "id"], "handbook#12a"]], "key": "id"},
  {"name": "an id with a space before its number", "base": "lesson", "changes": [[["scored", 0, "id"], "handbook# 12"]], "key": "id"},
  {"name": "an id whose number is written in Arabic-Indic digits", "base": "lesson", "changes": [[["scored", 0, "id"], "handbook#١٢"]], "key": "id"},
  {"name": "an id whose number is a superscript two", "base": "lesson", "changes": [[["scored", 0, "id"], "handbook#²"]], "key": "id"},
  {"name": "an id that is a number", "base": "lesson", "changes": [[["scored", 0, "id"], 12]], "key": "id"},
  {"name": "an id with a character beyond the basic plane", "base": "lesson", "changes": [[["scored", 0, "id"], "handbook#1😀"]], "key": "id"},
  {"name": "an id that ends in a lone surrogate", "base": "lesson", "changes": [[["scored", 0, "id"], "handbook#1\ud800"]], "key": "id"},
  {"name": "an id that ends in a newline", "base": "lesson", "changes": [[["scored", 0, "id"], "handbook#12\n"]], "key": "id"},
  {"name": "an id with its # doubled", "base": "lesson", "changes": [[["scored", 0, "id"], "handbook##12"]], "key": "id"},
  {"name": "an id whose number starts with zeros", "base": "lesson", "changes": [[["scored", 0, "id"], "handbook#0012"]], "key": null},
  {"name": "a score of 0.93", "base": "lesson", "changes": [[["scored", 0, "score"], 0.93]], "key": null},
  {"name": "a score of 0.94", "base": "lesson", "changes": [[["scored", 0, "score"], 0.94]], "key": "score"},
  {"name": "a score of 0.93 on a chunk that answers, at place 1", "base": "lesson", "changes": [[["scored", 3, "score"], 0.93]], "key": null},
  {"name": "a score of 0.01", "base": "lesson", "changes": [[["scored", 11, "score"], 0.01]], "key": null},
  {"name": "a score of 0", "base": "lesson", "changes": [[["scored", 11, "score"], 0]], "key": "score"},
  {"name": "a negative score", "base": "lesson", "changes": [[["scored", 11, "score"], -0.58]], "key": "score"},
  {"name": "a score of three decimals", "base": "lesson", "changes": [[["scored", 11, "score"], 0.585]], "key": "score"},
  {"name": "a score of 0.3 written 0.30000000000000004", "base": "lesson", "changes": [[["scored", 11, "score"], 0.30000000000000004]], "key": "score"},
  {"name": "a score of 0.07, whose hundredfold is 7.000000000000001", "base": "lesson", "changes": [[["scored", 11, "score"], 0.07]], "key": null},
  {"name": "a score of 0.29, whose hundredfold is 28.999999999999996", "base": "lesson", "changes": [[["scored", 11, "score"], 0.29]], "key": null},
  {"name": "a score that is text", "base": "lesson", "changes": [[["scored", 11, "score"], "0.58"]], "key": "score"},
  {"name": "a score that is true", "base": "lesson", "changes": [[["scored", 11, "score"], true]], "key": "score"},
  {"name": "a score of ten to the four hundredth", "base": "lesson", "changes": [[["scored", 11, "score"], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "score"},
  {"name": "a score that is null", "base": "lesson", "changes": [[["scored", 11, "score"], null]], "key": "score"},
  {"name": "chunk 12 made chunk 1 again", "base": "lesson", "changes": [[["scored", 11], {"id": "handbook#12", "document": "handbook", "score": 0.82}]], "key": "repeated"},
  {"name": "one id twice, at two scores", "base": "lesson", "changes": [[["scored", 10, "id"], "handbook#12"]], "key": "repeated"},
  {"name": "two ids that differ in a zero in front", "base": "lesson", "changes": [[["scored", 10, "id"], "handbook#012"]], "key": null},
  {"name": "no chunk from the release notes", "base": "lesson", "changes": [[["scored", 8, "id"], "refund-policy#5"], [["scored", 8, "document"], "refund-policy"]], "key": "documents"},
  {"name": "the bill without its refund policy", "base": "bill", "changes": [[["scored", 8, "id"], "handbook#04"], [["scored", 8, "document"], "handbook"]], "key": "documents"},
  {"name": "the annual plan without its release note", "base": "annual", "changes": [[["scored", 9, "id"], "handbook#02"], [["scored", 9, "document"], "handbook"]], "key": "documents"},
  {"name": "the handbook with as many chunks as the billing FAQ", "base": "annual", "changes": [[["scored", 8, "id"], "billing-faq#27"], [["scored", 8, "document"], "billing-faq"], [["scored", 11, "id"], "refund-policy#35"], [["scored", 11, "document"], "refund-policy"]], "key": "handbook"},
  {"name": "the handbook with fewer chunks than the billing FAQ", "base": "annual", "changes": [[["scored", 8, "id"], "billing-faq#27"], [["scored", 8, "document"], "billing-faq"], [["scored", 11, "id"], "billing-faq#35"], [["scored", 11, "document"], "billing-faq"]], "key": "handbook"},
  {"name": "the handbook with one more chunk than the billing FAQ", "base": "annual", "changes": [[["scored", 8, "id"], "billing-faq#27"], [["scored", 8, "document"], "billing-faq"]], "key": null},
  {"name": "the handbook with four chunks, one more than any other document", "base": null, "input": {"k": 5, "cap": 2, "answers": ["refund-policy#1", "billing-faq#1"], "scored": [{"id": "handbook#1", "document": "handbook", "score": 0.9}, {"id": "handbook#2", "document": "handbook", "score": 0.89}, {"id": "handbook#3", "document": "handbook", "score": 0.88}, {"id": "handbook#4", "document": "handbook", "score": 0.87}, {"id": "refund-policy#1", "document": "refund-policy", "score": 0.86}, {"id": "refund-policy#2", "document": "refund-policy", "score": 0.85}, {"id": "billing-faq#1", "document": "billing-faq", "score": 0.84}, {"id": "billing-faq#2", "document": "billing-faq", "score": 0.83}, {"id": "billing-faq#3", "document": "billing-faq", "score": 0.82}, {"id": "release-notes#1", "document": "release-notes", "score": 0.81}, {"id": "release-notes#2", "document": "release-notes", "score": 0.8}, {"id": "refund-policy#3", "document": "refund-policy", "score": 0.79}]}, "key": null},
  {"name": "one answer", "base": "lesson", "changes": [[["answers"], ["refund-policy#2"]]], "key": "answers"},
  {"name": "three answers", "base": "lesson", "changes": [[["answers"], ["refund-policy#2", "billing-faq#4", "release-notes#5"]]], "key": "answers"},
  {"name": "an answer from the handbook", "base": "lesson", "changes": [[["answers"], ["handbook#12", "billing-faq#4"]]], "key": "answers"},
  {"name": "two answers from one document", "base": "lesson", "changes": [[["answers"], ["refund-policy#2", "refund-policy#1"]]], "key": "answers"},
  {"name": "an answer that is no chunk", "base": "lesson", "changes": [[["answers"], ["refund-policy#2", "billing-faq#9"]]], "key": "answers"},
  {"name": "the same answer twice", "base": "lesson", "changes": [[["answers"], ["refund-policy#2", "refund-policy#2"]]], "key": "answers"},
  {"name": "answers that are one text", "base": "lesson", "changes": [[["answers"], "refund-policy#2"]], "key": "answers"},
  {"name": "an answer that is a number", "base": "lesson", "changes": [[["answers"], ["refund-policy#2", 4]]], "key": "answers"},
  {"name": "an answer that ends in a lone surrogate", "base": "lesson", "changes": [[["answers"], ["refund-policy#2", "billing-faq#4\ud800"]]], "key": "answers"},
  {"name": "answers that are null", "base": "lesson", "changes": [[["answers"], null]], "key": "answers"},
  {"name": "the answers named in the other order", "base": "lesson", "changes": [[["answers"], ["billing-faq#4", "refund-policy#2"]]], "key": null},
  {"name": "both answers among the five best", "base": "lesson", "changes": [[["scored", 6, "score"], 0.78]], "key": "shipped"},
  {"name": "no answer among the five best", "base": "lesson", "changes": [[["scored", 3, "score"], 0.72]], "key": "shipped"},
  {"name": "three chunks of the handbook among the five best", "base": "lesson", "changes": [[["scored", 8, "score"], 0.78]], "key": "shipped"},
  {"name": "the answers named as the billing FAQ and the release note, so that none is among the five best", "base": "lesson", "changes": [[["answers"], ["billing-faq#4", "release-notes#5"]]], "key": "shipped"},
  {"name": "the answer at place 5, the last of the five best", "base": "lesson", "changes": [[["scored", 3, "score"], 0.75]], "key": null},
  {"name": "the answer at place 1", "base": "lesson", "changes": [[["scored", 3, "score"], 0.9]], "key": null},
  {"name": "equal scores, where the id puts the answer fifth", "base": "lesson", "changes": [[["scored", 3, "score"], 0.76]], "key": null},
  {"name": "every chunk at one score, taken in order of id", "base": "lesson", "changes": [[["scored", 0, "score"], 0.5], [["scored", 1, "score"], 0.5], [["scored", 2, "score"], 0.5], [["scored", 3, "score"], 0.5], [["scored", 4, "score"], 0.5], [["scored", 5, "score"], 0.5], [["scored", 6, "score"], 0.5], [["scored", 7, "score"], 0.5], [["scored", 8, "score"], 0.5], [["scored", 9, "score"], 0.5], [["scored", 10, "score"], 0.5], [["scored", 11, "score"], 0.5]], "key": "shipped"},
  {"name": "the second answer below two chunks the rule takes first", "base": "lesson", "changes": [[["scored", 6, "score"], 0.6]], "key": "rule"},
  {"name": "the second answer just above the first chunk the rule would take instead", "base": "lesson", "changes": [[["scored", 6, "score"], 0.67]], "key": null},
  {"name": "the second answer the last chunk the rule takes", "base": "lesson", "changes": [[["scored", 6, "score"], 0.65]], "key": null},
  {"name": "the second answer below both chunks the rule takes instead", "base": "lesson", "changes": [[["scored", 6, "score"], 0.63]], "key": "rule"},
  {"name": "the bill with its second answer at place 11", "base": "bill", "changes": [[["scored", 9, "score"], 0.55]], "key": "rule"},
  {"name": "the annual plan with its second answer below the release note", "base": "annual", "changes": [[["scored", 7, "score"], 0.6]], "key": "rule"},
  {"name": "the lesson's chunks in another order", "base": "lesson", "changes": [[["scored"], [{"id": "billing-faq#1", "document": "billing-faq", "score": 0.58}, {"id": "handbook#02", "document": "handbook", "score": 0.61}, {"id": "refund-policy#1", "document": "refund-policy", "score": 0.64}, {"id": "release-notes#5", "document": "release-notes", "score": 0.66}, {"id": "handbook#21", "document": "handbook", "score": 0.71}, {"id": "billing-faq#4", "document": "billing-faq", "score": 0.73}, {"id": "handbook#03", "document": "handbook", "score": 0.74}, {"id": "handbook#14", "document": "handbook", "score": 0.76}, {"id": "refund-policy#2", "document": "refund-policy", "score": 0.77}, {"id": "handbook#07", "document": "handbook", "score": 0.79}, {"id": "handbook#13", "document": "handbook", "score": 0.8}, {"id": "handbook#12", "document": "handbook", "score": 0.82}]]], "key": null},
  {"name": "two equal scores, taken in order of id", "base": "lesson", "changes": [[["scored", 1, "score"], 0.82]], "key": null},
  {"name": "the annual plan with every id 22 characters long", "base": null, "input": {"k": 5, "cap": 2, "answers": ["billing-faq#0000000003", "refund-policy#00000006"], "scored": [{"id": "handbook#0000000000050", "document": "handbook", "score": 0.88}, {"id": "handbook#0000000000016", "document": "handbook", "score": 0.86}, {"id": "handbook#0000000000033", "document": "handbook", "score": 0.83}, {"id": "handbook#0000000000008", "document": "handbook", "score": 0.81}, {"id": "billing-faq#0000000003", "document": "billing-faq", "score": 0.78}, {"id": "billing-faq#0000000007", "document": "billing-faq", "score": 0.75}, {"id": "billing-faq#0000000005", "document": "billing-faq", "score": 0.74}, {"id": "refund-policy#00000006", "document": "refund-policy", "score": 0.7}, {"id": "handbook#0000000000027", "document": "handbook", "score": 0.68}, {"id": "release-notes#00000002", "document": "release-notes", "score": 0.62}, {"id": "refund-policy#00000009", "document": "refund-policy", "score": 0.59}, {"id": "handbook#0000000000035", "document": "handbook", "score": 0.55}]}, "key": null},
  {"name": "the bill with every id 22 characters long", "base": null, "input": {"k": 5, "cap": 2, "answers": ["release-notes#00000009", "billing-faq#0000000006"], "scored": [{"id": "handbook#0000000000031", "document": "handbook", "score": 0.86}, {"id": "handbook#0000000000005", "document": "handbook", "score": 0.84}, {"id": "release-notes#00000009", "document": "release-notes", "score": 0.81}, {"id": "handbook#0000000000018", "document": "handbook", "score": 0.8}, {"id": "handbook#0000000000026", "document": "handbook", "score": 0.77}, {"id": "handbook#0000000000011", "document": "handbook", "score": 0.74}, {"id": "handbook#0000000000009", "document": "handbook", "score": 0.72}, {"id": "handbook#0000000000022", "document": "handbook", "score": 0.71}, {"id": "refund-policy#00000004", "document": "refund-policy", "score": 0.69}, {"id": "billing-faq#0000000006", "document": "billing-faq", "score": 0.67}, {"id": "release-notes#00000003", "document": "release-notes", "score": 0.57}, {"id": "handbook#0000000000040", "document": "handbook", "score": 0.52}]}, "key": null},
  {"name": "nine chunks of the handbook, seven of them passed over, each id 22 characters long", "base": null, "input": {"k": 5, "cap": 2, "answers": ["refund-policy#00000001", "billing-faq#0000000001"], "scored": [{"id": "handbook#0000000000001", "document": "handbook", "score": 0.9}, {"id": "handbook#0000000000002", "document": "handbook", "score": 0.89}, {"id": "refund-policy#00000001", "document": "refund-policy", "score": 0.88}, {"id": "handbook#0000000000003", "document": "handbook", "score": 0.87}, {"id": "handbook#0000000000004", "document": "handbook", "score": 0.86}, {"id": "handbook#0000000000005", "document": "handbook", "score": 0.85}, {"id": "handbook#0000000000006", "document": "handbook", "score": 0.84}, {"id": "release-notes#00000001", "document": "release-notes", "score": 0.83}, {"id": "handbook#0000000000007", "document": "handbook", "score": 0.82}, {"id": "handbook#0000000000008", "document": "handbook", "score": 0.81}, {"id": "handbook#0000000000009", "document": "handbook", "score": 0.8}, {"id": "billing-faq#0000000001", "document": "billing-faq", "score": 0.79}]}, "key": null}
]""")


def input_of(case):
    """The input of an edge case: its base with its changes made, or its whole input."""
    if case["base"] is None:
        return copy.deepcopy(case["input"])
    lesson = json.loads((FIXTURES / "chunks.json").read_text(encoding="utf-8"))
    bill, annual = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    data = copy.deepcopy({"lesson": lesson, "bill": bill, "annual": annual}[case["base"]])
    for path, value in case["changes"]:
        holder = data
        for part in path[:-1]:
            holder = holder[part]
        if value == GONE:
            del holder[path[-1]]
        else:
            holder[path[-1]] = copy.deepcopy(value)
    return data


def limit_cases():
    """Each edge input with its name and the limits it is refused at: the first it breaks, or none."""
    return [(case["name"], input_of(case), [case["key"]] if case["key"] else []) for case in LIMIT_CASES]


class AnimationFixtures(unittest.TestCase):
    def test_chunks_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "chunks.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"k": K, "cap": CAP, "answers": ANSWERS, "scored": SCORED})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


PUBLISHED_CAPTIONS = [
    "12 chunks in order of score. 7 of them are from one long handbook, which uses the words of nearly every question.",
    "2 chunks answer the question. They stand at places 4 and 7, in two other documents.",
    "As shipped the 5 best scores go into the context: 4 of them from the handbook, and 1 of the 2 chunks that answer.",
    "The rule walks down the list and passes over a chunk when its document already has 2 in the context: handbook#07, handbook#14, handbook#03, and handbook#21.",
    "The 5 places now go to 4 documents: 2 chunks from the handbook, and 2 of the 2 that answer.",
    "The price: handbook#07 at 0.79 and handbook#14 at 0.76 stay outside, for chunks at 0.73 and 0.66.",
    "Practice variation: with a cap of 1 the documents fill 4 of the 5 places. The change fills the last one with handbook#13, the best chunk that was passed over.",
]

# The sweep of the count tests, the same in both suites: the lesson's first 0 to 15 chunks, with three more after its
# twelve; its chunk 1 at each score from 0.00 to 1.00; its chunk 7, the second that answers, at each score from 0.40 to
# 0.90; the id of its chunk 1 with a number of 1 to 20 digits; the id of its chunk 5 ending in each character from 30 to
# 128; its chunk 12 made chunk 1 to 12 again; a cap of 0 to 6; room for 0 to 8; its chunk 9, the release note, moved to
# each document; and the first 0 to 7 of its chunks of the handbook, from the bottom up, moved to the refund policy.
SWEEP_MORE = [{"id": "handbook#44", "document": "handbook", "score": 0.5}, {"id": "billing-faq#8", "document": "billing-faq", "score": 0.45},
              {"id": "release-notes#6", "document": "release-notes", "score": 0.4}]
SWEEP_KINDS = ("counts", "scores", "answer scores", "lengths", "characters", "repeats", "caps", "rooms", "documents", "handbook sizes")


def sweep_input(base, change):
    """A copy of an input with one change made."""
    data = copy.deepcopy(base)
    change(data)
    return data


def sweep_moved(data, place, document):
    """Chunk `place`, counted from 1, moved to another document, with the number of its id."""
    chunk = data["scored"][place - 1]
    chunk["id"] = document + "#" + chunk["id"].split("#")[1]
    chunk["document"] = document


def sweep_inputs():
    """Every input of the sweep, with its kind and what it is."""
    lesson = own_chunks()
    for count_ in range(0, 16):
        yield "counts", f"the lesson's first {count_} chunks", sweep_input(lesson, lambda data: data.update(scored=(data["scored"] + copy.deepcopy(SWEEP_MORE))[:count_]))
    for step in range(0, 101):
        yield "scores", f"chunk 1 at {step} hundredths", sweep_input(lesson, lambda data: data["scored"][0].update(score=step / 100))
    for step in range(40, 91):
        yield "answer scores", f"chunk 7 at {step} hundredths", sweep_input(lesson, lambda data: data["scored"][6].update(score=step / 100))
    for digits in range(1, 21):
        yield "lengths", f"chunk 1 with a number of {digits} digits", sweep_input(lesson, lambda data: data["scored"][0].update(id="handbook#" + "1" * digits))
    for code in range(30, 129):
        yield "characters", f"chunk 5 ending in the character {code}", sweep_input(lesson, lambda data: data["scored"][4].update(id="handbook#1" + chr(code)))
    for place in range(1, 13):
        yield "repeats", f"chunk 12 made chunk {place}", sweep_input(lesson, lambda data: data["scored"].__setitem__(11, copy.deepcopy(data["scored"][place - 1])))
    for cap in range(0, 7):
        yield "caps", f"a cap of {cap}", sweep_input(lesson, lambda data: data.update(cap=cap))
    for k in range(0, 9):
        yield "rooms", f"room for {k}", sweep_input(lesson, lambda data: data.update(k=k))
    for document in DOCUMENTS:
        yield "documents", f"the release note moved to the {document}", sweep_input(lesson, lambda data: sweep_moved(data, 9, document))
    for moved in range(0, 8):
        def move(data, moved=moved):
            for place in [11, 8, 6, 5, 3, 2, 1][:moved]:
                sweep_moved(data, place, "refund-policy")
        yield "handbook sizes", f"{moved} chunks of the handbook moved to the refund policy", sweep_input(lesson, move)


# The geometry that sets the limits, written here again: an id is written from 56 px, 6.3 px a character, and keeps 1 px
# short of the bar at 196; a bar is 200 px a point long, so that a hundredth is a bar of 2 px; and a score is written 8 px
# past the end of its bar, in four characters that end short of the mark of a chunk that answers, at 416.
def id_fits(name):
    return 56 + len(name) * 6.3 + 1 <= 196


def score_fits(score):
    return score * 200 >= 2 and 196 + score * 200 + 8 + 4 * 6.3 <= 416


def two_decimals(score):
    """A score that is what the figure writes, with two decimals."""
    return float(f"{score:.2f}") == score


def conditions(data):
    """What must hold for the figure to draw an input, worked out another way. Each is asked only once those before it
    hold."""
    def held():
        chunks = {document: 0 for document in DOCUMENTS}
        for chunk in data["scored"]:
            chunks[chunk["document"]] += 1
        return chunks

    def answers_told():
        answers = data["answers"]
        if not (isinstance(answers, list) and len(answers) == 2):
            return False
        homes = [[chunk["document"] for chunk in data["scored"] if chunk["id"] == name] for name in answers]
        return all(len(home) == 1 and home[0] != "handbook" for home in homes) and homes[0] != homes[1]

    def shipped_told():
        best = sorted(data["scored"], key=lambda chunk: (-chunk["score"], chunk["id"]))[:5]
        return [chunk["document"] for chunk in best].count("handbook") == 4 and sum(1 for chunk in best if chunk["id"] in data["answers"]) == 1

    return [
        ("the input is k, cap, answers and scored", lambda: isinstance(data, dict) and sorted(data) == sorted(FIELDS)),
        ("room for five, as the title counts them", lambda: not isinstance(data["k"], bool) and data["k"] == 5),
        ("a cap of two, as with one the documents fill four places, and with three the price names one chunk at most", lambda: not isinstance(data["cap"], bool) and data["cap"] == 2),
        ("twelve chunks, as the title counts them", lambda: isinstance(data["scored"], list) and len(data["scored"]) == 12),
        ("every chunk an id, a document and a score", lambda: all(isinstance(chunk, dict) and sorted(chunk) == ["document", "id", "score"] for chunk in data["scored"])),
        ("every document one of the four that the key colors", lambda: all(isinstance(chunk["document"], str) and chunk["document"] in DOCUMENTS for chunk in data["scored"])),
        ("every id its document, a # and a number, written short of the bar",
         lambda: all(isinstance(chunk["id"], str) and re.fullmatch(re.escape(chunk["document"]) + "#[0-9]+", chunk["id"]) is not None and id_fits(chunk["id"]) for chunk in data["scored"])),
        ("every score of two decimals, whose bar is seen and whose label ends short of the mark",
         lambda: all(is_number(chunk["score"]) and abs(chunk["score"]) < 1 and score_fits(chunk["score"]) and two_decimals(chunk["score"]) for chunk in data["scored"])),
        ("no id twice", lambda: len({chunk["id"] for chunk in data["scored"]}) == 12),
        ("every document holds a chunk, so that a cap of 1 fills four places", lambda: 0 not in held().values()),
        ("the handbook holds more chunks than any other document", lambda: max(chunks for document, chunks in held().items() if document != "handbook") < held()["handbook"]),
        ("two chunks answer, in two documents other than the handbook", answers_told),
        ("as shipped, four chunks of the handbook and one that answers", shipped_told),
        ("with the rule, both chunks that answer", lambda: len(set(capped_another_way(data["scored"], 5, 2)) & set(data["answers"])) == 2),
    ]


def drawable(data):
    """Whether every condition holds of an input, asked in their order."""
    return all(holds() for _, holds in conditions(data))


def trace_worked_out(data):
    """The trace, worked out another way than the walk: the capped lists and the practice's from lesson_support, which
    take the best chunks of every document first and then the best of that pool. The rule passes over every chunk
    outside it that stands above the last chunk it takes."""
    scored, answers = data["scored"], data["answers"]
    order = sorted(scored, key=lambda chunk: (-chunk["score"], chunk["id"]))
    shipped = ids_of(order[:5])
    rule = capped_another_way(scored, 5, 2)
    last = max(ids_of(order).index(name) for name in rule)
    strict = capped_another_way(scored, 5, 1)
    filled = filled_another_way(scored, 5, 1)

    def counted(names):
        return {"ids": names, "handbook": sum(1 for name in names if name.startswith("handbook#")), "answering": sum(1 for name in names if name in answers)}

    return {
        "k": 5,
        "cap": 2,
        "chunks": [{"id": chunk["id"], "document": chunk["document"], "score": chunk["score"], "answers": chunk["id"] in answers, "shipped": chunk["id"] in shipped,
                    "rule": chunk["id"] in rule, "passed": chunk["id"] not in rule and place < last} for place, chunk in enumerate(order)],
        "shipped": counted(shipped),
        "rule": counted(rule),
        "answers": 2,
        "practice": {"strict": len(strict), "filled": [name for name in filled if name not in strict], "ids": filled},
    }


def captions_worked_out(data):
    """The seven captions, written from the trace worked out another way; what the limits fix is written as it is."""
    trace = trace_worked_out(data)
    rows = trace["chunks"]
    places = [str(place + 1) for place, row in enumerate(rows) if row["answers"]]
    passed = [row["id"] for row in rows if row["passed"]]
    out = [row for row in rows if row["shipped"] and not row["rule"]]
    brought = [row for row in rows if row["rule"] and not row["shipped"]]
    walk = passed[0] if len(passed) == 1 else ", ".join(passed[:-1]) + ", and " + passed[-1]
    return [
        f"12 chunks in order of score. {sum(1 for row in rows if row['document'] == 'handbook')} of them are from one long handbook, which uses the words of nearly every question.",
        f"2 chunks answer the question. They stand at places {places[0]} and {places[1]}, in two other documents.",
        "As shipped the 5 best scores go into the context: 4 of them from the handbook, and 1 of the 2 chunks that answer.",
        f"The rule walks down the list and passes over a chunk when its document already has 2 in the context: {walk}.",
        f"The 5 places now go to {len({row['document'] for row in rows if row['rule']})} documents: 2 chunks from the handbook, and 2 of the 2 that answer.",
        f"The price: {out[0]['id']} at {out[0]['score']:.2f} and {out[1]['id']} at {out[1]['score']:.2f} stay outside, for chunks at {brought[0]['score']:.2f} and {brought[1]['score']:.2f}.",
        f"Practice variation: with a cap of 1 the documents fill 4 of the 5 places. The change fills the last one with {trace['practice']['filled'][0]}, the best chunk that was passed over.",
    ]


def lines_worked_out(data):
    """The four lines under the list of the finished picture, written from the trace worked out another way."""
    trace = trace_worked_out(data)
    rows = trace["chunks"]
    out = [row["score"] for row in rows if row["shipped"] and not row["rule"]]
    brought = [row["score"] for row in rows if row["rule"] and not row["shipped"]]
    return [
        "as shipped: 4 of 5 chunks are from the handbook, and 1 of the 2 answering chunks is in the context",
        "with the rule: 2 of 5 chunks are from the handbook, and 2 of the 2 answering chunks are in the context",
        f"the price: chunks at {out[0]:.2f} and {out[1]:.2f} stay outside, for chunks at {brought[0]:.2f} and {brought[1]:.2f}",
        f"practice: with a cap of 1, 4 of 5 places are filled; the change gives the last one to {trace['practice']['filled'][0]}",
    ]


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further sets of twelve scored chunks from the same four documents, and
    turns away any input it could not draw truthfully. These pin both further sets to the lesson's functions, and the
    limits to their edges."""

    def claims_hold(self, data, trace, what):
        """What the captions say of an input, checked another way: the trace is what the capped lists of lesson_support
        give, every condition holds of it, and the real functions, called as the lesson calls them, do what the captions
        say: as shipped the five best, four of them from the handbook and one of the two that answer; with the rule five
        chunks, two from the handbook and both that answer; every chunk the rule passes over is from a document that
        already has two in the context; two chunks of the handbook make room for two others; and with a cap of 1 the four
        documents fill four places, and the practice answer gives the last one to the best chunk that was passed over."""
        self.assertEqual(trace, trace_worked_out(data), what)
        for claim, holds in conditions(data):
            self.assertTrue(holds(), f"{what}: {claim}")
        scored, answers = data["scored"], data["answers"]
        old, new = top_shipped(scored, 5), top_capped(scored, 5, 2)
        self.assertEqual([len(old), count(old, "handbook"), answering(old, answers)], [5, 4, 1], f"{what}: as shipped")
        self.assertEqual([len(new), count(new, "handbook"), answering(new, answers)], [5, 2, 2], f"{what}: with the rule")
        reached = sum(1 for row in trace["chunks"] if row["rule"] or row["passed"])
        taken = {}
        for chunk in by_score(scored)[:reached]:
            if chunk in new:
                taken[chunk["document"]] = taken.get(chunk["document"], 0) + 1
            else:
                self.assertEqual(taken.get(chunk["document"]), 2, f"{what}: {chunk['id']} is passed over, as its document already has two in the context")
        out = [chunk for chunk in old if chunk not in new]
        brought = [chunk for chunk in new if chunk not in old]
        self.assertEqual([len(out), {chunk["document"] for chunk in out}, len(brought)], [2, {"handbook"}, 2], f"{what}: two chunks of the handbook make room")
        strict, filled = practice_answer.top_capped_shipped(scored, 5, 1), practice_answer.top_capped(scored, 5, 1)
        self.assertEqual([len(strict), len({chunk["document"] for chunk in strict}), len(filled)], [4, 4, 5], f"{what}: the cap alone fills four places")
        self.assertEqual([chunk for chunk in filled if chunk not in strict], [next(chunk for chunk in by_score(scored) if chunk not in strict)], f"{what}: the best chunk that was passed over")
        held = {document: count(scored, document) for document in DOCUMENTS}
        self.assertTrue(all(held[document] < held["handbook"] for document in DOCUMENTS[1:]), f"{what}: one long handbook")
        self.assertEqual([caption for _, _, caption in captions_of(trace)], captions_worked_out(data), what)
        self.assertEqual(lines_of(trace), lines_worked_out(data), what)

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further sets of twelve scored chunks (alternate-inputs.json) from the
        same four documents, with room for five and a cap of two: a question about a bill that went up after an update,
        whose chunks that answer stand at places 3 and 10, so that the rule passes over five chunks of the handbook; then
        a question about a refund for an annual plan, whose chunks that answer stand at places 5 and 8, so that the rule
        passes over a chunk of the billing FAQ too. Each trace (alternate-traces.json) is what the real functions give,
        and the captions say what was found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = own_chunks()
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own chunks are traced as before")
        every = [derive_trace(), *traces]
        for data, trace, what in zip([own, *inputs], every, ["the lesson", "the bill", "the annual plan"]):
            self.assertEqual(list(data), FIELDS, what)
            self.assertEqual(limits_broken(data), [], what)
            self.assertEqual([data["k"], data["cap"]], [K, CAP], f"{what}: room for five, and a cap of two")
            self.claims_hold(data, trace, what)
        # Where the chunks that answer stand, how many chunks the rule passes over, the document of the chunk that answers
        # as shipped, the chunk the practice fills in, and the best chunk: no two sets share one.
        features = [(tuple(place for place, row in enumerate(trace["chunks"]) if row["answers"]), sum(1 for row in trace["chunks"] if row["passed"]),
                     next(row["document"] for row in trace["chunks"] if row["answers"] and row["shipped"]), trace["practice"]["filled"][0], trace["chunks"][0]["id"])
                    for trace in every]
        for one in range(3):
            for other in range(one + 1, 3):
                for which, value in enumerate(features[one]):
                    self.assertNotEqual(value, features[other][which], f"each further input is another set than the lesson's: {one}, {other}, {which}")
        every_ids = [set(ids_of(data["scored"])) for data in [own, *inputs]]
        self.assertEqual([every_ids[0] & every_ids[1], every_ids[0] & every_ids[2], every_ids[1] & every_ids[2]], [set(), set(), set()], "no chunk is in two sets")
        # Where the chunks that answer stand, which chunks the rule passes over, which two leave the context and which two
        # come in, and which chunk the practice fills in.
        self.assertEqual([([place + 1 for place, row in enumerate(trace["chunks"]) if row["answers"]], [row["id"] for row in trace["chunks"] if row["passed"]],
                           [row["id"] for row in trace["chunks"] if row["shipped"] and not row["rule"]], [row["id"] for row in trace["chunks"] if row["rule"] and not row["shipped"]],
                           trace["practice"]["filled"]) for trace in every], [
            ([4, 7], ["handbook#07", "handbook#14", "handbook#03", "handbook#21"], ["handbook#07", "handbook#14"], ["billing-faq#4", "release-notes#5"], ["handbook#13"]),
            ([3, 10], ["handbook#18", "handbook#26", "handbook#11", "handbook#09", "handbook#22"], ["handbook#18", "handbook#26"], ["refund-policy#4", "billing-faq#6"], ["handbook#05"]),
            ([5, 8], ["handbook#33", "handbook#08", "billing-faq#5"], ["handbook#33", "handbook#08"], ["billing-faq#7", "refund-policy#6"], ["handbook#16"])])
        self.assertEqual([(trace["shipped"]["handbook"], trace["shipped"]["answering"], trace["rule"]["handbook"], trace["rule"]["answering"], trace["answers"], trace["practice"]["strict"])
                          for trace in every], [(4, 1, 2, 2, 2, 4)] * 3)
        # The chunks of each further set, with the scores the figure writes, and the two that answer.
        self.assertEqual([([f"{chunk['id']} {chunk['score']:.2f}" for chunk in data["scored"]], data["answers"]) for data in inputs], [
            (["handbook#31 0.86", "handbook#05 0.84", "release-notes#9 0.81", "handbook#18 0.80", "handbook#26 0.77", "handbook#11 0.74", "handbook#09 0.72", "handbook#22 0.71",
              "refund-policy#4 0.69", "billing-faq#6 0.67", "release-notes#3 0.57", "handbook#40 0.52"], ["release-notes#9", "billing-faq#6"]),
            (["handbook#50 0.88", "handbook#16 0.86", "handbook#33 0.83", "handbook#08 0.81", "billing-faq#3 0.78", "billing-faq#7 0.75", "billing-faq#5 0.74", "refund-policy#6 0.70",
              "handbook#27 0.68", "release-notes#2 0.62", "refund-policy#9 0.59", "handbook#35 0.55"], ["billing-faq#3", "refund-policy#6"])])
        self.assertEqual([caption for _, _, caption in captions_of(derive_trace())], PUBLISHED_CAPTIONS, "the lesson's own captions are as before")
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        for trace in traces:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. Every limit refuses an input first, and a
        condition worked out here fails exactly where a limit does."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (103, 103))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
                self.assertEqual(drawable(data), not keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 25)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS), "every limit refuses an input first")
        # Where the two languages part, the limits refuse the input in both, or both draw it alike: JSON's 5.0 is 5 in
        # JavaScript, and Python draws it as 5; True is no number in JavaScript; a character beyond the basic plane is two
        # in JavaScript and one in Python; a superscript two is a digit to Python's isdigit, and no digit 0 to 9; and a
        # score of ten to the four hundredth is Infinity in JavaScript, and an integer Python compares without a float.
        by_name = {name: data for name, data, _ in cases}
        self.assertEqual((isinstance(True, int), len("\U0001f600"), "\u00b2".isdigit(), re.fullmatch("[0-9]+", "\u00b2")), (True, 1, True, None))
        for name, key in (("room for five, written 5.0", None), ("room that is true", "k"), ("a score that is true", "score"), ("an id with a character beyond the basic plane", "id"),
                          ("an id that ends in a lone surrogate", "id"), ("an id whose number is a superscript two", "id"), ("an answer that ends in a lone surrogate", "answers"),
                          ("an input with a fifth field named __proto__", "fields"), ("a chunk with a field named __proto__ in place of its score", "chunk"),
                          ("a score of ten to the four hundredth", "score")):
            self.assertEqual(limits_broken(by_name[name]), [key] if key else [], name)
        self.assertEqual(derive_trace(by_name["room for five, written 5.0"]), derive_trace(), "room for five written 5.0 is the lesson's trace")
        # An id is written from 56 px, 6.3 px a character: 22 end at 194.6, short of the bar at 196, and 23 at 200.9. A score
        # of 0.93 ends at 415.2 px, short of the mark of a chunk that answers at 416, and one of 0.94 would end at 417.2; a
        # score of 0.01 has a bar of 2 px.
        self.assertEqual((COUNT, PLACES, CAP_DRAWN, LONGEST, SCORES, CHAR, DOCUMENTS), (12, 5, 2, 22, [0.01, 0.93], 6.3, ["handbook", "refund-policy", "billing-faq", "release-notes"]))
        self.assertEqual([round(56 + length * CHAR, 6) for length in (22, 23)], [194.6, 200.9])
        self.assertEqual([round(196 + score * 200 + 8 + 4 * CHAR, 6) for score in (0.93, 0.94)], [415.2, 417.2])
        self.assertEqual([id_fits("x" * 22), id_fits("x" * 23), score_fits(0.01), score_fits(0.93), score_fits(0.94), score_fits(0.005), two_decimals(0.07), two_decimals(0.585)],
                         [True, False, True, True, False, False, True, False])
        for name, data in drawn.items():
            with self.subTest(name):
                trace = derive_trace(data)
                self.claims_hold(data, trace, name)
                self.assertTrue(all(len(caption) / seconds <= 60 for _, seconds, caption in captions_of(trace)), name)

    def test_every_input_the_limits_allow_is_drawn_and_every_other_is_refused(self):
        """The lesson's first 0 to 15 chunks, with three more after its twelve; its chunk 1 at each score from 0.00 to
        1.00; its chunk 7, the second that answers, at each score from 0.40 to 0.90; the id of its chunk 1 with a number
        of 1 to 20 digits; the id of its chunk 5 ending in each character from 30 to 128; its chunk 12 made chunk 1 to 12
        again; a cap of 0 to 6; room for 0 to 8; its release note moved to each document; and the first 0 to 7 of its
        chunks of the handbook, from the bottom up, moved to the refund policy: the limits draw exactly those every
        condition holds of, worked out here, 1, 93, 12, 13, 8, 1, 1, 1, 1 and 3 of each,
        and refuse every other. The captions of each are read at 60 characters a second at most. The node suite holds the
        model to the same counts."""
        allowed = dict.fromkeys(SWEEP_KINDS, 0)
        swept = dict.fromkeys(SWEEP_KINDS, 0)
        fastest = 0
        longest = 0
        for kind, what, data in sweep_inputs():
            swept[kind] += 1
            allow = drawable(data)
            self.assertEqual(limits_broken(data) == [], allow, what)
            if allow:
                allowed[kind] += 1
                trace = derive_trace(data)
                self.claims_hold(data, trace, what)
                fastest = max([fastest] + [len(caption) / seconds for _, seconds, caption in captions_of(trace)])
                longest = max([longest] + [len(line) for line in lines_worked_out(data)])
        self.assertEqual(swept, {"counts": 16, "scores": 101, "answer scores": 51, "lengths": 20, "characters": 99, "repeats": 12, "caps": 7, "rooms": 9, "documents": 4, "handbook sizes": 8})
        self.assertEqual((allowed, longest), ({"counts": 1, "scores": 93, "answer scores": 12, "lengths": 13, "characters": 8, "repeats": 1, "caps": 1, "rooms": 1, "documents": 1, "handbook sizes": 3}, 102), "the counts allowed, and the longest line under the list in the sweep")
        self.assertLessEqual(fastest, 60)


def own_chunks():
    """The lesson's own input, as the fixture holds it."""
    return json.loads((FIXTURES / "chunks.json").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
