"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the ticket of the lesson and on small texts made for one purpose
each. The same functions on seeded tickets are measured in
test_measurements.py."""
import bisect
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import BY_HAND, derive_cleaning, derive_trace
from moved_spans import practice_answer, starter
from moved_spans.solution import SPANS, TEXT, cleaned, marked, moved

STUB = (PACKAGE / "starter.py").read_text(encoding="utf-8")
CLEAN = "Order A-5512 is late. Send it to Ana Ruiz, 12 Mill Lane. Thank you"
LOOP = """    letters = []
    kept = []
    for place, letter in enumerate(text):
        if letter.isspace():
            if letters and letters[-1] != " ":
                letters.append(" ")
                kept.append(place)
            continue
        letters.append(letter)
        kept.append(place)
    if letters and letters[-1] == " ":
        letters.pop()
        kept.pop()
"""
SHIPPED = f'''def cleaned(text):
    """Your change goes here. As shipped: a character of DROP is kept
    like any letter."""
{LOOP}    return "".join(letters), kept
'''


def edited(body, first=""):
    """The starter with another body of cleaned, and with other lines before its first import."""
    assert STUB.count(SHIPPED) == 1 and STUB.count("import bisect\n") == 1
    return STUB.replace(SHIPPED, f"def cleaned(text):\n{body}").replace("import bisect\n", f"{first}import bisect\n")


def by_count(text, kept, clean, start, end):
    """A span moved without bisect: the kept characters before its start and before its end are counted one by one,
    and what it marks is put together from the characters whose places lie in it."""
    return (sum(1 for place in kept if place < start), sum(1 for place in kept if place < end),
            "".join(letter for place, letter in zip(kept, clean) if start <= place < end))


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_a_ticket_with_three_spans_and_six_blanks_that_cleaning_takes_out(self):
        clean, kept = cleaned(TEXT)
        self.assertEqual([len(TEXT), len(clean), clean, SPANS, [TEXT[start:end] for start, end, label in SPANS], [place for place in range(len(TEXT)) if place not in kept], [TEXT[place] for place in (21, 22, 43, 44, 47, 61, 62)],
                          TEXT.isascii(), TEXT == TEXT.strip()],
                         [72, 66, CLEAN, [(6, 12, "order"), (34, 42, "name"), (48, 60, "address")], ["A-5512", "Ana Ruiz", "12 Mill Lane"], [22, 44, 45, 46, 47, 62], [" ", " ", "\n", " ", " ", "\n", "\n"], True, True],
                         "the ticket has two spaces after the first sentence, a line end and four spaces before the address, and two line ends before the last words: one blank of each run is kept, and six are taken out")

    def test_the_python_constructs_do_what_the_page_says(self):
        stack = ["a", " "]
        last = stack.pop()
        self.assertEqual([" ".join("  a \t b\n".split()), "".split(), "   ".split(), "abc"[5:9], "abc"[1:99], "abc"[2:1], [1, 2, 3][-1], last, stack, bool([]), bool(["a"]), bisect.bisect_left([0, 1, 3, 4, 7], 3), bisect.bisect_left([0, 1, 3, 4, 7], 2),
                          bisect.bisect_left([0, 1, 3, 4, 7], 8), bisect.bisect_left([0, 1, 3, 4, 7], 0), bisect.bisect_left([], 3), list(enumerate("ab")), f"{'a b'!r:<8}|", f"{'order':<9}|", (1, 2, "x")[:2], (1, 2, "x")[2], 0 + True + True + False,
                          ["\n".isspace(), "\t".isspace(), " ".isspace(), "\u00a0".isspace(), "\u200b".isspace(), "a".isspace(), "".isspace()], "".join(["a", " ", "b"]), ("a b" == "a b") + 0],
                         ["a b", [], [], "", "bc", "", 3, " ", ["a"], False, True, 2, 2, 5, 0, 0, [(0, "a"), (1, "b")], "'a b'   |", "order    |", (1, 2), "x", 2, [True, True, True, True, False, False, False], "a b", 1],
                         "split without an argument takes runs of blanks as one and leaves none at the ends; a slice past the end of a text is shorter or empty and never an error; bisect_left counts the items of a sorted list that are under a value; and a space of no width is no blank")

    def test_cleaned_is_the_text_with_one_space_for_every_run_of_blanks_and_none_at_its_ends(self):
        texts = ["", "   ", "a", " a", "a ", "a  b", "a\n\tb", "  a \t b\n", "a\u00a0b", "a\u200bb", "a\x1c\x85\u2003\u3000b", "\n\na", "a\r\nb", "ab", " a  b  c ", "a\tb", "\u200b", " \u200b ", TEXT]
        self.assertEqual([cleaned(text)[0] for text in texts], ["", "", "a", "a", "a", "a b", "a b", "a b", "a b", "a\u200bb", "a b", "a", "a b", "ab", "a b c", "a b", "\u200b", "\u200b", CLEAN])
        for text in texts:
            self.assertEqual(cleaned(text)[0], " ".join(text.split()), repr(text))

    def test_cleaned_writes_down_the_place_of_each_character_that_it_keeps(self):
        self.assertEqual([cleaned(""), cleaned("   "), cleaned("a"), cleaned(" a"), cleaned("a "), cleaned("a  b"), cleaned("a\n\tb"), cleaned("  a \t b\n"), cleaned("a\u200bb"), cleaned("a\x1c\x85\u2003\u3000b"), cleaned(" a  b  c "), cleaned("a b"), cleaned("a  "),
                          cleaned(" \u200b ")],
                         [("", []), ("", []), ("a", [0]), ("a", [1]), ("a", [0]), ("a b", [0, 1, 3]), ("a b", [0, 1, 3]), ("a b", [2, 3, 6]), ("a\u200bb", [0, 1, 2]), ("a b", [0, 1, 5]), ("a b c", [1, 2, 4, 5, 7]), ("a b", [0, 1, 2]), ("a", [0]), ("\u200b", [1])],
                         "the space that is kept of a run has the place of the first blank of the run, and a blank at the end of the text is not kept, whatever came before it")
        clean, kept = cleaned(TEXT)
        self.assertEqual([kept, len(kept), kept == sorted(set(kept)), [TEXT[place] for place, letter in zip(kept, clean) if letter == " " and TEXT[place] != " "], all(TEXT[place] == letter for place, letter in zip(kept, clean) if letter != " ")],
                         [list(range(0, 22)) + list(range(23, 44)) + list(range(48, 62)) + list(range(63, 72)), 66, True, ["\n", "\n"], True],
                         "the kept places of the ticket are 0 to 21, 23 to 43, 48 to 61 and 63 to 71; each character but a blank is the one that stands at its place, and two of the spaces were line ends")

    def test_moved_counts_the_kept_characters_before_the_start_and_before_the_end(self):
        clean, kept = cleaned("a  b   c")
        self.assertEqual([clean, kept, moved((3, 4, "x"), kept), moved((0, 8, "all"), kept), moved((2, 4, "x"), kept), moved((5, 7, "gap"), kept), moved((3, 7, "x"), kept), moved((0, 4, "x"), kept), moved((7, 99, "x"), kept), moved((99, 120, "x"), kept),
                          moved((0, 0, "x"), kept), moved((1, 3, "x"), kept), moved((7, 8, "last"), kept), moved((3, 4, "x"), []), moved((3, 4, ("a", "b")), kept)],
                         ["a b c", [0, 1, 3, 4, 7], (2, 3, "x"), (0, 5, "all"), (2, 3, "x"), (4, 4, "gap"), (2, 4, "x"), (0, 3, "x"), (4, 5, "x"), (5, 5, "x"), (0, 0, "x"), (1, 2, "x"), (4, 5, "last"), (0, 0, "x"), (2, 3, ("a", "b"))],
                         "a span that begins in a blank that was taken out begins at the next character that was kept; a span of such blanks alone is empty; a run of blanks inside a span makes it shorter; and the label comes along as it is")
        self.assertEqual([marked(clean, moved((3, 4, "x"), kept)), marked(clean, moved((2, 4, "x"), kept)), marked(clean, moved((5, 7, "gap"), kept)), marked(clean, moved((3, 7, "x"), kept)), marked(clean, moved((0, 4, "x"), kept)), marked(clean, moved((1, 3, "x"), kept))],
                         ["b", "b", "", "b ", "a b", " "])

    def test_marked_is_a_slice_and_never_fails(self):
        self.assertEqual([marked("abc", (1, 2, "x")), marked("abc", (2, 9, "x")), marked("abc", (5, 9, "x")), marked("abc", (2, 1, "x")), marked("", (0, 3, "x")), marked("abc", (0, 3, "x")), marked(TEXT, SPANS[0])], ["b", "c", "", "", "", "abc", "A-5512"],
                         "a span that reaches past the end marks what there is, and one that begins past the end marks nothing: no error tells that a span is wrong")

    def test_as_shipped_one_span_of_three_still_marks_its_text(self):
        shipped = " ".join(TEXT.split())
        self.assertEqual([shipped, [marked(shipped, span) for span in SPANS], [marked(shipped, span) == marked(TEXT, span) for span in SPANS]], [CLEAN, ["A-5512", "na Ruiz,", "ll Lane. Tha"], [True, False, False]],
                         "the order number stands before the first blank that is taken out, so its span is still right; the name is one character off and the address five")

    def test_with_the_rule_every_span_marks_its_text(self):
        clean, kept = cleaned(TEXT)
        self.assertEqual([[moved(span, kept) for span in SPANS], [marked(clean, moved(span, kept)) for span in SPANS], clean == " ".join(TEXT.split()), moved((0, len(TEXT), "all"), kept), moved((44, 48, "gap"), kept), moved((43, 48, "gap"), kept),
                          marked(clean, moved((43, 48, "gap"), kept))],
                         [[(6, 12, "order"), (33, 41, "name"), (43, 55, "address")], ["A-5512", "Ana Ruiz", "12 Mill Lane"], True, (0, 66, "all"), (43, 43, "gap"), (42, 43, "gap"), " "])

    def test_a_span_moves_by_the_characters_that_were_taken_out_before_it(self):
        clean, kept = cleaned(TEXT)
        out = [place for place in range(len(TEXT)) if place not in kept]
        self.assertEqual([[start - moved((start, end, label), kept)[0] for start, end, label in SPANS], [sum(1 for place in out if place < start) for start, end, label in SPANS], [end - moved((start, end, label), kept)[1] for start, end, label in SPANS]],
                         [[0, 1, 5], [0, 1, 5], [0, 1, 5]])

    def test_the_rule_is_what_a_count_one_by_one_gives_for_every_span_of_small_texts(self):
        checked = 0
        for text in ["a  b   c", "  a \t b\n", " ab  cd ", "a", "", "   ", "x\n\n  y z", TEXT[:30], "\u200b a \u00a0\u00a0b"]:
            clean, kept = cleaned(text)
            for start in range(len(text) + 2):
                for end in range(start, len(text) + 3):
                    new_start, new_end, label = moved((start, end, "x"), kept)
                    self.assertEqual((new_start, new_end, marked(clean, (new_start, new_end, label)), label), by_count(text, kept, clean, start, end) + ("x",), (text, start, end))
                    checked += 1
        self.assertEqual(checked, 3 * 65 + 9 + 5 + 20 + 65 + 560 + 54, "every span of nine small texts, also those that reach past the end: 65 for a text of eight characters, and 908 in all")

    def test_inputs_are_not_modified(self):
        spans = list(SPANS)
        clean, kept = cleaned(TEXT)
        places = list(kept)
        for span in spans:
            moved(span, kept)
            marked(clean, span)
        self.assertEqual([spans, kept, SPANS[1]], [[(6, 12, "order"), (34, 42, "name"), (48, 60, "address")], places, (34, 42, "name")])


class PracticeVariation(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: the cleaned text still has 4 characters that cannot be seen; the order number reads 'A-55\\u200b12'\n")

    def test_starter_as_shipped_cleans_as_the_worked_example_does(self):
        for text in [starter.TEXT, TEXT, "a \u200b b", "  a \t b\n", ""]:
            self.assertEqual(starter.cleaned(text), cleaned(text), repr(text))
        clean, kept = starter.cleaned(starter.TEXT)
        self.assertEqual([len(starter.TEXT), starter.unseen(starter.TEXT), len(clean), starter.unseen(clean), "\u200b \u200b".isspace(), clean[32:38], starter.marked(clean, starter.moved(starter.SPANS[0], kept))], [77, 4, 71, 4, False, "to \u200b A", "A-55\u200b12"],
                         "as shipped the four characters are kept, and the one that stands between two blanks keeps both of them")

    def test_starter_check_catches_a_version_that_leaves_out_one_kind_only(self):
        result = run_source_alone(edited(LOOP.replace("        if letter.isspace():", '        if letter == "\\u200b":\n            continue\n        if letter.isspace():') + '    return "".join(letters), kept\n'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", "NOT OK: the cleaned text still has 2 characters that cannot be seen; the order number reads 'A-5512'\n"])

    def test_starter_check_catches_a_version_that_takes_the_characters_out_of_the_cleaned_text_only(self):
        result = run_source_alone(edited(LOOP + '    clean = "".join(letters)\n    for letter in DROP:\n        clean = clean.replace(letter, "")\n    return clean, kept\n'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", "NOT OK: kept has 71 places for 67 characters; every character that is kept has its own place\n"])

    def test_starter_check_catches_a_version_that_takes_the_characters_out_before_it_counts_places(self):
        result = run_source_alone(edited('    for letter in DROP:\n        text = text.replace(letter, "")\n' + LOOP + '    return "".join(letters), kept\n'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", "NOT OK: kept gives 'O' the place 0, where the text has '\\ufeff'; the places are those of the text as it came\n"])

    def test_starter_check_catches_a_version_that_cleans_in_two_passes(self):
        second = ('    seen = []\n    places = []\n    for letter, place in zip(letters, kept):\n        if letter not in DROP:\n            seen.append(letter)\n            places.append(place)\n'
                  '    return "".join(seen), places\n')
        result = run_source_alone(edited(LOOP + second))
        self.assertEqual([result.returncode, result.stderr, result.stdout],
                         [1, "", "NOT OK: the cleaned text has two spaces in a row; a character that is left out between two blanks must not keep them apart\n"])

    def test_starter_check_catches_a_version_that_leaves_out_too_much(self):
        result = run_source_alone(edited(LOOP.replace("        if letter.isspace():", "        if not letter.isprintable():\n            continue\n        if letter.isspace():") + '    return "".join(letters), kept\n'))
        self.assertEqual([result.returncode, result.stderr, result.stdout],
                         [1, "", "NOT OK: the cleaned text is 'Order A-5512 is late. Send it to Ana Ruiz, 12 Mill Lane.Thank you'; only the blanks and the characters of DROP change\n"])

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        nested = ('    letters = []\n    kept = []\n    for place, letter in enumerate(text):\n        if letter.isspace():\n            if letters and letters[-1] != " ":\n                letters.append(" ")\n                kept.append(place)\n'
                  '        elif letter not in DROP:\n            letters.append(letter)\n            kept.append(place)\n    while letters and letters[-1] == " ":\n        letters.pop()\n        kept.pop()\n    return "".join(letters), kept\n')
        by_kind = LOOP.replace("        if letter.isspace():", '        if unicodedata.category(letter) == "Cf":\n            continue\n        if letter.isspace():') + '    return "".join(letters), kept\n'
        for source in (edited(nested), edited(by_kind, "import unicodedata\n")):
            result = run_source_alone(source)
            self.assertEqual([result.returncode, result.stderr], [0, ""], result.stdout)
            self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))
        self.assertEqual(expected("expected-practice-output.txt"), "77 characters as they came, 4 of them cannot be seen; 66 after cleaning\nthe spans mark 'A-5512', 'Ana Ruiz' and '12 Mill Lane'\nOK\n")
        self.assertIn("Expected:   the spans mark 'A-5512', 'Ana Ruiz' and '12 Mill Lane'\n", STUB)

    def test_answer_leaves_out_the_characters_that_cannot_be_seen_and_keeps_the_places_of_the_others(self):
        answer = practice_answer.cleaned
        self.assertEqual([answer("a \u200b b"), answer("\ufeffa"), answer("\u200b\u00ad"), answer("a \u200b"), answer("\u200b a"), answer("a\u200bb"), answer("a\u00adb \ufeff c"), answer(""), answer("a  b"), answer("\u200b \u200b"), answer("a\u200b \u200bb")],
                         [("a b", [0, 1, 4]), ("a", [1]), ("", []), ("a", [0]), ("a", [2]), ("ab", [0, 2]), ("ab c", [0, 2, 3, 6]), ("", []), ("a b", [0, 1, 3]), ("", []), ("a b", [0, 2, 4])],
                         "a character that is left out between two blanks does not keep them apart, and one at an end of the text does not keep a blank there")
        clean, kept = answer(practice_answer.TEXT)
        self.assertEqual([clean, clean == practice_answer.WANTED, len(kept), [place for place in range(len(practice_answer.TEXT)) if place not in kept], [practice_answer.moved(span, kept) for span in practice_answer.SPANS],
                          [practice_answer.marked(practice_answer.TEXT, span) for span in practice_answer.SPANS], practice_answer.unseen(practice_answer.TEXT), practice_answer.unseen(clean), practice_answer.unseen("\u200ba\u00ad\ufeff b"), practice_answer.DROP],
                         [CLEAN, True, 66, [0, 11, 24, 36, 37, 48, 49, 50, 51, 58, 67], [(6, 12, "order"), (33, 41, "name"), (43, 55, "address")], ["A-55\u200b12", "Ana Ruiz", "12 Mil\u00adl Lane"], 4, 0, 3, "\u200b\u00ad\ufeff"],
                         "the cleaned text of the practice ticket is that of the worked example, and its spans move to the same places, though they began elsewhere")
        for text in [TEXT, "  a \t b\n", "", "a"]:
            self.assertEqual(answer(text), cleaned(text), "a text without such characters is cleaned as before")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        head, rest = answer.split("# --- answer begins ---\n")
        region, tail = rest.split("# --- answer ends ---\n")
        stub_head, stub_rest = STUB.split("def cleaned(text):")
        stub_tail = stub_rest.split("def moved(span, kept):")[1]
        self.assertEqual(head.split('"""', 2)[2], stub_head.split('"""', 2)[2])
        self.assertEqual(tail.split("def moved(span, kept):")[1], stub_tail)
        self.assertEqual(region.count("def "), 1)
        self.assertEqual(region.replace("        if letter in DROP:\n            continue\n", "").split('"""')[2], solution.split("def cleaned(text):")[1].split("def moved(span, kept):")[0].split('"""')[2].rstrip("\n") + "\n",
                         "the answer is the cleaned of the worked example with two more lines")
        self.assertEqual(SHIPPED.split('"""')[2], solution.split("def cleaned(text):")[1].split("def moved(span, kept):")[0].split('"""')[2].rstrip("\n") + "\n", "the starter ships the cleaned of the worked example")
        for name in ("moved", "marked"):
            body = solution.split(f"def {name}(")[1].split("\n\n\n")[0]
            self.assertEqual([STUB.count(body), answer.count(body)], [1, 1], name)

    def test_ticket_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "ticket.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"text": TEXT, "spans": [list(span) for span in SPANS], "practice": {"text": starter.TEXT, "spans": [list(span) for span in starter.SPANS], "drop": starter.DROP}})
        self.assertEqual([starter.TEXT, starter.SPANS, starter.DROP, starter.WANTED], [practice_answer.TEXT, practice_answer.SPANS, practice_answer.DROP, practice_answer.WANTED])
        self.assertTrue((FIXTURES / "ticket.json").read_bytes().isascii())

    def test_expected_trace_is_what_the_solution_does(self):
        trace = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        self.assertEqual(trace, json.loads(json.dumps(derive_trace())))
        self.assertEqual([trace["text"], trace["clean"], trace["shipped"], len(trace["kept"]), [(span["label"], span["start"], span["end"], span["marked"], span["shipped"], span["moved"], span["now"]) for span in trace["spans"]],
                          trace["practice"]["unseen"], trace["practice"]["shipped"]["marked"], trace["practice"]["answer"]["marked"], len(trace["practice"]["shipped"]["kept"]), len(trace["practice"]["answer"]["kept"]), trace["practice"]["answer"]["clean"]],
                         [TEXT, CLEAN, CLEAN, 66, [("order", 6, 12, "A-5512", "A-5512", [6, 12], "A-5512"), ("name", 34, 42, "Ana Ruiz", "na Ruiz,", [33, 41], "Ana Ruiz"), ("address", 48, 60, "12 Mill Lane", "ll Lane. Tha", [43, 55], "12 Mill Lane")],
                          4, ["A-55\u200b12", "Ana Ruiz", "12 Mil\u00adl Lane"], ["A-5512", "Ana Ruiz", "12 Mill Lane"], 71, 66, CLEAN])

    def test_cleaning_fixture_is_what_the_lesson_files_give_for_other_texts(self):
        data = json.loads((FIXTURES / "cleaning.json").read_text(encoding="utf-8"))
        self.assertEqual(data, json.loads(json.dumps(derive_cleaning())))
        self.assertEqual([len(data["texts"]), len(BY_HAND), len(data["blanks"]), data["blanks"][:12], [hex(number) for number in data["blanks"][12:]], data["drop"], sum(1 for record in data["texts"] if record["unseen"]),
                          sum(1 for record in data["texts"] if record["clean"] != record["answer"]["clean"]), all(record["clean"] == record["shipped"] for record in data["texts"]), (FIXTURES / "cleaning.json").read_bytes().isascii()],
                         [146, 26, 29, [9, 10, 11, 12, 13, 28, 29, 30, 31, 32, 133, 160], ["0x1680", "0x2000", "0x2001", "0x2002", "0x2003", "0x2004", "0x2005", "0x2006", "0x2007", "0x2008", "0x2009", "0x200a", "0x2028", "0x2029", "0x202f", "0x205f", "0x3000"],
                          "\u200b\u00ad\ufeff", 46, 46, True, True],
                         "29 characters are blanks for Python; the fixture holds 26 texts made by hand and 120 seeded tickets, and 46 of the texts have a character that cannot be seen: 4 made by hand and 42 seeded")
        self.assertEqual([sum(1 for record in data["texts"][:26] if record["unseen"]), sum(1 for record in data["texts"][26:86] if record["unseen"]), sum(1 for record in data["texts"][86:] if record["unseen"])], [4, 0, 42])
        for record in data["texts"][:26]:
            clean, kept = cleaned(record["text"])
            self.assertEqual([clean, kept, [list(moved(tuple(span), kept)) for span in record["spans"]], [marked(clean, moved(tuple(span), kept)) for span in record["spans"]], list(practice_answer.cleaned(record["text"]))],
                             [record["clean"], record["kept"], record["moved"], record["marked"], [record["answer"]["clean"], record["answer"]["kept"]]], repr(record["text"]))


if __name__ == "__main__":
    unittest.main()
