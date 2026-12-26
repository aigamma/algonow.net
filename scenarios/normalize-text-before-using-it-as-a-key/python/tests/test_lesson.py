"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every key is compared with one
found another way, by a longer recipe that takes each text apart into its
pieces where the lesson joins them (lesson_support.py). The seeded property
checks and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import json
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


def derive_trace():
    """Everything the animation shows, from the real functions: every name as
    ascii shows it, its group as shipped, its text and its group after each
    step of the key, whether its customer is in one group there, and the
    practice variation. Groups are numbered from one in the order in which
    they are first seen."""
    def numbers(make_key):
        order = list(group(RECORDS, make_key))
        return [order.index(make_key(name)) + 1 for name in NAMES]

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
    more = practice_answer.RECORDS + practice_answer.MORE
    return {
        "records": [{"id": record_id, "shown": ascii(name), "length": len(name), "customer": customers[place],
                     "shipped": {"group": shipped[place], "whole": shipped_whole[place]},
                     "steps": [{"text": ascii(make(name)), "group": stepped[index][0][place], "whole": stepped[index][1][place]} for index, (label, make) in enumerate(steps)]}
                    for place, (record_id, name) in enumerate(RECORDS)],
        "labels": [label for label, make in steps],
        "counts": {"exported": len(group(RECORDS, str)), "shipped": len(group(RECORDS, key_shipped)), "steps": [len(group(RECORDS, make)) for label, make in steps]},
        "keys": [ascii(name_key) for name_key in group(RECORDS, key)],
        "practice": {"conversations": len(more), "before": len(practice_answer.group(more, practice_answer.worked_key)), "after": len(practice_answer.group(more, practice_answer.key))},
    }


class AnimationFixtures(unittest.TestCase):
    def test_names_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "names.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"records": [list(record) for record in RECORDS], "practice": {"more": [list(record) for record in practice_answer.MORE], "invisible": practice_answer.INVISIBLE}})
        self.assertTrue((FIXTURES / "names.json").read_text(encoding="utf-8").isascii(), "the fixture is written with escapes too")

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
