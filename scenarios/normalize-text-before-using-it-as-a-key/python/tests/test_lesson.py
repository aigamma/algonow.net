"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every key is compared with one
found another way, by a longer recipe that takes each text apart into its
pieces where the lesson joins them (lesson_support.py). The last pin the page's
animation, its further inputs and the limits of what it can draw. The seeded
property checks and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import json
import re
import unicodedata
import unittest

from lesson_support import FIXTURES, PACKAGE, caseless, expected, run_alone, run_source_alone
from text_keys import practice_answer, starter
from text_keys.solution import RECORDS, fold_case, group, key, key_shipped, one_form, squeeze

NAMES = [name for record_id, name in RECORDS]
KEYS = ["jos\u00e9 pe\u00f1a", "zo\u00eb lambert", "j\u00f6rg weiss", "griffin shaw", "max berg"]
CUSTOMERS = {KEYS[0]: ["c01", "c02", "c03"], KEYS[1]: ["c04", "c05"], KEYS[2]: ["c06", "c07", "c08"], KEYS[3]: ["c09", "c10"], KEYS[4]: ["c11", "c12"]}
SHIPPED = ["jos\u00e9 pe\u00f1a", "jose\u0301 pen\u0303a", "jos\u00e9 pe\u00f1a", "zo\u00eb lambert", "zo\u00eb\u00a0lambert", "j\u00f6rg wei\u00df",
           "j\u00f6rg weiss", "j\u00f6rg  wei\u00df", "griffin shaw", "gri\ufb03n shaw", "max berg", "max berg"]
# Texts that are hard for a key: letters that fold into pieces, signs that are other shapes of a letter, and marks.
HARD = ["\u01f0\u0323", "J\u0323\u030c", "\u0130", "i\u0307", "I", "\u1e9e", "\u00df", "ss", "\u03c2", "\u03c3", "\u03a3", "\ufb01", "fi", "\u2460", "1",
        "\u00b5", "\u03bc", "\u212b", "\u00c5", "A\u030a", "\u1fb3", "\u03b1\u03b9", "\u0345", "\u03b9", "K", "\u212a", "\u017f", "s"]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_files_and_what_they_print_are_plain_ascii(self):
        for name in ("solution.py", "starter.py", "practice_answer.py"):
            self.assertTrue((PACKAGE / name).read_text(encoding="utf-8").isascii(), f"{name}: every character outside the plain ones is written as an escape, so that it can be seen")
        for name in ("expected-output.txt", "expected-practice-output.txt"):
            self.assertTrue(expected(name).isascii(), f"{name}: the output can be printed on any console")

    def test_the_lesson_input_is_twelve_names_that_all_differ(self):
        self.assertEqual([record_id for record_id, name in RECORDS], [f"c{number:02d}" for number in range(1, 13)])
        self.assertEqual(len(set(NAMES)), 12, "no two names are the same text")
        self.assertEqual([len(name) for name in NAMES], [9, 11, 9, 11, 11, 9, 10, 13, 12, 10, 8, 9])
        self.assertEqual(NAMES[0], "Jos\u00e9 Pe\u00f1a")
        self.assertEqual(unicodedata.normalize("NFC", NAMES[1]), NAMES[0], "the second name is the first with its accents apart")
        self.assertEqual([NAMES[2], NAMES[4], NAMES[6], NAMES[7], NAMES[9], NAMES[11]],
                         ["JOS\u00c9 PE\u00d1A", "Zo\u00eb\u00a0Lambert", "J\u00d6RG WEISS", "  J\u00f6rg  Wei\u00df ", "Gri\ufb03n Shaw", "max berg "])
        self.assertEqual([NAMES[3], NAMES[5], NAMES[8], NAMES[10]], ["Zo\u00eb Lambert", "J\u00f6rg Wei\u00df", "Griffin Shaw", "Max Berg"])

    def test_an_escape_is_one_character_and_ascii_shows_what_a_text_holds(self):
        self.assertEqual([len("\u00e9"), len("e\u0301"), "\u00e9" == "e\u0301"], [1, 2, False], "two ways of writing one letter, and they are not equal")
        self.assertEqual([ascii("Jos\u00e9"), ascii("Jose\u0301"), ascii("Max"), ascii("\ufb03")], ["'Jos\\xe9'", "'Jose\\u0301'", "'Max'", "'\\ufb03'"])
        self.assertEqual(unicodedata.normalize("NFKC", "e\u0301"), "\u00e9")
        self.assertEqual(["Wei\u00df".lower(), "Wei\u00df".casefold(), "WEISS".lower()], ["wei\u00df", "weiss", "weiss"], "lower leaves a sharp s as it is, and casefold does not")
        self.assertEqual([" a  b ".split(), " ".join(["a", "b"]), "\u00a0".isspace()], [["a", "b"], "a b", True])
        groups = {}
        groups.setdefault("k", []).append(1)
        groups.setdefault("k", []).append(2)
        self.assertEqual(groups, {"k": [1, 2]}, "setdefault gives the list that is there, or puts an empty one there first")
        self.assertEqual(f"{ascii('Max'):<8}|{5:>2}|{10:>2}|", "'Max'   | 5|10|")
        self.assertEqual(group([("x", "A"), ("y", "a")], str.lower), {"a": ["x", "y"]}, "a function is handed over like any other value")

    def test_what_shipped_keeps_the_differences_that_cannot_be_seen(self):
        self.assertEqual([key_shipped(name) for name in NAMES], SHIPPED)
        self.assertEqual(len(set(SHIPPED)), 10)
        self.assertEqual(key_shipped("  Max Berg "), "max berg", "outer spaces and capitals are what it does deal with")
        self.assertEqual(key_shipped(NAMES[2]), key_shipped(NAMES[0]))
        for one, other, what in ((NAMES[1], NAMES[0], "accents apart"), (NAMES[4], NAMES[3], "a no-break space"), (NAMES[6], NAMES[5], "a sharp s as SS"),
                                 (NAMES[7], NAMES[5], "two spaces between"), (NAMES[9], NAMES[8], "one character for ffi")):
            self.assertNotEqual(key_shipped(one), key_shipped(other), what)

    def test_one_form_joins_accents_and_replaces_other_shapes(self):
        self.assertEqual(one_form(NAMES[1]), NAMES[0], "an accent joins its letter")
        self.assertEqual([one_form(NAMES[4]), one_form(NAMES[9])], ["Zo\u00eb Lambert", "Griffin Shaw"], "a no-break space becomes a space, and the one character becomes ffi")
        self.assertEqual(one_form("\uff2d\uff41\uff58\u3000\uff22\uff45\uff52\uff47"), "Max Berg", "wide letters and the wide space of an East Asian keyboard")
        self.assertEqual([one_form("\u212b"), one_form("x\u00b2")], ["\u00c5", "x2"])
        self.assertEqual([one_form("  J\u00d6RG  "), one_form(NAMES[0])], ["  J\u00d6RG  ", NAMES[0]], "case and spaces are left alone, and so is a text that is in the form already")
        for name in NAMES:
            self.assertEqual(one_form(one_form(name)), one_form(name))

    def test_fold_case_removes_every_difference_of_case(self):
        self.assertEqual([fold_case("Wei\u00df"), fold_case("WEISS"), fold_case("JOS\u00c9"), fold_case("\u212a")], ["weiss", "weiss", "jos\u00e9", "k"])
        self.assertEqual(fold_case("  A  B "), "  a  b ", "spaces are left alone")
        small, capital = "\u01f0\u0323", "J\u0323\u030c"      # a j with two accents, and its capital
        self.assertEqual(capital.casefold(), "j\u0323\u030c")
        self.assertNotEqual(one_form(small).casefold(), one_form(capital).casefold(), "after folding, the accents of the two are in another order")
        self.assertEqual([fold_case(one_form(small)), fold_case(one_form(capital))], ["\u01f0\u0323", "\u01f0\u0323"], "so the form is applied once more")

    def test_squeeze_leaves_one_space_between_words(self):
        self.assertEqual([squeeze("  a   b "), squeeze("a\t\nb"), squeeze(""), squeeze("   "), squeeze("A  B"), squeeze("a b")], ["a b", "a b", "", "", "A B", "a b"])
        self.assertEqual([squeeze("  one  two   three "), squeeze("one")], ["one two three", "one"], "however many words there are")
        self.assertEqual(squeeze("a\u00a0b"), "a b", "split takes a no-break space for a space as well")
        self.assertEqual(squeeze("a\u200bb"), "a\u200bb", "but not a zero-width space")

    def test_key_gives_one_key_for_every_spelling_of_a_name(self):
        self.assertEqual([key(name) for name in NAMES], [KEYS[0]] * 3 + [KEYS[1]] * 2 + [KEYS[2]] * 3 + [KEYS[3]] * 2 + [KEYS[4]] * 2)
        self.assertEqual([key(""), key("  "), key(key(NAMES[7]))], ["", "", KEYS[2]])
        self.assertEqual(key("\uff2a\uff2f\uff33\u00c9\u3000\uff30\uff25\u00d1\uff21"), KEYS[0], "wide capitals, with the wide space")
        self.assertEqual(key(NAMES[7]), squeeze(fold_case(one_form(NAMES[7]))))
        self.assertEqual([key("\u2121"), key("TEL"), caseless("\u2121") == caseless("tel")], ["tel", "tel", True], "a sign that stands for capitals is replaced by them first, and folded after")
        self.assertEqual(squeeze(fold_case("\u2121")), "TEL", "folded first, its capitals would stay")
        for name in NAMES:
            self.assertEqual(key(key(name)), key(name), "a key is its own key")

    def test_key_matches_exactly_where_the_longer_recipe_matches(self):
        texts = NAMES + HARD
        matches = 0
        for one in texts:
            for other in texts:
                self.assertEqual(key(one) == key(other), caseless(one) == caseless(other), (ascii(one), ascii(other)))
                matches += key(one) == key(other)
        self.assertEqual([len(texts), matches], [40, 94], "of 1,600 pairs, 94 match: the 40 of a text with itself, and 54 of one text typed two ways")
        self.assertEqual(len({caseless(name) for name in NAMES}), 5)

    def test_group_keeps_the_ids_under_each_key_in_the_order_first_seen(self):
        self.assertEqual(group(RECORDS, key), CUSTOMERS)
        self.assertEqual(list(group(RECORDS, key)), KEYS)
        shipped = group(RECORDS, key_shipped)
        self.assertEqual([len(shipped), shipped[SHIPPED[0]], shipped["max berg"]], [10, ["c01", "c03"], ["c11", "c12"]])
        self.assertEqual(sorted(len(ids) for ids in shipped.values()), [1] * 8 + [2] * 2)
        self.assertEqual([len(group(RECORDS, str)), len(group(RECORDS, one_form)), len(group(RECORDS, lambda text: fold_case(one_form(text))))], [12, 9, 7], "each step of the key brings names together")
        self.assertEqual([group([], key), group([("x", "B"), ("y", "a"), ("z", "b")], key)], [{}, {"b": ["x", "z"], "a": ["y"]}])

    def test_the_key_is_for_matching_and_has_its_limits(self):
        self.assertEqual(key("Wei\u00df"), key("Weiss"), "two names that may belong to two people have one key")
        self.assertNotEqual(key("Jose"), key("Jos\u00e9"), "a missing accent is another name")
        self.assertNotEqual(key("\ufeffMax"), key("Max"), "a character that cannot be seen is kept")
        self.assertNotEqual(key("M\u0430x"), key("Max"), "a Cyrillic letter that looks like a Latin one is another letter")
        self.assertEqual([key("x\u00b2"), key("\ufb01")], ["x2", "fi"], "shapes are lost, which is why the key is not shown to anybody")
        self.assertEqual([key("\u0130"), key("I")], ["i\u0307", "i"], "the dotted capital of Turkish keeps its dot")

    def test_keeping_plain_letters_only_empties_names_in_other_scripts(self):
        def plain_only(text):
            """A key that some reach for: take the text apart, and keep the plain characters."""
            return "".join(char for char in unicodedata.normalize("NFKD", text).casefold() if char.isascii()).strip()

        self.assertEqual([plain_only("Jos\u00e9 Pe\u00f1a"), plain_only("Jose Pena")], ["jose pena", "jose pena"], "it brings a name and the name without its accents together")
        greek, chinese, other = "\u0396\u03c9\u03ae \u03a1\u03ae\u03b3\u03b1", "\u738b\u82b3", "\u674e\u5a1c"
        self.assertEqual([plain_only(greek), plain_only(chinese), plain_only(other)], ["", "", ""], "and every name in another script becomes the empty key: all of them are one customer")
        self.assertEqual(len({key(greek), key(chinese), key(other)}), 3, "the key of the lesson keeps them apart")
        self.assertEqual(key("\u0396\u03a9\u0389 \u03a1\u0389\u0393\u0391"), key(greek), "and brings the capitals of the Greek name to the same key")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(RECORDS)
        first = group(RECORDS, key)
        first[KEYS[0]].append("changed")
        self.assertEqual(group(RECORDS, key), CUSTOMERS, "every call builds new lists")
        self.assertEqual(RECORDS, before)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its visible replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def visible(text):")
        end = starter.index("def worked_key(text):")
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a byte order mark at the start is removed, so that 'Max' is left; got '\\ufeffMax'\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual(starter.visible("  \ufeffMax "), "  \ufeffMax ", "as shipped, a text comes back as it came")

    def test_starter_check_catches_a_version_that_cleans_only_the_ends(self):
        wrong = 'def visible(text):\n    return text.strip("".join(INVISIBLE))'
        self.assertEqual(self.first_line_of(wrong), "NOT OK: a mark inside a text is removed too, and not only at its ends; got 'Max\\u200b Berg'")

    def test_starter_check_catches_a_version_that_removes_each_mark_once(self):
        wrong = 'def visible(text):\n    for mark in INVISIBLE:\n        text = text.replace(mark, "", 1)\n    return text'
        self.assertEqual(self.first_line_of(wrong), "NOT OK: every occurrence of a mark is removed, and not only the first; got 'Griffin\\xad Shaw'")

    def test_starter_check_catches_a_version_that_keeps_plain_characters_only(self):
        wrong = 'def visible(text):\n    kept = ""\n    for char in text:\n        if char.isascii():\n            kept += char\n    return kept'
        self.assertEqual(self.first_line_of(wrong), "NOT OK: nothing else is removed: letters with accents and spaces stay; got 'Jos Pea'")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def visible(text):
    kept = ""
    for char in text:
        if char not in INVISIBLE:
            kept += char
    return kept'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_removes_the_marks_first_and_nothing_else(self):
        visible = practice_answer.visible
        self.assertEqual([practice_answer.RECORDS, practice_answer.INVISIBLE], [RECORDS, ["\ufeff", "\u200b", "\u00ad"]], "the practice has the names of the worked example")
        self.assertEqual(practice_answer.MORE, [("c13", "\ufeffMax Berg"), ("c14", "Zo\u00eb\u200b Lambert"), ("c15", "Grif\u00adfin Shaw")])
        self.assertEqual([visible("\ufeffMax"), visible("Max\u200b Berg"), visible("Grif\u00adfin\u00ad Shaw"), visible("\u200b\ufeff\u00ad"), visible("")], ["Max", "Max Berg", "Griffin Shaw", "", ""])
        for name in NAMES:
            self.assertEqual(visible(name), name, "a name without marks comes back as it came")
        self.assertEqual(visible("a\u200db"), "a\u200db", "only the listed characters are removed: a joiner that some scripts need is kept")
        self.assertEqual(practice_answer.worked_key(NAMES[7]), key(NAMES[7]))
        self.assertEqual(practice_answer.key("e\u200b\u0301"), "\u00e9", "the marks go first, so that a letter and its accent can join")
        self.assertEqual(visible(squeeze(fold_case(one_form("e\u200b\u0301")))), "e\u0301", "removed last, they would leave the two apart")
        greek = "\u03b1\u0345\u200b\u0313"      # a Greek letter with two accents, and a mark between them
        self.assertEqual(practice_answer.key(greek), key("\u03b1\u0345\u0313"), "with the mark gone first, the accents can be put in their order")
        self.assertNotEqual(squeeze(fold_case(visible(one_form(greek)))), key("\u03b1\u0345\u0313"), "removed after the first step, it has kept them out of order")
        records = RECORDS + practice_answer.MORE
        self.assertEqual([len(practice_answer.group(records, practice_answer.worked_key)), len(practice_answer.group(records, practice_answer.key))], [8, 5])
        self.assertEqual(practice_answer.group(records, practice_answer.key),
                         {KEYS[0]: ["c01", "c02", "c03"], KEYS[1]: ["c04", "c05", "c14"], KEYS[2]: ["c06", "c07", "c08"], KEYS[3]: ["c09", "c10", "c15"], KEYS[4]: ["c11", "c12", "c13"]})

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def visible(text):"))
        self.assertEqual(segment(answer, "def worked_key(text):"), segment(starter, "def worked_key(text):"))
        self.assertEqual(segment(starter, "RECORDS = [", "MORE = ["), segment(text, "RECORDS = [", "def key_shipped("), "the practice has the names of the worked example")
        self.assertEqual(segment(starter, "def one_form(", "def visible("), segment(text, "def one_form(", "def key("), "and its three steps")
        self.assertEqual(segment(starter, "def group(", 'if __name__ == "__main__":'), segment(text, "def group(", 'if __name__ == "__main__":'), "and its group")
        self.assertIn('    """Your change goes here. As shipped the text comes back as it came."""\n    return text\n', starter)


