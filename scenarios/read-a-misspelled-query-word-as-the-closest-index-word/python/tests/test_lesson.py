"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the five pages of the lesson and on small inputs made for one
purpose each. The same functions on seeded pages and searches are measured
in test_measurements.py."""
import difflib
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone, world
from trace_support import derive_trace
from closest_word import practice_answer, starter
from closest_word.solution import BAR, PAGES, SEARCHES, closest, found, how_close, index_of, read, shown

STUB = (PACKAGE / "starter.py").read_text(encoding="utf-8")
SHIPPED_BODY = "    return difflib.get_close_matches(word, list(index), n=1, cutoff=bar)\n"
TWO = "    close = difflib.get_close_matches(word, list(index), n=2, cutoff=bar)\n"


def edited(body):
    """The starter with another body of closest."""
    assert STUB.count(SHIPPED_BODY) == 1
    return STUB.replace(SHIPPED_BODY, body)


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_five_pages_and_three_searches_with_one_word_each_that_the_index_does_not_have(self):
        index = index_of(PAGES)
        self.assertEqual([len(PAGES), len(index), [[word for word in query.split() if word not in index] for query in SEARCHES], [[word for word in query.split() if word in index] for query in SEARCHES], BAR,
                          all(text == text.lower() and text == " ".join(text.split()) for text in list(PAGES.values()) + SEARCHES), sorted(word for word in index if len(index[word]) > 1)],
                         [5, 24, [["refnud"], ["pasword"], ["opera"]], [["policy"], ["reset"], ["delivery"]], 0.8, True, ["a", "delivery", "for", "order", "policy", "the"]],
                         "each search has one word of a page and one word that no page has: two slips of the finger, and one word that the help center has nothing about")

    def test_the_python_constructs_do_what_the_page_says(self):
        index = {}
        index.setdefault("order", set()).add("P1")
        index.setdefault("order", set()).add("P4")
        index.setdefault("card", set()).add("P5")
        self.assertEqual([index, {"P1", "P4"} & {"P4", "P5"}, sorted({"P4", "P1"}), index.get("refnud", set()), "order" in index, None is None, [] == [] and not [], ", ".join([]), f"{'ab':<6}|", f"{'no page':<9}|",
                          difflib.get_close_matches("appel", ["ape", "apple", "peach", "puppy"]), difflib.get_close_matches("appel", ["ape", "apple", "peach", "puppy"], n=1), difflib.get_close_matches("appel", ["ape", "apple", "peach", "puppy"], n=1, cutoff=0.9),
                          difflib.get_close_matches("appel", []), round(difflib.SequenceMatcher(None, "abcd", "bcde").ratio(), 2), list({"b": 1, "a": 2})],
                         [{"order": {"P1", "P4"}, "card": {"P5"}}, {"P4"}, ["P1", "P4"], set(), True, True, True, "", "ab    |", "no page  |", ["apple", "ape"], ["apple"], [], [], 0.75, ["b", "a"]],
                         "setdefault makes the set the first time a word is seen; & keeps what is in both sets; get_close_matches gives the closest first, as many as n, and none under the cutoff")

    def test_index_of_gives_for_each_word_the_pages_that_have_it(self):
        index = index_of(PAGES)
        self.assertEqual([index["policy"], index["order"], index["refund"], index["a"], sorted(index)[:4], index_of({}), index_of({"X": "one two one", "Y": "  two   three "}), index_of({"X": ""})],
                         [{"P1", "P3"}, {"P1", "P4"}, {"P1"}, {"P1", "P2", "P5"}, ["a", "an", "and", "canceled"], {}, {"one": {"X"}, "two": {"X", "Y"}, "three": {"Y"}}, {}],
                         "a word that stands twice on a page is on that page once; blanks around and between words do not make words")

    def test_found_gives_the_pages_that_have_every_word(self):
        index = index_of(PAGES)
        before = json.dumps({word: sorted(names) for word, names in index.items()})
        self.assertEqual([found(index, ["policy"]), found(index, ["refund", "policy"]), found(index, ["policy", "refund"]), found(index, ["order", "policy"]), found(index, ["order", "card"]), found(index, ["refnud", "policy"]), found(index, ["policy", "refnud"]),
                          found(index, []), found(index, ["a"]), found(index, ["a", "a"]), found(index, ["order", "the", "delivery", "of"]), found({}, ["policy"]), json.dumps({word: sorted(names) for word, names in index.items()}) == before],
                         [["P1", "P3"], ["P1"], ["P1"], ["P1"], [], [], [], [], ["P1", "P2", "P5"], ["P1", "P2", "P5"], ["P4"], [], True],
                         "the pages come in order; a word that the index does not have is on no page, wherever it stands in the search; no word finds no page; and the index is as it was")

    def test_how_close_counts_as_get_close_matches_does_and_the_way_round_matters(self):
        self.assertEqual([round(how_close("refnud", "refund"), 4), round(how_close("pasword", "password"), 4), how_close("opera", "order"), how_close("refund", "refund"), how_close("abc", "xyz"), how_close("", ""), how_close("", "abc"), round(how_close("crad", "card"), 4),
                          how_close("planet", "plan"), round(how_close("erport", "export"), 4) == round(how_close("erport", "report"), 4), how_close("cacel", "archive"), round(how_close("archive", "cacel"), 4)],
                         [0.8333, 0.9333, 0.6, 1.0, 0.0, 1.0, 0.0, 0.75, 0.8, True, 0.5, 0.3333], "twice the letters that match, over the letters of both: ten of twelve for refnud and refund, and six of ten for opera and order")
        pages, index, slips, strangers = world()
        vocabulary = sorted(index)
        differ = 0
        for typed, other, word in slips[:300]:
            scores = [(how_close(typed, against), against) for against in vocabulary]
            best = max(scores)
            for bar in (0.6, 0.8):
                self.assertEqual(difflib.get_close_matches(typed, vocabulary, n=1, cutoff=bar), [best[1]] if best[0] >= bar else [], f"{typed} at {bar}")
            self.assertEqual(difflib.get_close_matches(typed, vocabulary, n=3, cutoff=0.0), [against for score, against in sorted(scores, reverse=True)[:3]], typed)
            for against in vocabulary[::7]:
                one, back = how_close(typed, against), how_close(against, typed)
                if one != back:
                    differ += 1
                    middle = (one + back) / 2
                    self.assertEqual(difflib.get_close_matches(typed, [against], n=1, cutoff=middle), [against] if one >= middle else [], f"{typed} and {against}: {one} one way round and {back} the other")
        self.assertGreater(differ, 300, "for many pairs of words the count differs with the way round, and get_close_matches counts as how_close does")

    def test_closest_gives_the_closest_word_of_the_index_or_none_under_the_bar(self):
        index = index_of(PAGES)
        self.assertEqual([closest("refnud", index), closest("pasword", index), closest("opera", index), closest("opera", index, 0.6), closest("opera", index, 0.61), closest("refund", index), closest("refnud", {}), closest("refnud", index, 0.84),
                          closest("refnud", index, 0.83), closest("planet", {"plan": {"X"}, "page": {"Y"}}), closest("planet", {"plan": {"X"}}, 0.81), closest("erport", {"export": {"X"}, "report": {"Y"}}), closest("erport", {"report": {"Y"}, "export": {"X"}}),
                          closest("crad", index), closest("crad", index, 0.75)],
                         ["refund", "password", None, "order", None, "refund", None, None, "refund", "plan", None, "report", "report", None, "card"],
                         "a word that is exactly as close as the bar is close enough; of two words that are equally close difflib gives the later in the alphabet, whatever their order in the index; card is one slip from crad and under the bar of 0.80")

    def test_read_changes_only_the_words_that_the_index_does_not_have(self):
        index = index_of(PAGES)
        self.assertEqual([read(index, "refnud policy"), read(index, "pasword reset"), read(index, "delivery opera"), read(index, "order policy"), read(index, ""), read(index, "refnud pasword opera"), read(index, "delivery opera", 0.6), read(index, "  refnud   policy "),
                          read(index, "the form"), read({}, "refund")],
                         [(["refund", "policy"], ["refnud read as refund"]), (["password", "reset"], ["pasword read as password"]), (["delivery", "opera"], ["opera has no close word"]), (["order", "policy"], []), ([], []),
                          (["refund", "password", "opera"], ["refnud read as refund", "pasword read as password", "opera has no close word"]), (["delivery", "order"], ["opera read as order"]), (["refund", "policy"], ["refnud read as refund"]),
                          (["the", "for"], ["form read as for"]), (["refund"], ["refund has no close word"])],
                         "a word of the index is never changed, and every word that the index does not have gets a note, in the order of the search; form is a word, the index does not have it, and it is read as for: the rule cannot tell a slip from a word that it does not know")
        self.assertEqual([round(how_close("form", "for"), 4), 2 * 3 / (4 + 3) >= BAR], [0.8571, True], "three letters match, of seven in both words")

    def test_as_shipped_the_three_searches_find_no_page(self):
        index = index_of(PAGES)
        self.assertEqual([[found(index, query.split()) for query in SEARCHES], found(index, ["refund", "policy"]), found(index, ["password", "reset"]), found(index, ["delivery"])], [[[], [], []], ["P1"], ["P2"], ["P4", "P5"]],
                         "the pages are there, and two of them have the word delivery: the searches miss them by one slip of the finger")

    def test_with_the_rule_the_two_slips_find_their_pages_and_the_strange_word_still_finds_none(self):
        index = index_of(PAGES)
        told = []
        for query in SEARCHES:
            words, notes = read(index, query)
            told.append((found(index, words), notes))
        low = read(index, "delivery opera", 0.6)
        self.assertEqual([told, found(index, low[0]), low[1], [shown([]), shown(["P1"]), shown(["P1", "P3"])]],
                         [[(["P1"], ["refnud read as refund"]), (["P2"], ["pasword read as password"]), ([], ["opera has no close word"])], ["P4"], ["opera read as order"], ["no page", "P1", "P1 P3"]],
                         "with a bar of 0.60 a search for opera finds the page about the delivery of an order, which nobody asked for")

    def test_inputs_are_not_modified(self):
        pages = dict(PAGES)
        index = index_of(pages)
        before = json.dumps({word: sorted(names) for word, names in index.items()})
        words, notes = read(index, "refnud policy")
        found(index, words)
        closest("opera", index)
        how_close("opera", "order")
        self.assertEqual([pages, json.dumps({word: sorted(names) for word, names in index.items()}), list(index) == list(index_of(PAGES))], [PAGES, before, True])


class PracticeStarter(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: erport was read as report, and export is as close; when two words are equally close, the search does not choose\n")

    def test_starter_check_catches_a_version_that_gives_no_word_when_two_are_equally_close(self):
        result = run_source_alone(edited(TWO + "    if len(close) == 2 and how_close(word, close[0]) == how_close(word, close[1]):\n        return []\n    return close[:1]\n"))
        self.assertEqual([result.returncode, result.stderr, result.stdout.replace("\r\n", "\n")], [1, "", "NOT OK: erport has two close words, and the search found none; both are given, so that the search can ask\n"])

    def test_starter_check_catches_a_version_that_gives_the_two_words_as_difflib_orders_them(self):
        result = run_source_alone(edited(TWO + "    if len(close) == 2 and how_close(word, close[0]) == how_close(word, close[1]):\n        return close\n    return close[:1]\n"))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")], [1, "NOT OK: erport could be report or export; the two words come in the order of the alphabet: export, report\n"])

    def test_starter_check_catches_a_version_that_asks_whenever_two_words_are_close(self):
        result = run_source_alone(edited(TWO + "    if len(close) == 2:\n        return sorted(close)\n    return close\n"))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")],
                         [1, "NOT OK: ordr was not read as order; orders is close too, but not as close, and only words that are equally close stop the search\n"])

    def test_starter_check_catches_a_version_that_lowers_the_bar(self):
        result = run_source_alone(edited(TWO.replace("cutoff=bar", "cutoff=0.6") + "    if len(close) == 2 and how_close(word, close[0]) == how_close(word, close[1]):\n        return sorted(close)\n    return close[:1]\n"))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")], [1, "NOT OK: opera was given ['order']; no word of the index is as close as the bar of 0.80, and the bar stays where it is\n"])

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        walked = ("    best = 0.0\n    tied = []\n    for other in index:\n        score = how_close(word, other)\n        if score < bar:\n            continue\n        if score > best:\n            best = score\n            tied = [other]\n"
                  "        elif score == best:\n            tied.append(other)\n    return sorted(tied)[:2]\n")
        counted = TWO + "    if len(close) < 2 or how_close(word, close[0]) > how_close(word, close[1]):\n        return close[:1]\n    return sorted(close)\n"
        for body in (walked, counted):
            result = run_source_alone(edited(body))
            self.assertEqual([result.returncode, result.stderr, result.stdout.replace("\r\n", "\n")], [0, "", expected("expected-practice-output.txt")], body)


class PracticeAnswer(unittest.TestCase):
    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_both_words_only_when_the_two_closest_are_equally_close(self):
        index = practice_answer.index_of(practice_answer.PAGES)
        self.assertEqual([practice_answer.closest("erport", index), practice_answer.closest("ordr", index), practice_answer.closest("delivry", index), practice_answer.closest("opera", index), practice_answer.closest("export", index),
                          practice_answer.closest("erport", index, 0.9), practice_answer.closest("erport", {"report": {"X"}}), practice_answer.closest("erport", {}), practice_answer.closest("sile", {"size": {"X"}, "sale": {"Y"}, "file": {"Z"}}, 0.7),
                          starter.closest("erport", index), starter.closest("ordr", index), starter.closest("opera", index)],
                         [["export", "report"], ["order"], ["delivery"], [], ["export"], [], ["report"], [], ["sale", "size"], ["report"], ["order"], []],
                         "one word that is closer than every other is read without a question; of three words that are equally close the answer gives the two that difflib puts first")
        self.assertEqual([practice_answer.read(index, "erport orders"), practice_answer.read(index, "ordr delivry"), practice_answer.read(index, "delivery opera"), practice_answer.read(index, ""), starter.read(index, "erport orders"),
                          practice_answer.found(index, ["erport", "orders"]), practice_answer.found(index, ["order", "delivery"]), round(practice_answer.how_close("ordr", "order"), 4), practice_answer.how_close("ordr", "orders"), practice_answer.BAR,
                          [[module.how_close("cacel", "archive"), round(module.how_close("archive", "cacel"), 4), module.found(index, ["order", "a"]), module.found(index, []), sorted(module.index_of({"X": "one  two", "Y": "two"}))] for module in (starter, practice_answer)]],
                         [(["erport", "orders"], ["erport could be export or report"]), (["order", "delivery"], ["ordr read as order", "delivry read as delivery"]), (["delivery", "opera"], ["opera has no close word"]), ([], []),
                          (["report", "orders"], ["erport read as report"]), [], ["P4"], 0.8889, 0.8, 0.8, [[0.5, 0.3333, ["P2"], [], ["one", "two"]]] * 2],
                         "a word that could be two words stays as it was typed, so the search finds no page and asks; as the starter ships, it is read as report and nothing is said")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer_text = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        begin, end = answer_text.index("# --- answer begins ---\n"), answer_text.index("# --- answer ends ---\n") + len("# --- answer ends ---\n")
        stub_begin, stub_end = STUB.index("def closest("), STUB.index("def read(")
        self.assertEqual(answer_text[answer_text.index("import difflib"):begin], STUB[STUB.index("import difflib"):stub_begin])
        self.assertEqual(answer_text[end:].lstrip("\n"), STUB[stub_end:])
        self.assertIn("Your change goes here", STUB[stub_begin:stub_end])
        lesson = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        for part in ("            index.setdefault(word, set()).add(name)\n    return index\n", "        if pages is None:\n            pages = on\n        else:\n            pages = pages & on\n    if pages is None:\n        return []\n    return sorted(pages)\n",
                     "    return difflib.SequenceMatcher(None, other, word).ratio()\n"):
            self.assertIn(part, lesson)
            self.assertIn(part, STUB, "index_of, found and how_close of the practice file are those of the worked example")


class Fixtures(unittest.TestCase):
    def test_searches_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "searches.json").read_text(encoding="utf-8"))
        self.assertEqual([data["pages"], data["searches"], data["bar"], data["low"], data["practice"]], [PAGES, SEARCHES, BAR, 0.6, {"pages": starter.PAGES, "word": "erport", "bar": starter.BAR}])
        self.assertEqual([list(data["pages"]), list(data["practice"]["pages"])], [list(PAGES), list(starter.PAGES)], "the pages in the order of the files, which is the order in which the index gets its words")

    def test_closeness_fixture_is_what_difflib_counts(self):
        pairs = json.loads((FIXTURES / "closeness.json").read_text(encoding="utf-8"))
        self.assertEqual([len(pairs), all(score == difflib.SequenceMatcher(None, against, typed).ratio() == how_close(typed, against) for typed, against, score in pairs), sum(1 for typed, against, score in pairs if score >= 0.8) > 50,
                          sum(1 for typed, against, score in pairs if score < 0.5) > 50, sum(1 for typed, against, score in pairs if how_close(against, typed) != score) > 5], [180, True, True, True, True],
                         "180 pairs of a word with a slip and a word of the index, close ones and far ones, among them pairs whose count differs with the way round: the port of the figure is held against them")

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        searches = trace["searches"]
        self.assertEqual([trace["pages"], trace["words"], trace["bar"], trace["low"], [search["query"] for search in searches], [search["unknown"] for search in searches], [search["read"] for search in searches], [search["shipped"] for search in searches],
                          [search["pages"] for search in searches], [search["note"] for search in searches], [[(one["word"], one["close"]) for one in search["close"]] for search in searches], [search["low"] for search in searches], trace["practice"]],
                         [5, 24, 0.8, 0.6, SEARCHES, ["refnud", "pasword", "opera"], ["refund", "password", None], [[], [], []], [["P1"], ["P2"], []], ["refnud read as refund", "pasword read as password", "opera has no close word"],
                          [[("refund", 0.833333333), ("and", 0.444444444), ("card", 0.4)], [("password", 0.933333333), ("card", 0.545454545), ("order", 0.5)], [("order", 0.6), ("privacy", 0.5), ("pay", 0.5)]],
                          [{"read": "refund", "pages": ["P1"], "note": "refnud read as refund"}, {"read": "password", "pages": ["P2"], "note": "pasword read as password"}, {"read": "order", "pages": ["P4"], "note": "opera read as order"}],
                          {"word": "erport", "close": [{"word": "report", "close": 0.833333333}, {"word": "export", "close": 0.833333333}], "shipped": ["report"], "answer": ["export", "report"]}])


if __name__ == "__main__":
    unittest.main()
