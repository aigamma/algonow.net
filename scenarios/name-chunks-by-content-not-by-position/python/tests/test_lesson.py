"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every id is compared with one
made another way, with the words fed to the hash one at a time, and every
verdict with a search for the text itself among the new chunks
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import hashlib
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, id_word_by_word, run_alone, run_source_alone, verdict_by_search
from chunk_ids import practice_answer, starter
from chunk_ids.solution import AFTER, BEFORE, DOCUMENT, GOLD, check, count, id_by_content, id_shipped, index, review

BEFORE_IDS = ["handbook-a917d873640f", "handbook-065e137d61b7", "handbook-f2ff1a6f1c6a", "handbook-4d20a6bb58cc", "handbook-4bfe240810b3", "handbook-8c679a5ab199"]
SHIPPED_ROWS = [("handbook#0", "same text"), ("handbook#1", "another text"), ("handbook#2", "another text"), ("handbook#3", "another text"), ("handbook#4", "another text")]
CONTENT_ROWS = [(BEFORE_IDS[0], "same text"), (BEFORE_IDS[1], "same text"), (BEFORE_IDS[2], "gone"), (BEFORE_IDS[3], "same text"), (BEFORE_IDS[4], "same text")]
RECEIPT = "handbook-f65b0456b8c6"


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_one_document_before_and_after_an_edit(self):
        self.assertEqual([DOCUMENT, len(BEFORE), len(AFTER), len(set(BEFORE)), len(set(AFTER))], ["handbook", 6, 7, 6, 7])
        self.assertEqual([place for place, text in enumerate(AFTER) if text not in BEFORE], [1, 3], "one chunk is new, and one was changed")
        self.assertEqual([text for text in BEFORE if text not in AFTER], ["Returns are accepted for 30 days."], "the changed chunk is the only one whose text is gone")
        self.assertEqual([AFTER.index(text) if text in AFTER else None for text in BEFORE], [0, 2, None, 4, 5, 6], "every chunk below the new one has moved down one place")
        self.assertEqual([place for question, place in GOLD], [0, 1, 2, 3, 4])
        self.assertEqual(len(set(question for question, place in GOLD)), 5)

    def test_a_hash_takes_bytes_and_gives_the_same_text_for_the_same_bytes(self):
        digest = hashlib.sha256("Gift cards cannot be returned.".encode("utf-8")).hexdigest()
        self.assertEqual([len(digest), digest[:12], set(digest) <= set("0123456789abcdef")], [64, "4bfe240810b3", True])
        self.assertEqual(digest, hashlib.sha256(b"Gift cards cannot be returned.").hexdigest(), "the same bytes, the same hash, in every run")
        with self.assertRaises(TypeError):
            hashlib.sha256("a text is not bytes")
        self.assertEqual(["abcdef"[:3], " ".join("a \n  b".split()), "a b".encode("utf-8")], ["abc", "a b", b"a b"])
        self.assertEqual([list(enumerate(["x", "y"])), list(enumerate(["x", "y"], start=1))], [[(0, "x"), (1, "y")], [(1, "x"), (2, "y")]])
        by_id = {"k": "text"}
        self.assertEqual(["k" in by_id, "text" in by_id, by_id["k"]], [True, False, "text"], "in asks a dictionary for a key")
        self.assertEqual(f"{'':<4}{'q':<3}|{'handbook#0':<13}|", "    q  |handbook#0   |")
        self.assertEqual([index("d", ["x"], id_shipped), index("d", ["x"], lambda document, place, text: text)], [{"d#0": "x"}, {"x": "x"}], "a function is handed over like any other value")

    def test_what_shipped_names_a_chunk_by_its_place(self):
        self.assertEqual([id_shipped(DOCUMENT, place, text) for place, text in enumerate(BEFORE)], [f"handbook#{place}" for place in range(6)])
        self.assertEqual(id_shipped("handbook", 3, "any text at all"), "handbook#3", "the text plays no part")
        old, new = index(DOCUMENT, BEFORE, id_shipped), index(DOCUMENT, AFTER, id_shipped)
        self.assertEqual([old["handbook#1"], new["handbook#1"]], ["Track a parcel on the account page.", "Orders after 3 pm ship the next day."], "after the edit the same id holds another text")
        self.assertEqual(sum(1 for chunk_id in old if new[chunk_id] != old[chunk_id]), 5, "five of the six ids")

    def test_id_by_content_depends_on_the_document_and_the_words_and_on_nothing_else(self):
        self.assertEqual([id_by_content(DOCUMENT, place, text) for place, text in enumerate(BEFORE)], BEFORE_IDS)
        text = BEFORE[4]
        self.assertEqual(len({id_by_content(DOCUMENT, place, text) for place in (0, 4, 99)}), 1, "the place plays no part")
        self.assertEqual(id_by_content(DOCUMENT, 0, "  Gift cards\ncannot   be returned. "), BEFORE_IDS[4], "nor do spaces and line breaks")
        self.assertNotEqual(id_by_content("faq", 4, text), BEFORE_IDS[4], "the same text in another document is another chunk")
        self.assertEqual(id_by_content("faq", 4, text)[3:], BEFORE_IDS[4][8:], "with the same hash")
        for other in ("Gift cards cannot be returned", "gift cards cannot be returned.", "Gift cards can not be returned."):
            self.assertNotEqual(id_by_content(DOCUMENT, 4, other), BEFORE_IDS[4], other)
        for chunk in BEFORE + AFTER + ["", "  ", "one"]:
            made = id_by_content(DOCUMENT, 0, chunk)
            self.assertEqual(made, id_word_by_word(DOCUMENT, chunk), chunk)
            self.assertEqual([len(made), made[:9]], [21, "handbook-"])
        self.assertEqual(id_by_content(DOCUMENT, 0, ""), id_by_content(DOCUMENT, 0, " \n "), "a text of nothing but spaces is a text of nothing")

    def test_index_is_a_dictionary_from_each_id_to_its_text(self):
        self.assertEqual(index(DOCUMENT, BEFORE, id_by_content), dict(zip(BEFORE_IDS, BEFORE)))
        self.assertEqual([len(index(DOCUMENT, AFTER, id_by_content)), len(index(DOCUMENT, AFTER, id_shipped)), index(DOCUMENT, [], id_by_content)], [7, 7, {}])
        self.assertEqual(sorted(set(index(DOCUMENT, BEFORE, id_by_content)) & set(index(DOCUMENT, AFTER, id_by_content))), sorted(BEFORE_IDS[:2] + BEFORE_IDS[3:]),
                         "five ids are in both versions: the five texts that did not change")

    def test_check_says_same_text_another_text_or_gone(self):
        new = {"a": "one", "b": "two"}
        self.assertEqual([check("a", "one", new), check("a", "two", new), check("c", "one", new), check("a", "one", {})], ["same text", "another text", "gone", "gone"])

    def test_review_gives_the_gold_id_of_each_question_and_what_it_points_at(self):
        self.assertEqual(review(DOCUMENT, BEFORE, AFTER, GOLD, id_shipped), SHIPPED_ROWS)
        self.assertEqual(review(DOCUMENT, BEFORE, AFTER, GOLD, id_by_content), CONTENT_ROWS)
        for (question, place), shipped, content in zip(GOLD, SHIPPED_ROWS, CONTENT_ROWS):
            self.assertEqual([shipped[1], content[1]], [verdict_by_search(place, BEFORE, AFTER, True), verdict_by_search(place, BEFORE, AFTER, False)], question)
        self.assertEqual(review(DOCUMENT, BEFORE, BEFORE, GOLD, id_shipped), [(row[0], "same text") for row in SHIPPED_ROWS], "without an edit both ways are right")
        self.assertEqual(review(DOCUMENT, BEFORE, BEFORE[:2], [("last", 5)], id_shipped), [("handbook#5", "gone")], "a place past the end of the shorter document is gone")
        self.assertEqual(review(DOCUMENT, BEFORE, AFTER, [], id_by_content), [])

    def test_count_counts_the_rows_with_one_status(self):
        self.assertEqual([count(SHIPPED_ROWS, "same text"), count(SHIPPED_ROWS, "another text"), count(SHIPPED_ROWS, "gone")], [1, 4, 0])
        self.assertEqual([count(CONTENT_ROWS, "same text"), count(CONTENT_ROWS, "another text"), count(CONTENT_ROWS, "gone"), count([], "gone")], [4, 0, 1, 0])

    def test_the_rule_has_its_limits(self):
        twice = ["Keep the receipt.", "Returns are accepted for 60 days.", "Keep the receipt."]
        self.assertEqual(len(index(DOCUMENT, twice, id_by_content)), 2, "two chunks with the same text have one id, and the index holds two chunks of three")
        self.assertEqual(check(BEFORE_IDS[2], BEFORE[2], index(DOCUMENT, ["Returns are accepted for 30 days!"], id_by_content)), "gone", "the smallest correction makes a new id, and the gold chunk has to be judged again")
        self.assertEqual(len(BEFORE_IDS[0].split("-")[1]) * 4, 48, "twelve signs of the hash are 48 bits: enough inside one document, and not a promise for every text there is")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy([BEFORE, AFTER, GOLD])
        review(DOCUMENT, BEFORE, AFTER, GOLD, id_by_content)
        first = index(DOCUMENT, BEFORE, id_by_content)
        first["changed"] = "x"
        self.assertEqual(len(index(DOCUMENT, BEFORE, id_by_content)), 6, "every call builds a new dictionary")
        self.assertEqual([BEFORE, AFTER, GOLD], before)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its ids replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def ids(document, chunks):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: two chunks with the same text need two ids; got 2 different ids for 3 chunks\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual(starter.ids(DOCUMENT, ["Keep the receipt.", "x", "Keep the receipt."]), [RECEIPT, id_by_content(DOCUMENT, 0, "x"), RECEIPT], "as shipped, every chunk has the id of its text")

    def test_starter_check_catches_a_version_that_numbers_the_first_chunk_as_well(self):
        wrong = '''def ids(document, chunks):
    seen = {}
    out = []
    for place, text in enumerate(chunks):
        plain = id_by_content(document, place, text)
        seen[plain] = seen.get(plain, 0) + 1
        out.append(f"{plain}-{seen[plain]}")
    return out'''
        self.assertEqual(self.first_line_of(wrong), f"NOT OK: the first chunk with a text keeps the id without a number, so that the ids in use stay good; got {RECEIPT}-1")

    def test_starter_check_catches_a_version_that_gives_every_later_chunk_the_same_number(self):
        wrong = '''def ids(document, chunks):
    out = []
    for place, text in enumerate(chunks):
        plain = id_by_content(document, place, text)
        if plain in out:
            out.append(plain + "-2")
        else:
            out.append(plain)
    return out'''
        self.assertEqual(self.first_line_of(wrong), "NOT OK: the second chunk with a text gets -2 at the end of its id, and the third -3; got the endings ['', '-2', '-2']")

    def test_starter_check_catches_a_version_that_counts_texts_as_they_are_written(self):
        wrong = '''def ids(document, chunks):
    seen = {}
    out = []
    for place, text in enumerate(chunks):
        plain = id_by_content(document, place, text)
        seen[text] = seen.get(text, 0) + 1
        if seen[text] == 1:
            out.append(plain)
        else:
            out.append(f"{plain}-{seen[text]}")
    return out'''
        self.assertEqual(self.first_line_of(wrong), "NOT OK: texts with the same words are the same text, whatever their spaces; got the endings ['', '']")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def ids(document, chunks):
    plain = []
    out = []
    for place, text in enumerate(chunks):
        made = id_by_content(document, place, text)
        earlier = plain.count(made)
        plain.append(made)
        if earlier == 0:
            out.append(made)
        else:
            out.append(made + "-" + str(earlier + 1))
    return out'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_a_later_chunk_with_the_same_text_its_number(self):
        ids = practice_answer.ids
        chunks = practice_answer.CHUNKS
        self.assertEqual([practice_answer.DOCUMENT, len(chunks), chunks[1], chunks[3], chunks[5]], [DOCUMENT, 6, "Keep the receipt.", "Keep the receipt.", "Keep  the receipt."])
        made = ids(DOCUMENT, chunks)
        self.assertEqual(made, [BEFORE_IDS[0], RECEIPT, id_by_content(DOCUMENT, 0, chunks[2]), RECEIPT + "-2", BEFORE_IDS[3], RECEIPT + "-3"])
        self.assertEqual([len(set(made)), len({id_by_content(DOCUMENT, 0, text) for text in chunks})], [6, 4])
        self.assertEqual([ids(DOCUMENT, []), ids(DOCUMENT, BEFORE)], [[], BEFORE_IDS], "a document without a repeated text has the ids of the worked example")
        self.assertEqual(ids("faq", ["Keep the receipt."]), ["faq-f65b0456b8c6"], "the count starts again in every document")
        self.assertEqual(ids(DOCUMENT, ["a", "b", "a", "b", "a"])[2:], [id_by_content(DOCUMENT, 0, "a") + "-2", id_by_content(DOCUMENT, 0, "b") + "-2", id_by_content(DOCUMENT, 0, "a") + "-3"], "each text has its own count")
        self.assertEqual(practice_answer.id_by_content(DOCUMENT, 7, BEFORE[4]), BEFORE_IDS[4])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import hashlib"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def ids(document, chunks):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertEqual(segment(source, "def id_by_content(", "def ids("), segment(text, "def id_by_content(", "def index("), "the practice has the id_by_content of the worked example")
        self.assertIn("        out.append(id_by_content(document, place, text))\n    return out\n", source)


def derive_trace():
    """Everything the animation shows, from the real functions: the chunks
    before and after the edit, where each chunk went, the id of each gold
    chunk both ways with what it points at and at which place, the totals,
    and the practice variation."""
    shipped = review(DOCUMENT, BEFORE, AFTER, GOLD, id_shipped)
    content = review(DOCUMENT, BEFORE, AFTER, GOLD, id_by_content)
    new_by_content = index(DOCUMENT, AFTER, id_by_content)
    places = {chunk_id: place for place, chunk_id in enumerate(id_by_content(DOCUMENT, place, text) for place, text in enumerate(AFTER))}
    gold = []
    for number, (question, place) in enumerate(GOLD):
        gold.append({
            "question": f"q{number + 1}", "asked": question, "place": place,
            "shipped": {"id": shipped[number][0], "status": shipped[number][1], "to": place if place < len(AFTER) else None},
            "content": {"id": content[number][0], "status": content[number][1], "to": places.get(content[number][0])},
        })
    chunks = practice_answer.CHUNKS
    return {
        "document": DOCUMENT,
        "before": BEFORE,
        "after": AFTER,
        "moved": [AFTER.index(text) if text in AFTER else None for text in BEFORE],
        "new": [place for place, text in enumerate(AFTER) if text not in BEFORE],
        "gold": gold,
        "totals": {"shipped": {status: count(shipped, status) for status in ("same text", "another text", "gone")},
                   "content": {status: count(content, status) for status in ("same text", "another text", "gone")}},
        "practice": {"chunks": len(chunks), "before": len({id_by_content(DOCUMENT, place, text) for place, text in enumerate(chunks)}), "after": len(set(practice_answer.ids(DOCUMENT, chunks)))},
    }


class AnimationFixtures(unittest.TestCase):
    def test_chunks_fixture_is_the_lesson_input_with_the_hash_of_every_text(self):
        data = json.loads((FIXTURES / "chunks.json").read_text(encoding="utf-8"))
        texts = BEFORE + AFTER + practice_answer.CHUNKS
        self.assertEqual(data, {"document": DOCUMENT, "before": BEFORE, "after": AFTER, "gold": [list(pair) for pair in GOLD], "practice": {"chunks": practice_answer.CHUNKS},
                                "digests": {" ".join(text.split()): id_by_content("", 0, text)[1:] for text in texts}})
        self.assertEqual(len(data["digests"]), 9, "nine different texts, each with the twelve signs that its id ends with")

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