def derive_trace(data=None):
    """Everything the animation shows, from the real functions: every name as
    ascii shows it, its group as shipped, its text and its group after each
    step of the key, whether its customer is in one group there, and the
    practice variation. Groups are numbered from one in the order in which
    they are first seen. Of the lesson's own names, or of any input of the
    same keys, whose records and whose practice's three more names the real
    functions are given in place of the lesson's."""
    if data is None:
        records, everyone = RECORDS, practice_answer.RECORDS + practice_answer.MORE
    else:
        records = [tuple(record) for record in data["records"]]
        everyone = records + [tuple(record) for record in data["practice"]["more"]]
    names = [name for record_id, name in records]

    def numbers(make_key):
        order = list(group(records, make_key))
        return [order.index(make_key(name)) + 1 for name in names]

    def whole(groups, customers):
        """For each record, whether every record of its customer has its group, and nobody else has."""
        return [[other for other, number in enumerate(groups) if number == groups[place]] == [other for other, number in enumerate(customers) if number == customers[place]]
                for place in range(len(groups))]

    def folded(text):
        return fold_case(one_form(text))

    steps = [("one form", one_form), ("case folded", folded), ("spaces squeezed", key)]
    customers = numbers(key)
    shipped = numbers(key_shipped)
    shipped_whole = whole(shipped, customers)
    stepped = [(numbers(make), whole(numbers(make), customers)) for label, make in steps]
    return {
        "records": [{"id": record_id, "shown": ascii(name), "length": len(name), "customer": customers[place],
                     "shipped": {"group": shipped[place], "whole": shipped_whole[place]},
                     "steps": [{"text": ascii(make(name)), "group": stepped[index][0][place], "whole": stepped[index][1][place]} for index, (label, make) in enumerate(steps)]}
                    for place, (record_id, name) in enumerate(records)],
        "labels": [label for label, make in steps],
        "counts": {"exported": len(group(records, str)), "shipped": len(group(records, key_shipped)), "steps": [len(group(records, make)) for label, make in steps]},
        "keys": [ascii(name_key) for name_key in group(records, key)],
        "practice": {"conversations": len(everyone), "before": len(practice_answer.group(everyone, practice_answer.worked_key)),
                     "after": len(practice_answer.group(everyone, practice_answer.key))},
    }


# The limits of the figure (textKeysModel.js), mirrored in its order: the model refuses, with the first limit an input
# breaks, any names whose story its captions cannot tell truthfully or whose picture it cannot hold.
PREFIX = "these names cannot be drawn truthfully: "
INPUT = ["records", "practice"]
COUNT = 12          # the title counts twelve names
MORE = 3            # and the caption of the practice three more
INVISIBLE = ["\ufeff", "\u200b", "\u00ad"]       # what the practice answer removes: no other name holds one
ID = 5              # the longest id, which ends at least 2 px before the names
NAME = 27           # the longest name as ascii writes it, which ends at least 2 px before the text of its key
TEXT = 28           # the longest text after a step, which ends at least 2 px before the box of its group as shipped
# The characters a name may hold, which JavaScript writes, folds and squeezes as Python does: printable ASCII but the
# apostrophe and the backslash; the Latin letters, signs and marks from U+00A0 to U+024F and from U+0300 to U+036F but
# the soft hyphen, the grapheme joiner and the dotless i; the Latin letters from U+1E00 to U+1EFF but the capital sharp
# s; a tab and the spaces that one form makes plain; the Latin ligatures; and the fullwidth digits and letters.
ALPHABET = re.compile(r"[\t\x20-\x26\x28-\x5b\x5d-\x7e\xa0-\xac\xae-\u0130\u0132-\u024f\u0300-\u034e\u0350-\u036f\u1e00-\u1e9d\u1e9f-\u1eff"
                      r"\u2000-\u200a\u202f\u205f\u3000\ufb00-\ufb06\uff10-\uff19\uff21-\uff3a\uff41-\uff5a]")
LIMITS = ["input", "practice", "count", "more", "record", "id", "unique", "alphabet", "hidden", "name", "text", "customers", "shipped", "form", "capitals", "lines"]
DURATION = {"intro": 4.2, "shipped": 4.6, "form": 4.6, "fold": 4.4, "squeeze": 4.4, "totals": 4.2, "practice": 4.4}
STEP_FUNCTIONS = [one_form, lambda text: fold_case(one_form(text)), key]
FURTHER_CAPTIONS = [
    [
        "12 conversations of 6 customers. Each name is shown as ascii prints it, with every character outside the plain ones as its number.",
        "As shipped, the key was the name without outer spaces and in lower case. It puts the 12 names in 11 groups, where there are 6 customers.",
        "Now the key of the lesson, from the names as exported. Step one, one form: accents join their letters, and other shapes of a character become the plain one. 9 groups are left of 12.",
        "Step two, the case is folded: capitals become small letters, and a sharp s becomes ss. 7 groups are left.",
        "Step three, spaces are squeezed: none at the ends, and one between words. 6 groups are left, one for each customer.",
        "With the rule there are 6 customers, where what shipped counted 11. A customer who is counted twice can land on both sides of a split.",
        "Practice variation: three more names hold characters that cannot be seen. The 15 conversations are 9 customers before the change, and 6 after it.",
    ],
    [
        "12 conversations of 3 customers. Each name is shown as ascii prints it, with every character outside the plain ones as its number.",
        "As shipped, the key was the name without outer spaces and in lower case. It puts the 12 names in 9 groups, where there are 3 customers.",
        "Now the key of the lesson, from the names as exported. Step one, one form: accents join their letters, and other shapes of a character become the plain one. 8 groups are left of 12.",
        "Step two, the case is folded: capitals become small letters. 5 groups are left.",
        "Step three, spaces are squeezed: none at the ends, and one between words. 3 groups are left, one for each customer.",
        "With the rule there are 3 customers, where what shipped counted 9. A customer who is counted twice can land on both sides of a split.",
        "Practice variation: three more names hold characters that cannot be seen. The 15 conversations are 6 customers before the change, and 4 after it.",
    ],
]


def keyed(value, keys):
    """A mapping of exactly these keys, as JSON reads an object."""
    return isinstance(value, dict) and len(value) == len(keys) and all(name in value for name in keys)


def marks(text):
    """The marks of a text, each written after the letter it sits on."""
    return sum(1 for char in text if "\u0300" <= char <= "\u036f")


def lines_of_column(groups):
    """The rows that each line beside a column joins: those of each group of more than one name, in the order first
    seen."""
    members = {}
    for place, number in enumerate(groups):
        members.setdefault(number, []).append(place)
    return [rows for rows in members.values() if len(rows) > 1]


def columns_of(trace):
    """The group of every row in each column: as shipped, and after each step."""
    return [[record["shipped"]["group"] for record in trace["records"]]] + [[record["steps"][step]["group"] for record in trace["records"]] for step in range(3)]


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, INPUT):
        return "input"
    records, practice = data["records"], data["practice"]
    if not (keyed(practice, ["more", "invisible"]) and practice["invisible"] == INVISIBLE):
        return "practice"
    if not (isinstance(records, list) and len(records) == COUNT):
        return "count"
    more = practice["more"]
    if not (isinstance(more, list) and len(more) == MORE):
        return "more"
    everyone = records + more
    if not all(isinstance(record, list) and len(record) == 2 and isinstance(record[0], str) and isinstance(record[1], str) for record in everyone):
        return "record"
    ids = [record_id for record_id, _ in everyone]
    if not all(re.fullmatch(f"[A-Za-z0-9]{{1,{ID}}}", record_id) for record_id in ids):
        return "id"
    if len(set(ids)) < len(ids):
        return "unique"
    if not all(ALPHABET.fullmatch(char) or (place >= COUNT and char in INVISIBLE) for place, (_, name) in enumerate(everyone) for char in name):
        return "alphabet"
    if not all(any(mark in name for mark in INVISIBLE) for _, name in more):
        return "hidden"
    if any(len(ascii(name)) > NAME for _, name in records):
        return "name"
    if any(len(ascii(make(name))) > TEXT for _, name in records for make in STEP_FUNCTIONS):
        return "text"
    trace = derive_trace(data)
    customers = len(trace["keys"])
    if customers < 2:
        return "customers"
    if not trace["counts"]["shipped"] > customers:
        return "shipped"
    names = [name for _, name in records]
    accents = any(marks(unicodedata.normalize("NFC", name)) < marks(name) for name in names)
    shapes = any(one_form(name) != unicodedata.normalize("NFC", name) for name in names)
    if not (accents and shapes):
        return "form"
    if not any(one_form(name).lower() != one_form(name) for name in names):
        return "capitals"
    for groups in columns_of(trace):
        lines = lines_of_column(groups)
        if any(other[0] < line[-1] and line[0] < other[-1] for index, line in enumerate(lines) for other in lines[index + 1:]):
            return "lines"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    found = first_broken(data)
    return [found] if found else []


def captions_of(trace):
    """The figure's seven captions of a trace, with the seconds each is on show, as buildTimeline writes them."""
    counts, practice = trace["counts"], trace["practice"]
    customers = len(trace["keys"])
    rows = len(trace["records"])
    sharp = any("\\xdf" in record["steps"][0]["text"] for record in trace["records"])
    return [
        ("intro", DURATION["intro"], f"{rows} conversations of {customers} customers. Each name is shown as ascii prints it, with every character outside the plain ones as its number."),
        ("shipped", DURATION["shipped"], f"As shipped, the key was the name without outer spaces and in lower case. It puts the {rows} names in {counts['shipped']} groups, where there are {customers} customers."),
        ("form", DURATION["form"], f"Now the key of the lesson, from the names as exported. Step one, one form: accents join their letters, and other shapes of a character become the plain one. {counts['steps'][0]} groups are left of {counts['exported']}."),
        ("fold", DURATION["fold"], f"Step two, the case is folded: capitals become small letters{', and a sharp s becomes ss' if sharp else ''}. {counts['steps'][1]} groups are left."),
        ("squeeze", DURATION["squeeze"], f"Step three, spaces are squeezed: none at the ends, and one between words. {counts['steps'][2]} groups are left, one for each customer."),
        ("totals", DURATION["totals"], f"With the rule there are {counts['steps'][2]} customers, where what shipped counted {counts['shipped']}. A customer who is counted twice can land on both sides of a split."),
        ("practice", DURATION["practice"], f"Practice variation: three more names hold characters that cannot be seen. The {practice['conversations']} conversations are {practice['before']} customers before the change, and {practice['after']} after it."),
    ]


def lines_of(trace):
    """The three lines at the bottom of the finished picture, as drawScene writes them."""
    counts, practice = trace["counts"], trace["practice"]
    customers = len(trace["keys"])
    return [
        f"as shipped, outer spaces removed and lower case: {counts['shipped']} customers are counted, where there are {customers}",
        f"with the rule, one form, case folded, spaces squeezed: {counts['steps'][2]} customers, each with one key",
        f"practice: with three names that hold characters that cannot be seen, {practice['before']} customers before the change and {practice['after']} after",
    ]


GONE = "@gone@"
# Inputs at the edges of the limits: the same list, under the same names, as the node suite's. Each is the lesson's
# names, the six customers' or the three customers' with changes, a path and a value each (GONE takes the name away),
# or a whole input.
# Each is drawn (key None), or refused at the first limit it breaks.
LIMIT_CASES = json.loads(r"""[
  {"name": "no practice", "base": "lesson", "changes": [[["practice"], "@gone@"]], "key": "input"},
  {"name": "no records", "base": "lesson", "changes": [[["records"], "@gone@"]], "key": "input"},
  {"name": "a key the figure does not know", "base": "lesson", "changes": [[["customers"], 5]], "key": "input"},
  {"name": "a third key named __proto__", "base": null, "input": {"records": [["c01", "Jos\u00e9 Pe\u00f1a"], ["c02", "Jose\u0301 Pen\u0303a"], ["c03", "JOS\u00c9 PE\u00d1A"], ["c04", "Zo\u00eb Lambert"], ["c05", "Zo\u00eb\u00a0Lambert"], ["c06", "J\u00f6rg Wei\u00df"], ["c07", "J\u00d6RG WEISS"], ["c08", "  J\u00f6rg  Wei\u00df "], ["c09", "Griffin Shaw"], ["c10", "Gri\ufb03n Shaw"], ["c11", "Max Berg"], ["c12", "max berg "]], "practice": {"more": [["c13", "\ufeffMax Berg"], ["c14", "Zo\u00eb\u200b Lambert"], ["c15", "Grif\u00adfin Shaw"]], "invisible": ["\ufeff", "\u200b", "\u00ad"]}, "__proto__": 1}, "key": "input"},
  {"name": "a list in place of the input", "base": null, "input": [[["c01", "Jos\u00e9 Pe\u00f1a"], ["c02", "Jose\u0301 Pen\u0303a"], ["c03", "JOS\u00c9 PE\u00d1A"], ["c04", "Zo\u00eb Lambert"], ["c05", "Zo\u00eb\u00a0Lambert"], ["c06", "J\u00f6rg Wei\u00df"], ["c07", "J\u00d6RG WEISS"], ["c08", "  J\u00f6rg  Wei\u00df "], ["c09", "Griffin Shaw"], ["c10", "Gri\ufb03n Shaw"], ["c11", "Max Berg"], ["c12", "max berg "]], {"more": [["c13", "\ufeffMax Berg"], ["c14", "Zo\u00eb\u200b Lambert"], ["c15", "Grif\u00adfin Shaw"]], "invisible": ["\ufeff", "\u200b", "\u00ad"]}], "key": "input"},
  {"name": "nothing in place of the input", "base": null, "input": null, "key": "input"},
  {"name": "the practice before the records", "base": null, "input": {"practice": {"more": [["c13", "\ufeffMax Berg"], ["c14", "Zo\u00eb\u200b Lambert"], ["c15", "Grif\u00adfin Shaw"]], "invisible": ["\ufeff", "\u200b", "\u00ad"]}, "records": [["c01", "Jos\u00e9 Pe\u00f1a"], ["c02", "Jose\u0301 Pen\u0303a"], ["c03", "JOS\u00c9 PE\u00d1A"], ["c04", "Zo\u00eb Lambert"], ["c05", "Zo\u00eb\u00a0Lambert"], ["c06", "J\u00f6rg Wei\u00df"], ["c07", "J\u00d6RG WEISS"], ["c08", "  J\u00f6rg  Wei\u00df "], ["c09", "Griffin Shaw"], ["c10", "Gri\ufb03n Shaw"], ["c11", "Max Berg"], ["c12", "max berg "]]}, "key": null},
  {"name": "a practice with nothing that cannot be seen", "base": "lesson", "changes": [[["practice", "invisible"], "@gone@"]], "key": "practice"},
  {"name": "a practice without its more names", "base": "lesson", "changes": [[["practice", "more"], "@gone@"]], "key": "practice"},
  {"name": "the characters that cannot be seen in another order", "base": "lesson", "changes": [[["practice", "invisible"], ["\u200b", "\ufeff", "\u00ad"]]], "key": "practice"},
  {"name": "a zero-width joiner among the characters that cannot be seen", "base": "lesson", "changes": [[["practice", "invisible"], ["\ufeff", "\u200b", "\u00ad", "\u200d"]]], "key": "practice"},
  {"name": "only two characters that cannot be seen", "base": "lesson", "changes": [[["practice", "invisible"], ["\ufeff", "\u200b"]]], "key": "practice"},
  {"name": "a practice with a key more", "base": "lesson", "changes": [[["practice", "visible"], []]], "key": "practice"},
  {"name": "the practice written as a list", "base": "lesson", "changes": [[["practice"], [[["c13", "\ufeffMax Berg"], ["c14", "Zo\u00eb\u200b Lambert"], ["c15", "Grif\u00adfin Shaw"]], ["\ufeff", "\u200b", "\u00ad"]]]], "key": "practice"},
  {"name": "the practice written as text", "base": "lesson", "changes": [[["practice"], "three more"]], "key": "practice"},
  {"name": "a practice with a key named __proto__", "base": null, "input": {"records": [["c01", "Jos\u00e9 Pe\u00f1a"], ["c02", "Jose\u0301 Pen\u0303a"], ["c03", "JOS\u00c9 PE\u00d1A"], ["c04", "Zo\u00eb Lambert"], ["c05", "Zo\u00eb\u00a0Lambert"], ["c06", "J\u00f6rg Wei\u00df"], ["c07", "J\u00d6RG WEISS"], ["c08", "  J\u00f6rg  Wei\u00df "], ["c09", "Griffin Shaw"], ["c10", "Gri\ufb03n Shaw"], ["c11", "Max Berg"], ["c12", "max berg "]], "practice": {"more": [["c13", "\ufeffMax Berg"], ["c14", "Zo\u00eb\u200b Lambert"], ["c15", "Grif\u00adfin Shaw"]], "invisible": ["\ufeff", "\u200b", "\u00ad"], "__proto__": 1}}, "key": "practice"},
  {"name": "eleven records", "base": "lesson", "changes": [[["records"], [["c01", "Jos\u00e9 Pe\u00f1a"], ["c02", "Jose\u0301 Pen\u0303a"], ["c03", "JOS\u00c9 PE\u00d1A"], ["c04", "Zo\u00eb Lambert"], ["c05", "Zo\u00eb\u00a0Lambert"], ["c06", "J\u00f6rg Wei\u00df"], ["c07", "J\u00d6RG WEISS"], ["c08", "  J\u00f6rg  Wei\u00df "], ["c09", "Griffin Shaw"], ["c10", "Gri\ufb03n Shaw"], ["c11", "Max Berg"]]]], "key": "count"},
  {"name": "thirteen records", "base": "lesson", "changes": [[["records"], [["c01", "Jos\u00e9 Pe\u00f1a"], ["c02", "Jose\u0301 Pen\u0303a"], ["c03", "JOS\u00c9 PE\u00d1A"], ["c04", "Zo\u00eb Lambert"], ["c05", "Zo\u00eb\u00a0Lambert"], ["c06", "J\u00f6rg Wei\u00df"], ["c07", "J\u00d6RG WEISS"], ["c08", "  J\u00f6rg  Wei\u00df "], ["c09", "Griffin Shaw"], ["c10", "Gri\ufb03n Shaw"], ["c11", "Max Berg"], ["c12", "max berg "], ["c99", "Max Berg"]]]], "key": "count"},
  {"name": "no record", "base": "lesson", "changes": [[["records"], []]], "key": "count"},
  {"name": "the records written as an object", "base": "lesson", "changes": [[["records"], {"c01": "Jos\u00e9 Pe\u00f1a", "c02": "Jose\u0301 Pen\u0303a", "c03": "JOS\u00c9 PE\u00d1A", "c04": "Zo\u00eb Lambert", "c05": "Zo\u00eb\u00a0Lambert", "c06": "J\u00f6rg Wei\u00df", "c07": "J\u00d6RG WEISS", "c08": "  J\u00f6rg  Wei\u00df ", "c09": "Griffin Shaw", "c10": "Gri\ufb03n Shaw", "c11": "Max Berg", "c12": "max berg "}]], "key": "count"},
  {"name": "the records as nothing", "base": "lesson", "changes": [[["records"], null]], "key": "count"},
  {"name": "two more names", "base": "lesson", "changes": [[["practice", "more"], [["c13", "\ufeffMax Berg"], ["c14", "Zo\u00eb\u200b Lambert"]]]], "key": "more"},
  {"name": "four more names", "base": "lesson", "changes": [[["practice", "more"], [["c13", "\ufeffMax Berg"], ["c14", "Zo\u00eb\u200b Lambert"], ["c15", "Grif\u00adfin Shaw"], ["c16", "\u200bJos\u00e9 Pe\u00f1a"]]]], "key": "more"},
  {"name": "the more names written as text", "base": "lesson", "changes": [[["practice", "more"], "c13 c14 c15"]], "key": "more"},
  {"name": "a record of three", "base": "lesson", "changes": [[["records", 0], ["c01", "Jos\u00e9 Pe\u00f1a", "vip"]]], "key": "record"},
  {"name": "a record of one", "base": "lesson", "changes": [[["records", 0], ["c01"]]], "key": "record"},
  {"name": "a record with a number for its id", "base": "lesson", "changes": [[["records", 0, 0], 1]], "key": "record"},
  {"name": "a record whose name is nothing", "base": "lesson", "changes": [[["records", 0, 1], null]], "key": "record"},
  {"name": "a record whose name is a list", "base": "lesson", "changes": [[["records", 0, 1], ["Jos\u00e9", "Pe\u00f1a"]]], "key": "record"},
  {"name": "a record written as an object", "base": "lesson", "changes": [[["records", 0], {"id": "c01", "name": "Jos\u00e9 Pe\u00f1a"}]], "key": "record"},
  {"name": "a record written as text", "base": "lesson", "changes": [[["records", 0], "c01 Jos\u00e9 Pe\u00f1a"]], "key": "record"},
  {"name": "a practice record with a number for its name", "base": "lesson", "changes": [[["practice", "more", 0, 1], 13]], "key": "record"},
  {"name": "a practice record of three", "base": "lesson", "changes": [[["practice", "more", 1], ["c14", "Zo\u00eb\u200b Lambert", "x"]]], "key": "record"},
  {"name": "an id of 5 characters", "base": "lesson", "changes": [[["records", 0, 0], "c0001"]], "key": null},
  {"name": "an id of 6 characters", "base": "lesson", "changes": [[["records", 0, 0], "c00001"]], "key": "id"},
  {"name": "an id of one character", "base": "lesson", "changes": [[["records", 0, 0], "a"]], "key": null},
  {"name": "an empty id", "base": "lesson", "changes": [[["records", 0, 0], ""]], "key": "id"},
  {"name": "an id with a hyphen", "base": "lesson", "changes": [[["records", 0, 0], "c-01"]], "key": "id"},
  {"name": "an id with a space", "base": "lesson", "changes": [[["records", 0, 0], "c 01"]], "key": "id"},
  {"name": "an id with an accent", "base": "lesson", "changes": [[["records", 0, 0], "\u00e901"]], "key": "id"},
  {"name": "an id with a line feed after it", "base": "lesson", "changes": [[["records", 0, 0], "c01\n"]], "key": "id"},
  {"name": "an id of fullwidth digits", "base": "lesson", "changes": [[["records", 0, 0], "c\uff10\uff11"]], "key": "id"},
  {"name": "a practice id of 6 characters", "base": "lesson", "changes": [[["practice", "more", 0, 0], "c00013"]], "key": "id"},
  {"name": "ids of capitals and digits", "base": "lesson", "changes": [[["records", 0, 0], "A1"], [["records", 1, 0], "ZZ99"]], "key": null},
  {"name": "two records with one id", "base": "lesson", "changes": [[["records", 1, 0], "c01"]], "key": "unique"},
  {"name": "a practice id that a record has", "base": "lesson", "changes": [[["practice", "more", 0, 0], "c12"]], "key": "unique"},
  {"name": "two practice records with one id", "base": "lesson", "changes": [[["practice", "more", 1, 0], "c13"]], "key": "unique"},
  {"name": "two ids that differ in case only", "base": "lesson", "changes": [[["records", 1, 0], "C01"], [["records", 0, 0], "c01"]], "key": null},
  {"name": "U+0026 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg &"]], "key": null},
  {"name": "U+0027 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg '"]], "key": "alphabet"},
  {"name": "U+0028 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg ("]], "key": null},
  {"name": "U+005B after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg ["]], "key": null},
  {"name": "U+005C after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \\"]], "key": "alphabet"},
  {"name": "U+005D after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg ]"]], "key": null},
  {"name": "U+007E after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg ~"]], "key": null},
  {"name": "U+007F after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u007f"]], "key": "alphabet"},
  {"name": "U+0085 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u0085"]], "key": "alphabet"},
  {"name": "U+009F after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u009f"]], "key": "alphabet"},
  {"name": "U+00A0 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u00a0"]], "key": null},
  {"name": "U+00AC after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u00ac"]], "key": null},
  {"name": "U+00AD after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u00ad"]], "key": "alphabet"},
  {"name": "U+00AE after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u00ae"]], "key": null},
  {"name": "U+0130 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u0130"]], "key": null},
  {"name": "U+0131 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u0131"]], "key": "alphabet"},
  {"name": "U+0132 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u0132"]], "key": null},
  {"name": "U+024F after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u024f"]], "key": null},
  {"name": "U+0250 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u0250"]], "key": "alphabet"},
  {"name": "U+02BC after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u02bc"]], "key": "alphabet"},
  {"name": "U+0300 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u0300"]], "key": null},
  {"name": "U+034E after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u034e"]], "key": null},
  {"name": "U+034F after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u034f"]], "key": "alphabet"},
  {"name": "U+0350 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u0350"]], "key": null},
  {"name": "U+036F after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u036f"]], "key": null},
  {"name": "U+0370 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u0370"]], "key": "alphabet"},
  {"name": "U+03A3 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u03a3"]], "key": "alphabet"},
  {"name": "U+1DFF after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u1dff"]], "key": "alphabet"},
  {"name": "U+1E00 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u1e00"]], "key": null},
  {"name": "U+1E9D after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u1e9d"]], "key": null},
  {"name": "U+1E9E after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u1e9e"]], "key": "alphabet"},
  {"name": "U+1E9F after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u1e9f"]], "key": null},
  {"name": "U+1EFF after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u1eff"]], "key": null},
  {"name": "U+1F00 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u1f00"]], "key": "alphabet"},
  {"name": "U+2000 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u2000"]], "key": null},
  {"name": "U+200A after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u200a"]], "key": null},
  {"name": "U+200B after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u200b"]], "key": "alphabet"},
  {"name": "U+2028 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u2028"]], "key": "alphabet"},
  {"name": "U+202F after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u202f"]], "key": null},
  {"name": "U+205F after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u205f"]], "key": null},
  {"name": "U+2060 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u2060"]], "key": "alphabet"},
  {"name": "U+3000 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u3000"]], "key": null},
  {"name": "U+3001 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u3001"]], "key": "alphabet"},
  {"name": "U+FB00 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \ufb00"]], "key": null},
  {"name": "U+FB06 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \ufb06"]], "key": null},
  {"name": "U+FB07 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \ufb07"]], "key": "alphabet"},
  {"name": "U+FEFF after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \ufeff"]], "key": "alphabet"},
  {"name": "U+FF01 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff01"]], "key": "alphabet"},
  {"name": "U+FF07 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff07"]], "key": "alphabet"},
  {"name": "U+FF0F after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff0f"]], "key": "alphabet"},
  {"name": "U+FF10 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff10"]], "key": null},
  {"name": "U+FF19 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff19"]], "key": null},
  {"name": "U+FF1A after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff1a"]], "key": "alphabet"},
  {"name": "U+FF20 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff20"]], "key": "alphabet"},
  {"name": "U+FF21 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff21"]], "key": null},
  {"name": "U+FF3A after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff3a"]], "key": null},
  {"name": "U+FF3B after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff3b"]], "key": "alphabet"},
  {"name": "U+FF3C after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff3c"]], "key": "alphabet"},
  {"name": "U+FF40 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff40"]], "key": "alphabet"},
  {"name": "U+FF41 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff41"]], "key": null},
  {"name": "U+FF5A after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff5a"]], "key": null},
  {"name": "U+FF5B after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff5b"]], "key": "alphabet"},
  {"name": "a tab inside a name", "base": "lesson", "changes": [[["records", 11, 1], "max\tberg "]], "key": null},
  {"name": "a line feed inside a name", "base": "lesson", "changes": [[["records", 11, 1], "max\nberg "]], "key": "alphabet"},
  {"name": "a Greek name", "base": "lesson", "changes": [[["records", 11, 1], "\u0396\u03c9\u03ae"]], "key": "alphabet"},
  {"name": "a Cyrillic letter that looks like a Latin one", "base": "lesson", "changes": [[["records", 11, 1], "M\u0430x Berg"]], "key": "alphabet"},
  {"name": "a face after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \ud83d\ude00"]], "key": "alphabet"},
  {"name": "a lone surrogate after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \ud800"]], "key": "alphabet"},
  {"name": "a byte order mark in a practice name, where it belongs", "base": "lesson", "changes": [[["practice", "more", 1, 1], "\ufeffZo\u00eb Lambert"]], "key": null},
  {"name": "a zero-width joiner in a practice name", "base": "lesson", "changes": [[["practice", "more", 0, 1], "\ufeffMax\u200d Berg"]], "key": "alphabet"},
  {"name": "an apostrophe in a practice name", "base": "lesson", "changes": [[["practice", "more", 0, 1], "\ufeffMax O'Berg"]], "key": "alphabet"},
  {"name": "a practice name with nothing that cannot be seen", "base": "lesson", "changes": [[["practice", "more", 0, 1], "Max Berg"]], "key": "hidden"},
  {"name": "the last practice name with nothing that cannot be seen", "base": "lesson", "changes": [[["practice", "more", 2, 1], "Griffin Shaw"]], "key": "hidden"},
  {"name": "a practice name of nothing but a byte order mark", "base": "lesson", "changes": [[["practice", "more", 0, 1], "\ufeff"]], "key": null},
  {"name": "a practice name with all three", "base": "lesson", "changes": [[["practice", "more", 0, 1], "\ufeffMax\u200b Be\u00adrg"]], "key": null},
  {"name": "a practice name of 40 characters, which is not drawn", "base": "lesson", "changes": [[["practice", "more", 0, 1], "\ufeffMaximilian BergMaximilian Bergensteiner"]], "key": null},
  {"name": "a name of 27 characters as ascii writes it", "base": "lesson", "changes": [[["records", 11, 1], "max berg                 "]], "key": null},
  {"name": "a name of 28 characters as ascii writes it", "base": "lesson", "changes": [[["records", 11, 1], "max berg                  "]], "key": "name"},
  {"name": "a name of 27 characters with escapes", "base": "lesson", "changes": [[["records", 11, 1], "Max\u00a0Berg\u00a0\u00e9\u00e9ab"]], "key": null},
  {"name": "a name of 28 characters with escapes", "base": "lesson", "changes": [[["records", 11, 1], "Max\u00a0Berg\u00a0\u00e9\u00e9abc"]], "key": "name"},
  {"name": "an empty name", "base": "lesson", "changes": [[["records", 11, 1], ""]], "key": null},
  {"name": "a name of spaces only", "base": "lesson", "changes": [[["records", 11, 1], "   "]], "key": null},
  {"name": "a name whose text after step one is 28 characters", "base": "lesson", "changes": [[["records", 11, 1], "max bergaa\u00bc\u00bc"]], "key": null},
  {"name": "a name whose text after step one is 29 characters", "base": "lesson", "changes": [[["records", 11, 1], "max bergaaa\u00bc\u00bc"]], "key": "text"},
  {"name": "a name whose text after step two is 29 characters", "base": "lesson", "changes": [[["records", 11, 1], "Ali \u0130\u0130 Bergmann"]], "key": "text"},
  {"name": "a name whose text after step two is 28 characters", "base": "lesson", "changes": [[["records", 11, 1], "Ali \u0130\u0130 Bergman"]], "key": null},
  {"name": "a ligature that is shorter once plain", "base": "lesson", "changes": [[["records", 11, 1], "\ufb03\ufb03\ufb03 Shaw"]], "key": null},
  {"name": "twelve names of one customer", "base": null, "input": {"records": [["r01", "Max Berg"], ["r02", "max berg "], ["r03", "MAX BERG"], ["r04", "Max  Berg"], ["r05", "Max\u00a0Berg"], ["r06", " max berg"], ["r07", "\uff2dax Berg"], ["r08", "Max Berg"], ["r09", "MAX  BERG"], ["r10", "max\tberg"], ["r11", "Max Berg  "], ["r12", "Max Berg"]], "practice": {"more": [["c13", "\ufeffMax Berg"], ["c14", "Zo\u00eb\u200b Lambert"], ["c15", "Grif\u00adfin Shaw"]], "invisible": ["\ufeff", "\u200b", "\u00ad"]}}, "key": "customers"},
  {"name": "twelve names of two customers", "base": null, "input": {"records": [["r01", "Ren\u00e9e Dubois"], ["r02", "Rene\u0301e Dubois"], ["r03", "REN\u00c9E DUBOIS"], ["r04", "Ren\u00e9e  Dubois"], ["r05", "Ren\u00e9e\u00a0Dubois"], ["r06", " ren\u00e9e dubois"], ["r07", "Lena Strau\u00df"], ["r08", "lena strau\u00df"], ["r09", "LENA STRAUSS"], ["r10", "Lena Strauss"], ["r11", "Lena\u3000Strau\u00df"], ["r12", "Lena  Strau\u00df"]], "practice": {"more": [["c33", "\ufeffKwame Mensah"], ["c34", "Amara\u200b Okafor"], ["c35", "Sofia Lind\u00adqvist"]], "invisible": ["\ufeff", "\u200b", "\u00ad"]}}, "key": null},
  {"name": "every customer written one way only", "base": "lesson", "changes": [[["records", 0, 1], "Jos\u00e9 Pe\u00f1a"], [["records", 1, 1], "Zo\u00eb Lambert"], [["records", 2, 1], "J\u00f6rg Wei\u00df"], [["records", 3, 1], "Griffin Shaw"], [["records", 4, 1], "Max Berg"], [["records", 5, 1], "Ren\u00e9e Dubois"], [["records", 6, 1], "Lena Strau\u00df"], [["records", 7, 1], "Amara Okafor"], [["records", 8, 1], "Kwame Mensah"], [["records", 9, 1], "Emi Sato"], [["records", 10, 1], "Tar\u014d Yamada"], [["records", 11, 1], "Sofia Lindqvist"]], "key": "shipped"},
  {"name": "two ways of writing each name that the key that shipped joins", "base": null, "input": {"records": [["r01", "Rene\u0301e Dubois"], ["r02", "RENE\u0301E DUBOIS"], ["r03", "So\ufb01a Lindqvist"], ["r04", "SO\ufb01A LINDQVIST"], ["r05", "Amara Okafor"], ["r06", " amara okafor "], ["r07", "Kwame\u00a0Mensah"], ["r08", "KWAME\u00a0MENSAH"], ["r09", "Emi Sato"], ["r10", "emi sato"], ["r11", "Lena Strau\u00df"], ["r12", "lena strau\u00df"]], "practice": {"more": [["c33", "\ufeffKwame Mensah"], ["c34", "Amara\u200b Okafor"], ["c35", "Sofia Lind\u00adqvist"]], "invisible": ["\ufeff", "\u200b", "\u00ad"]}}, "key": "shipped"},
  {"name": "one more group as shipped than customers", "base": null, "input": {"records": [["r01", "Rene\u0301e Dubois"], ["r02", "RENE\u0301E DUBOIS"], ["r03", "So\ufb01a Lindqvist"], ["r04", "SO\ufb01A LINDQVIST"], ["r05", "Amara Okafor"], ["r06", " amara okafor "], ["r07", "Kwame\u00a0Mensah"], ["r08", "KWAME\u00a0MENSAH"], ["r09", "Emi Sato"], ["r10", "emi sato"], ["r11", "Lena Strau\u00df"], ["r12", "LENA STRAUSS"]], "practice": {"more": [["c33", "\ufeffKwame Mensah"], ["c34", "Amara\u200b Okafor"], ["c35", "Sofia Lind\u00adqvist"]], "invisible": ["\ufeff", "\u200b", "\u00ad"]}}, "key": null},
  {"name": "no accent apart from its letter", "base": "lesson", "changes": [[["records", 1, 1], "Jos\u00e9 Pe\u00f1a"]], "key": "form"},
  {"name": "no other shape of a character", "base": "lesson", "changes": [[["records", 4, 1], "Zo\u00eb  Lambert"], [["records", 9, 1], "GRIFFIN SHAW"]], "key": "form"},
  {"name": "neither an accent apart nor another shape", "base": "lesson", "changes": [[["records", 1, 1], "Jos\u00e9 Pe\u00f1a"], [["records", 4, 1], "Zo\u00eb  Lambert"], [["records", 9, 1], "GRIFFIN SHAW"]], "key": "form"},
  {"name": "an accent that joins only a fullwidth letter made plain", "base": "lesson", "changes": [[["records", 1, 1], "Jos\uff45\u0301 Pe\u00f1a"], [["records", 4, 1], "Zo\u00eb  Lambert"], [["records", 9, 1], "GRIFFIN SHAW"]], "key": "form"},
  {"name": "the one accent apart on a capital", "base": "lesson", "changes": [[["records", 1, 1], "JOSE\u0301 PE\u00d1A"], [["records", 4, 1], "Zo\u00eb  Lambert"]], "key": null},
  {"name": "the one other shape a fullwidth letter", "base": "lesson", "changes": [[["records", 4, 1], "Zo\u00eb  Lambert"], [["records", 9, 1], "Gri\uff46\uff46in Shaw"]], "key": null},
  {"name": "the one other shape a superscript two", "base": "lesson", "changes": [[["records", 4, 1], "Zo\u00eb  Lambert"], [["records", 9, 1], "GRIFFIN SHAW\u00b2"]], "key": null},
  {"name": "no capital in any name", "base": "lesson", "changes": [[["records", 0, 1], "jos\u00e9 pe\u00f1a"], [["records", 1, 1], "jose\u0301 pen\u0303a"], [["records", 2, 1], "jos\u00e9 pe\u00f1a"], [["records", 3, 1], "zo\u00eb lambert"], [["records", 4, 1], "zo\u00eb\u00a0lambert"], [["records", 5, 1], "j\u00f6rg wei\u00df"], [["records", 6, 1], "j\u00f6rg weiss"], [["records", 7, 1], "  j\u00f6rg  wei\u00df "], [["records", 8, 1], "griffin shaw"], [["records", 9, 1], "gri\ufb03n shaw"], [["records", 10, 1], "max berg"], [["records", 11, 1], "max berg "]], "key": "capitals"},
  {"name": "the one capital a fullwidth one", "base": "lesson", "changes": [[["records", 0, 1], "jos\u00e9 pe\u00f1a"], [["records", 1, 1], "jose\u0301 pen\u0303a"], [["records", 2, 1], "jos\u00e9 pe\u00f1a"], [["records", 3, 1], "zo\u00eb lambert"], [["records", 4, 1], "zo\u00eb\u00a0lambert"], [["records", 5, 1], "j\u00f6rg wei\u00df"], [["records", 6, 1], "j\u00f6rg weiss"], [["records", 7, 1], "  j\u00f6rg  wei\u00df "], [["records", 8, 1], "griffin shaw"], [["records", 9, 1], "gri\ufb03n shaw"], [["records", 10, 1], "max berg"], [["records", 11, 1], "max berg "], [["records", 10, 1], "\uff2dax berg"]], "key": null},
  {"name": "the one capital a dotted I", "base": "lesson", "changes": [[["records", 0, 1], "jos\u00e9 pe\u00f1a"], [["records", 1, 1], "jose\u0301 pen\u0303a"], [["records", 2, 1], "jos\u00e9 pe\u00f1a"], [["records", 3, 1], "zo\u00eb lambert"], [["records", 4, 1], "zo\u00eb\u00a0lambert"], [["records", 5, 1], "j\u00f6rg wei\u00df"], [["records", 6, 1], "j\u00f6rg weiss"], [["records", 7, 1], "  j\u00f6rg  wei\u00df "], [["records", 8, 1], "griffin shaw"], [["records", 9, 1], "gri\ufb03n shaw"], [["records", 10, 1], "max berg"], [["records", 11, 1], "max berg "], [["records", 10, 1], "max berg\u0130"]], "key": null},
  {"name": "two lines that cross after the fold", "base": "lesson", "changes": [[["records", 2], ["c04", "Zo\u00eb Lambert"]], [["records", 3], ["c03", "JOS\u00c9 PE\u00d1A"]]], "key": "lines"},
  {"name": "a line inside another after the squeeze", "base": "lesson", "changes": [[["records", 1], ["c04", "Zo\u00eb Lambert"]], [["records", 2], ["c05", "Zo\u00eb\u00a0Lambert"]], [["records", 3], ["c02", "Jose\u0301 Pen\u0303a"]], [["records", 4], ["c03", "JOS\u00c9 PE\u00d1A"]]], "key": "lines"},
  {"name": "two lines that cross as shipped", "base": "six", "changes": [[["records", 2], ["c24", "NGUY\u1ec4N V\u0102N MINH"]], [["records", 3], ["c23", "Nguy\u1ec5n V\u0103n Minh"]]], "key": null},
  {"name": "the Vietnamese names apart", "base": "six", "changes": [[["records", 1], ["c23", "Nguy\u1ec5n V\u0103n Minh"]], [["records", 2], ["c22", "Rene\u0301e Dubois"]]], "key": "lines"},
  {"name": "names of one customer next to each other", "base": "lesson", "changes": [[["records", 1], ["c03", "JOS\u00c9 PE\u00d1A"]], [["records", 2], ["c02", "Jose\u0301 Pen\u0303a"]]], "key": null},
  {"name": "a line past a name of another customer as shipped", "base": "three", "changes": [[["records", 2], ["c45", "Emi Sato"]], [["records", 4], ["c43", "TAR\u014c YAMADA"]]], "key": "lines"},
  {"name": "the six customers without the sharp s", "base": "six", "changes": [[["records", 6, 1], "Lena Strauss"]], "key": null},
  {"name": "a sharp s only in a practice name", "base": "three", "changes": [[["practice", "more", 1, 1], "Emi\u200b Sato\u00df"]], "key": null},
  {"name": "the three customers with a sharp s", "base": "three", "changes": [[["records", 4, 1], "Emi Sat\u00df"], [["records", 5, 1], "\uff25mi Sat\u00df"], [["records", 6, 1], "EMI SATSS"], [["records", 7, 1], "Emi\tSatss"]], "key": null},
  {"name": "two records with the same name", "base": "lesson", "changes": [[["records", 11, 1], "Max Berg"]], "key": null}
]""")


def input_of(case):
    """The input of an edge case: its base with its changes made, or its whole input."""
    if case["base"] is None:
        return copy.deepcopy(case["input"])
    lesson = json.loads((FIXTURES / "names.json").read_text(encoding="utf-8"))
    six, three = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    data = copy.deepcopy({"lesson": lesson, "six": six, "three": three}[case["base"]])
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
    def test_names_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "names.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"records": [list(record) for record in RECORDS], "practice": {"more": [list(record) for record in practice_answer.MORE], "invisible": practice_answer.INVISIBLE}})
        self.assertTrue((FIXTURES / "names.json").read_text(encoding="utf-8").isascii(), "the fixture is written with escapes too")

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


PUBLISHED_CAPTIONS = [
    "12 conversations of 5 customers. Each name is shown as ascii prints it, with every character outside the plain ones as its number.",
    "As shipped, the key was the name without outer spaces and in lower case. It puts the 12 names in 10 groups, where there are 5 customers.",
    "Now the key of the lesson, from the names as exported. Step one, one form: accents join their letters, and other shapes of a character become the plain one. 9 groups are left of 12.",
    "Step two, the case is folded: capitals become small letters, and a sharp s becomes ss. 7 groups are left.",
    "Step three, spaces are squeezed: none at the ends, and one between words. 5 groups are left, one for each customer.",
    "With the rule there are 5 customers, where what shipped counted 10. A customer who is counted twice can land on both sides of a split.",
    "Practice variation: three more names hold characters that cannot be seen. The 15 conversations are 8 customers before the change, and 5 after it.",
]
# The sweep of the count tests, the same in both suites: the lesson's names with each of 636 characters after the last
# name; with 23 ids for the first record; each of the three sets of names turned round by 0 to 11 rows; each with two
# neighbouring records swapped; the lesson's practice with its first name each of the lesson's twelve after a byte
# order mark; the last name with 0 to 20 spaces more; and the last name with 0 to 6 fractions of a quarter.
SWEEP_KINDS = ("appended", "id", "turned", "swapped", "practice", "padded", "quarters")
SWEEP_POINTS = [point for low, high in ((0x00, 0x17F), (0x300, 0x36F), (0x1E9B, 0x1EA0), (0x2000, 0x200F), (0x2028, 0x202F), (0x205F, 0x2064), (0x3000, 0x3000),
                                        (0xFB00, 0xFB07), (0xFEFF, 0xFEFF), (0xFF01, 0xFF5E)) for point in range(low, high + 1)]
SWEEP_IDS = ["", "c", "c0", "c01", "c001", "c0001", "c00001", "C01", "c-1", "c_1", "c.1", "c 1", "c01 ", "\u00e91", "c\u0660\u0661", "c\uff10\uff11", "12345", "123456",
             "abcde", "abcdef", "c02", "c13", "c99"]


def own_names():
    """The lesson's own input, as the fixture holds it."""
    return json.loads((FIXTURES / "names.json").read_text(encoding="utf-8"))


def sweep_inputs():
    """Every input of the sweep, with its kind and what it is."""
    lesson = own_names()
    six, three = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    sets = [("the lesson's names", lesson), ("the six customers", six), ("the three customers", three)]

    def changed(base, change):
        data = copy.deepcopy(base)
        change(data)
        return data

    def swapped(data, place):
        data["records"][place], data["records"][place + 1] = data["records"][place + 1], data["records"][place]

    for point in SWEEP_POINTS:
        yield "appended", f"the lesson's names with U+{point:04X} after the last name", changed(lesson, lambda data: data["records"][11].__setitem__(1, "max berg " + chr(point)))
    for record_id in SWEEP_IDS:
        yield "id", f"the lesson's names with the id {json.dumps(record_id, ensure_ascii=False)} for the first", changed(lesson, lambda data: data["records"][0].__setitem__(0, record_id))
    for label, base in sets:
        for turn in range(12):
            yield "turned", f"{label} turned round by {turn} rows", changed(base, lambda data: data.update(records=data["records"][turn:] + data["records"][:turn]))
    for label, base in sets:
        for place in range(11):
            yield "swapped", f"{label} with records {place + 1} and {place + 2} swapped", changed(base, lambda data: swapped(data, place))
    for place in range(12):
        yield "practice", f"the lesson's practice with the name of record {place + 1} after a byte order mark first", changed(
            lesson, lambda data: data["practice"]["more"][0].__setitem__(1, "\ufeff" + lesson["records"][place][1]))
    for spaces in range(21):
        yield "padded", f"the last name with {spaces} spaces more", changed(lesson, lambda data: data["records"][11].__setitem__(1, "max berg " + " " * spaces))
    for quarters in range(7):
        yield "quarters", f"the last name with {quarters} quarters after it", changed(lesson, lambda data: data["records"][11].__setitem__(1, "max berg" + "\u00bc" * quarters))


# The picture that sets the limits, written here again: an id from 28 px, a name from 62 px and the text after a step
# from 236 px, in characters of 6.3 px, 0.6 em of the 10.5 px text; the box of a group as shipped from 420 px; and each
# text ends at least 2 px before what follows it on its row.
CHARACTER = 6.3
ID_AT, NAME_AT, TEXT_AT, BOX_AT, APART = 28, 62, 236, 420, 2
# The characters a name may hold, as ranges of code points, and the three that cannot be seen, which only the
# practice's names may hold.
ALLOWED = [(0x09, 0x09), (0x20, 0x26), (0x28, 0x5B), (0x5D, 0x7E), (0xA0, 0xAC), (0xAE, 0x130), (0x132, 0x24F), (0x300, 0x34E), (0x350, 0x36F), (0x1E00, 0x1E9D),
           (0x1E9F, 0x1EFF), (0x2000, 0x200A), (0x202F, 0x202F), (0x205F, 0x205F), (0x3000, 0x3000), (0xFB00, 0xFB06), (0xFF10, 0xFF19), (0xFF21, 0xFF3A), (0xFF41, 0xFF5A)]
HIDDEN = {"\ufeff": "a byte order mark", "\u200b": "a zero-width space", "\u00ad": "a soft hyphen"}
PLAIN_ID = set("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789")


def allowed(char):
    """Whether a name may hold the character."""
    return any(low <= ord(char) <= high for low, high in ALLOWED)


def ascii_again(text):
    """ascii, written again: in quotes, each character outside printable ASCII as its number, in two, four or eight
    hexadecimal digits, and a tab, a line feed, a return and a backslash as their escapes."""
    out = ""
    for char in text:
        point = ord(char)
        if char in "\\\t\n\r":
            out += {"\\": "\\\\", "\t": "\\t", "\n": "\\n", "\r": "\\r"}[char]
        elif 0x20 <= point < 0x7F:
            out += char
        else:
            out += f"\\x{point:02x}" if point < 0x100 else (f"\\u{point:04x}" if point < 0x10000 else f"\\U{point:08x}")
    return f"'{out}'"


def forms_again(name):
    """The text after each step, worked out another way: each form as the Unicode Standard defines it, the compatibility
    shapes taken apart and every letter joined again; the case folded and the same once more; and the spaces squeezed by a
    pattern."""
    one = unicodedata.normalize("NFC", unicodedata.normalize("NFKD", name))
    two = unicodedata.normalize("NFC", unicodedata.normalize("NFKD", one.casefold()))
    return [one, two, re.sub(r"\s+", " ", two).strip()]


def numbered(texts):
    """The number of the group of each text, from one, in the order in which the texts are first seen, counted another
    way than group: by the place of each text among the texts seen before it."""
    seen = []
    for text in texts:
        if text not in seen:
            seen.append(text)
    return [seen.index(text) + 1 for text in texts]


def trace_worked_out(data):
    """The trace, worked out another way than the lesson's functions: the customers by the longer recipe
    (lesson_support.caseless), each step by forms_again, what shipped lowered before it was stripped, each text written by
    ascii_again, the groups numbered by numbered, and the practice counted by caseless after a translation that removes
    the characters that cannot be seen."""
    records = [tuple(record) for record in data["records"]]
    everyone = records + [tuple(record) for record in data["practice"]["more"]]
    names = [name for _, name in records]
    matched = [caseless(name) for name in names]
    customers = numbered(matched)
    shipped = numbered([name.lower().strip() for name in names])
    texts = [[forms_again(name)[step] for name in names] for step in range(3)]
    stepped = [numbered(column) for column in texts]

    def whole(groups):
        return [[other for other in range(len(names)) if groups[other] == groups[place]] == [other for other in range(len(names)) if customers[other] == customers[place]]
                for place in range(len(names))]

    removed = str.maketrans(dict.fromkeys(HIDDEN))
    return {
        "records": [{"id": record_id, "shown": ascii_again(name), "length": len(name), "customer": customers[place],
                     "shipped": {"group": shipped[place], "whole": whole(shipped)[place]},
                     "steps": [{"text": ascii_again(texts[step][place]), "group": stepped[step][place], "whole": whole(stepped[step])[place]} for step in range(3)]}
                    for place, (record_id, name) in enumerate(records)],
        "labels": ["one form", "case folded", "spaces squeezed"],
        "counts": {"exported": len(set(names)), "shipped": max(shipped), "steps": [max(groups) for groups in stepped]},
        "keys": [ascii_again(unicodedata.normalize("NFC", text)) for text in dict.fromkeys(matched)],
        "practice": {"conversations": len(everyone), "before": len({caseless(name) for _, name in everyone}),
                     "after": len({caseless(name.translate(removed)) for _, name in everyone})},
    }


def columns_again(trace):
    """The group of every row in each column of a trace: as shipped, then after each step."""
    return [[record["shipped"]["group"] for record in trace["records"]]] + [[record["steps"][step]["group"] for record in trace["records"]] for step in range(3)]


def conditions(data):
    """What must hold for the figure to draw an input, worked out another way. Each is asked only once those before it
    hold."""
    def everyone():
        return data["records"] + data["practice"]["more"]

    def names():
        return [name for _, name in data["records"]]

    def worked():
        return trace_worked_out(data)

    def combining(text):
        return sum(1 for char in text if unicodedata.combining(char))

    def lines_apart():
        """Each line beside a column joins rows that no other line reaches: no row inside the rows a line joins is of
        another group of more than one name."""
        for groups in columns_again(worked()):
            joined = {number for number in groups if groups.count(number) > 1}
            for number in joined:
                rows = [place for place, value in enumerate(groups) if value == number]
                if any(groups[place] != number and groups[place] in joined for place in range(rows[0], rows[-1] + 1)):
                    return False
        return True

    return [
        ("the input is records and practice", lambda: isinstance(data, dict) and sorted(data) == sorted(INPUT)),
        ("the practice is more names and the three characters that cannot be seen, as the practice answer lists them",
         lambda: isinstance(data["practice"], dict) and sorted(data["practice"]) == ["invisible", "more"] and data["practice"]["invisible"] == list(HIDDEN)),
        ("twelve records, as the title counts twelve names", lambda: isinstance(data["records"], list) and len(data["records"]) == 12),
        ("three more, as the caption of the practice says three more names", lambda: isinstance(data["practice"]["more"], list) and len(data["practice"]["more"]) == 3),
        ("each record an id and a name, two texts", lambda: all(isinstance(one, list) and len(one) == 2 and all(isinstance(part, str) for part in one) for one in everyone())),
        ("each id of plain letters and digits, ending at least 2 px before the names", lambda: all(record_id and set(record_id) <= PLAIN_ID
                                                                                                  and ID_AT + CHARACTER * len(record_id) <= NAME_AT - APART for record_id, _ in everyone())),
        ("an id for each record", lambda: len({record_id for record_id, _ in everyone()}) == len(everyone())),
        ("each character of a name one a name may hold, and one that cannot be seen only in the practice's names",
         lambda: all(allowed(char) for name in names() for char in name) and all(allowed(char) or char in HIDDEN for _, name in data["practice"]["more"] for char in name)),
        ("each of the practice's names holds a character that cannot be seen", lambda: all(set(name) & set(HIDDEN) for _, name in data["practice"]["more"])),
        ("each name, as ascii writes it, ends at least 2 px before the text of its key", lambda: all(NAME_AT + CHARACTER * len(ascii_again(name)) <= TEXT_AT - APART for name in names())),
        ("each text after a step ends at least 2 px before the box of its group as shipped",
         lambda: all(TEXT_AT + CHARACTER * len(step["text"]) <= BOX_AT - APART for record in worked()["records"] for step in record["steps"])),
        ("two customers at least, as the captions count them in the plural", lambda: len(worked()["keys"]) >= 2),
        ("more groups as shipped than customers, as the captions say a customer is counted twice", lambda: worked()["counts"]["shipped"] > len(worked()["keys"])),
        ("a name with an accent apart from its letter, and one with another shape of a character",
         lambda: any(combining(unicodedata.normalize("NFC", name)) < combining(name) for name in names())
         and any(unicodedata.normalize("NFKD", name) != unicodedata.normalize("NFD", name) for name in names())),
        ("a name with a capital in its one form", lambda: any(char.isupper() for name in names() for char in unicodedata.normalize("NFKC", name))),
        ("each line beside a column joins rows that no other line reaches", lines_apart),
    ]


def drawable(data):
    """Whether every condition holds of an input, asked in their order."""
    return all(holds() for _, holds in conditions(data))


def captions_worked_out(data):
    """The seven captions, written from the trace worked out another way, with the sharp s named when a name holds one."""
    trace = trace_worked_out(data)
    counts, practice = trace["counts"], trace["practice"]
    customers = len(trace["keys"])
    sharp = any("\u00df" in one_form(name) for _, name in data["records"])
    return [
        f"12 conversations of {customers} customers. Each name is shown as ascii prints it, with every character outside the plain ones as its number.",
        f"As shipped, the key was the name without outer spaces and in lower case. It puts the 12 names in {counts['shipped']} groups, where there are {customers} customers.",
        "Now the key of the lesson, from the names as exported. Step one, one form: accents join their letters, and other shapes of a character become the plain one. "
        f"{counts['steps'][0]} groups are left of {counts['exported']}.",
        f"Step two, the case is folded: capitals become small letters{', and a sharp s becomes ss' if sharp else ''}. {counts['steps'][1]} groups are left.",
        f"Step three, spaces are squeezed: none at the ends, and one between words. {customers} groups are left, one for each customer.",
        f"With the rule there are {customers} customers, where what shipped counted {counts['shipped']}. A customer who is counted twice can land on both sides of a split.",
        f"Practice variation: three more names hold characters that cannot be seen. The 15 conversations are {practice['before']} customers before the change, and {practice['after']} after it.",
    ]


def lines_worked_out(data):
    """The three lines at the bottom of the finished picture, written from the trace worked out another way."""
    trace = trace_worked_out(data)
    customers = len(trace["keys"])
    return [
        f"as shipped, outer spaces removed and lower case: {trace['counts']['shipped']} customers are counted, where there are {customers}",
        f"with the rule, one form, case folded, spaces squeezed: {customers} customers, each with one key",
        f"practice: with three names that hold characters that cannot be seen, {trace['practice']['before']} customers before the change and {trace['practice']['after']} after",
    ]


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further sets of twelve names, and turns away any input it could not draw
    truthfully. These pin both further sets to the lesson's functions, and the limits to their edges."""

    def claims_hold(self, data, trace, what):
        """What the captions and the picture say of an input, checked another way: the trace is what the longer recipe and
        the forms one after the other give, every condition holds of it, and the real functions, called as the lesson calls
        them, do what the captions say. Step one joins every accent that can join and makes every other shape plain; step
        two leaves no capital and no sharp s; step three leaves no space at an end and one between words; every group, as
        shipped or after a step, holds names of one customer, so that a red box always stands for a customer counted in more
        than one group, and a green one for a whole customer; and each of the practice's names holds a character that
        cannot be seen, which the practice answer removes."""
        self.assertEqual(trace, trace_worked_out(data), what)
        for claim, holds in conditions(data):
            self.assertTrue(holds(), f"{what}: {claim}")
        records = [tuple(record) for record in data["records"]]
        for record_id, name in records:
            one, two, three = one_form(name), fold_case(one_form(name)), key(name)
            self.assertEqual(unicodedata.normalize("NFC", one), one, f"{what}, {record_id}: after step one every accent that can join its letter has")
            self.assertEqual(unicodedata.normalize("NFKC", one), one, f"{what}, {record_id}: and every other shape is the plain one")
            self.assertEqual((two.lower(), "\u00df" in two), (two, False), f"{what}, {record_id}: after step two no capital is left, and no sharp s")
            self.assertEqual(three, " ".join(three.split()), f"{what}, {record_id}: after step three no space at an end, and one between words")
            self.assertEqual(three, squeeze(two), f"{what}, {record_id}")
        customers = [record["customer"] for record in trace["records"]]
        for column, groups in enumerate(columns_again(trace)):
            for place, number in enumerate(groups):
                members = [other for other, value in enumerate(groups) if value == number]
                self.assertEqual({customers[other] for other in members}, {customers[place]}, f"{what}, column {column}: a group holds names of one customer")
                split = len({groups[other] for other, customer in enumerate(customers) if customer == customers[place]}) > 1
                whole = (trace["records"][place]["shipped"] if column == 0 else trace["records"][place]["steps"][column - 1])["whole"]
                self.assertEqual(whole, not split, f"{what}, column {column}, row {place + 1}: green for a whole customer, red for one in more than one group")
        self.assertEqual(columns_again(trace)[3], customers, f"{what}: the key of the lesson puts each customer in one group")
        self.assertGreater(trace["counts"]["shipped"], len(trace["keys"]), f"{what}: as shipped a customer is counted twice")
        for record_id, name in data["practice"]["more"]:
            self.assertTrue(set(name) & set(practice_answer.INVISIBLE), f"{what}, {record_id}: the practice's name holds a character that cannot be seen")
            self.assertFalse(set(practice_answer.visible(name)) & set(practice_answer.INVISIBLE), f"{what}, {record_id}: and the practice answer removes it")
        self.assertEqual([caption for _, _, caption in captions_of(trace)], captions_worked_out(data), what)
        self.assertEqual(lines_of(trace), lines_worked_out(data), what)

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further sets of twelve names (alternate-inputs.json): six customers, each
        written two ways, where the key that shipped counts eleven; then three Japanese customers, each written four ways,
        where it counts nine and no name holds a sharp s. Each trace (alternate-traces.json) is what the real functions
        give, and the captions say what was found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        for name in ("alternate-inputs.json", "alternate-traces.json"):
            self.assertTrue((FIXTURES / name).read_text(encoding="utf-8").isascii(), f"{name}: written with escapes, as names.json is")
        own = own_names()
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own names are traced as before")
        every = [derive_trace(), *traces]
        for data, trace, what in zip([own, *inputs], every, ["the lesson", "the six customers", "the three customers"]):
            self.assertEqual(list(data), INPUT, what)
            self.assertEqual(limits_broken(data), [], what)
            self.claims_hold(data, trace, what)
            self.assertEqual(data["practice"]["invisible"], practice_answer.INVISIBLE, what)
        practice = {"invisible": practice_answer.INVISIBLE}
        self.assertEqual(inputs, [
            {"records": [["c21", "Ren\u00e9e Dubois"], ["c22", "Rene\u0301e Dubois"], ["c23", "Nguy\u1ec5n V\u0103n Minh"], ["c24", "NGUY\u1ec4N V\u0102N MINH"],
                         ["c25", "Sofia Lindqvist"], ["c26", "So\ufb01a Lindqvist"], ["c27", "Lena Strau\u00df"], ["c28", "LENA STRAUSS"],
                         ["c29", "Amara Okafor"], ["c30", "Amara  Okafor"], ["c31", "Kwame Mensah"], ["c32", "Kwame\u00a0Mensah"]],
             "practice": {"more": [["c33", "\ufeffKwame Mensah"], ["c34", "Amara\u200b Okafor"], ["c35", "Sofia Lind\u00adqvist"]], **practice}},
            {"records": [["c41", "Tar\u014d Yamada"], ["c42", "Taro\u0304 Yamada"], ["c43", "TAR\u014c YAMADA"], ["c44", "Tar\u014d\u3000Yamada"],
                         ["c45", "Emi Sato"], ["c46", "\uff25\uff4d\uff49 Sato"], ["c47", "EMI SATO"], ["c48", "Emi\tSato"],
                         ["c49", "Ry\u016bji Kond\u014d"], ["c50", "RY\u016aJI KOND\u014c"], ["c51", "Ryu\u0304ji Kondo\u0304"], ["c52", " Ry\u016bji  Kond\u014d"]],
             "practice": {"more": [["c53", "\ufeffHaruto It\u014d"], ["c54", "Emi\u200b Sato"], ["c55", "Ta\u00adr\u014d Yamada"]], **practice}}])
        # For each, the groups as shipped, after each step and at the end, the keys, and the practice: the lesson's, the six
        # customers' and the three customers'.

        def facts(trace):
            return (columns_again(trace), trace["counts"], trace["keys"], trace["practice"])

        self.assertEqual([facts(trace) for trace in every], [
            ([[1, 2, 1, 3, 4, 5, 6, 7, 8, 9, 10, 10], [1, 1, 2, 3, 3, 4, 5, 6, 7, 7, 8, 9], [1, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 7], [1, 1, 1, 2, 2, 3, 3, 3, 4, 4, 5, 5]],
             {"exported": 12, "shipped": 10, "steps": [9, 7, 5]}, [ascii(text) for text in KEYS], {"conversations": 15, "before": 8, "after": 5}),
            ([[1, 2, 3, 3, 4, 5, 6, 7, 8, 9, 10, 11], [1, 1, 2, 3, 4, 4, 5, 6, 7, 8, 9, 9], [1, 1, 2, 2, 3, 3, 4, 4, 5, 6, 7, 7], [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6]],
             {"exported": 12, "shipped": 11, "steps": [9, 7, 6]},
             ["'ren\\xe9e dubois'", "'nguy\\u1ec5n v\\u0103n minh'", "'sofia lindqvist'", "'lena strauss'", "'amara okafor'", "'kwame mensah'"],
             {"conversations": 15, "before": 9, "after": 6}),
            ([[1, 2, 1, 3, 4, 5, 4, 6, 7, 7, 8, 9], [1, 1, 2, 1, 3, 3, 4, 5, 6, 7, 6, 8], [1, 1, 1, 1, 2, 2, 2, 3, 4, 4, 4, 5], [1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3]],
             {"exported": 12, "shipped": 9, "steps": [8, 5, 3]}, ["'tar\\u014d yamada'", "'emi sato'", "'ry\\u016bji kond\\u014d'"], {"conversations": 15, "before": 6, "after": 4})])
        # The customers, the groups as shipped, and whether a name holds a sharp s: no two inputs share the first two, and
        # the three customers hold none.
        features = [(len(trace["keys"]), trace["counts"]["shipped"], any("\\xdf" in record["steps"][0]["text"] for record in trace["records"])) for trace in every]
        self.assertEqual(features, [(5, 10, True), (6, 11, True), (3, 9, False)])
        for one in range(3):
            for other in range(one + 1, 3):
                for which in (0, 1):
                    self.assertNotEqual(features[one][which], features[other][which], f"each further input is another set of names than the lesson's: {one}, {other}, {which}")
        self.assertEqual([lines_of(trace) for trace in traces], [lines_worked_out(data) for data in inputs])
        self.assertEqual([caption for _, _, caption in captions_of(derive_trace())], PUBLISHED_CAPTIONS, "the lesson's own captions are as before")
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        self.assertNotIn("sharp s", FURTHER_CAPTIONS[1][3], "the caption of the fold names a sharp s only where a name holds one")
        for trace in every:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. Every limit refuses an input first, and a
        condition worked out here fails exactly where a limit does."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (160, 160))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
                self.assertEqual(drawable(data), not keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 62)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS), "every limit refuses an input first")
        # Where the two languages part, the limits keep the names to what both do alike: Python writes a text that holds an
        # apostrophe between double quotes; it folds the dotless i into itself and the capital sharp s into ss, where the
        # model's capitals and then small letters give a dotted i and a sharp s; and one form turns a fullwidth
        # apostrophe into a plain one. Each is refused.
        self.assertEqual([ascii("a'b"), "\u0131".casefold(), "\u1e9e".casefold(), unicodedata.normalize("NFKC", "\uff07")], ["\"a'b\"", "\u0131", "ss", "'"])
        by_name = {name: data for name, data, _ in cases}
        for name, found in (("U+0027 after the last name", "alphabet"), ("U+0131 after the last name", "alphabet"), ("U+1E9E after the last name", "alphabet"),
                            ("U+FF07 after the last name", "alphabet"), ("U+0130 after the last name", None), ("a byte order mark in a practice name, where it belongs", None),
                            ("a lone surrogate after the last name", "alphabet"), ("a third key named __proto__", "input")):
            self.assertEqual(limits_broken(by_name[name]), [found] if found else [], name)
        # An id of 5 characters of 6.3 px from 28 px ends at 59.5, at least 2 px before the names at 62, and one of 6 at
        # 65.8. A name of 27 characters from 62 px ends at 232.1, before the texts of the keys at 236, and one of 28 at
        # 238.4. A text of 28 characters from 236 px ends at 412.4, before the boxes at 420, and one of 29 at 418.7, 1.3 px
        # from them.
        self.assertEqual((COUNT, MORE, ID, NAME, TEXT), (12, 3, 5, 27, 28))
        self.assertEqual([round(at + CHARACTER * length, 6) for at, length in ((28, 5), (28, 6), (62, 27), (62, 28), (236, 28), (236, 29))], [59.5, 65.8, 232.1, 238.4, 412.4, 418.7])
        for name, data in drawn.items():
            with self.subTest(name):
                trace = derive_trace(data)
                self.claims_hold(data, trace, name)
                self.assertTrue(all(len(caption) / seconds <= 60 for _, seconds, caption in captions_of(trace)), name)

    def test_every_input_the_limits_allow_is_drawn_and_every_other_is_refused(self):
        """The lesson's names with each of 636 characters after the last name; with 23 ids for the first record; each of
        the three sets of names turned round by 0 to 11 rows; each with two neighbouring records swapped; the lesson's
        practice with its first name each of the lesson's twelve after a byte order mark; the last name with 0 to 20
        spaces more; and the last name with 0 to 6 fractions of a quarter: the limits draw exactly those every condition
        holds of, worked out here, 515, 9, 14, 22, 12, 17 and 3 of each, and refuse every other. The captions of each are read at 60
        characters a second at most. The node suite holds the model to the same counts."""
        allowed_of = dict.fromkeys(SWEEP_KINDS, 0)
        swept = dict.fromkeys(SWEEP_KINDS, 0)
        fastest = 0
        longest = 0
        for kind, what, data in sweep_inputs():
            swept[kind] += 1
            allow = drawable(data)
            self.assertEqual(limits_broken(data) == [], allow, what)
            if allow:
                allowed_of[kind] += 1
                trace = derive_trace(data)
                self.claims_hold(data, trace, what)
                fastest = max([fastest] + [len(caption) / seconds for _, seconds, caption in captions_of(trace)])
                longest = max([longest] + [len(line) for line in lines_worked_out(data)])
        self.assertEqual(swept, {"appended": 636, "id": 23, "turned": 36, "swapped": 33, "practice": 12, "padded": 21, "quarters": 7})
        self.assertEqual((allowed_of, longest), ({"appended": 515, "id": 9, "turned": 14, "swapped": 22, "practice": 12, "padded": 17, "quarters": 3}, 110), "the counts allowed, and the longest line at the bottom in the sweep")
        self.assertLessEqual(fastest, 60)


if __name__ == "__main__":
    unittest.main()
