"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every list of results is
compared with one from a search written another way, which finds a phrase by
sliding along the words of a page and takes the best page again and again
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, every_form, expected, one_form, run_alone, run_source_alone, search_another_way
from query_glossary import practice_answer, starter
from query_glossary.solution import ADDED, GLOSSARY, PAGES, QUERIES, expand, first_right, holds, once, score, search, search_shipped, shown, words

TEXTS = dict(PAGES)
TYPED = {"sso": [], "2fa portal": [("p04", 1.0)], "wfh days": [("p05", 1.0)], "pto balance": [("p01", 2.0)], "pto rules": [("p01", 1.0), ("p02", 1.0)],
         "wfh": [], "2fa": [], "laptop": [("p06", 1.0)]}
WITH = {"sso": [("p03", 0.5)], "2fa portal": [("p04", 1.5)], "wfh days": [("p05", 1.5)], "pto balance": [("p01", 2.0), ("p02", 0.5)], "pto rules": [("p02", 1.5), ("p01", 1.0)],
        "wfh": [("p05", 0.5)], "2fa": [("p04", 0.5)], "laptop": [("p06", 1.0)]}
EVERY = {"sso": [("p03", 0.5)], "2fa portal": [("p04", 1.5)], "wfh days": [("p05", 1.5), ("p10", 0.5)], "pto balance": [("p01", 2.0), ("p02", 0.5), ("p09", 0.5)],
         "pto rules": [("p02", 1.5), ("p01", 1.0), ("p09", 0.5)], "wfh": [("p05", 0.5), ("p10", 0.5)], "2fa": [("p04", 0.5)], "laptop": [("p06", 1.0)]}


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_ten_pages_four_abbreviations_and_eight_queries(self):
        self.assertEqual([page for page, text in PAGES], [f"p{number:02d}" for number in range(1, 11)])
        self.assertEqual([GLOSSARY, ADDED], [{"pto": "paid time off", "sso": "single sign on", "2fa": "two factor authentication", "wfh": "work from home"}, 0.5])
        self.assertEqual(QUERIES, [("sso", "p03"), ("2fa portal", "p04"), ("wfh days", "p05"), ("pto balance", "p01"), ("pto rules", "p02"), ("wfh", "p05"), ("2fa", "p04"), ("laptop", "p06")])
        self.assertEqual(sum(1 for page, text in PAGES for short in GLOSSARY if short in words(text)), 1, "one page of ten uses an abbreviation")
        self.assertEqual(sum(1 for page, text in PAGES for long in GLOSSARY.values() if holds(words(text), long)), 4, "and four write one out")

    def test_a_text_becomes_words_and_pairs_sort_by_a_key(self):
        self.assertEqual(["off:".strip(".,:;?!()"), "(PTO).".lower().strip(".,:;?!()"), "...".strip(".,:;?!()"), "a-b".strip(".,:;?!()")], ["off", "pto", "", "a-b"], "strip takes marks off the two ends only")
        self.assertEqual(["pto" in {"pto": "paid time off"}, "paid time off" in {"pto": "paid time off"}, "b" in ["a", "b"], "sign on" in "design only"], [True, False, True, True],
                         "in asks a dictionary for a key, a list for an item, and a text for letters")
        self.assertEqual([" " + "sign on" + " " in " " + "the design only" + " ", " ".join(["a", "b"]), ", ".join([])], [False, "a b", ""])
        self.assertEqual(sorted([("p02", 1.0), ("p01", 1.0), ("p03", 1.5)], key=lambda pair: (-pair[1], pair[0])), [("p03", 1.5), ("p01", 1.0), ("p02", 1.0)], "the higher score first, and then the id")
        points = 0.0
        points += 1
        points += 0.5
        self.assertEqual([points, f"{points:.1f}", f"{2.0:.1f}", not [], bool([("p01", 1.0)])], [1.5, "1.5", "2.0", True, True], "an empty list counts as false")

    def test_words_are_small_letters_without_the_marks_around_them(self):
        self.assertEqual(words("The rules for paid time off: ask your manager."), ["the", "rules", "for", "paid", "time", "off", "ask", "your", "manager"])
        self.assertEqual([words("PTO, rules?"), words("  2fa   portal "), words(""), words("... !")], [["pto", "rules"], ["2fa", "portal"], [], []])
        self.assertEqual(words(TEXTS["p01"])[:3], ["your", "pto", "balance"])
        self.assertEqual(words("(see the PTO rules)"), ["see", "the", "pto", "rules"], "a mark before a word is taken off as well")

    def test_once_keeps_the_first_of_two_equal_items(self):
        self.assertEqual([once(["b", "a", "b", "c", "a"]), once([]), once(["a"])], [["b", "a", "c"], [], ["a"]])
        given = ["x", "x"]
        self.assertEqual([once(given), given], [["x"], ["x", "x"]], "a new list, and the one handed in is left alone")

    def test_expand_adds_the_long_form_of_each_typed_word_once(self):
        self.assertEqual([expand(["pto", "rules"], GLOSSARY), expand(["laptop"], GLOSSARY), expand([], GLOSSARY), expand(["pto"], {})], [["paid time off"], [], [], []])
        self.assertEqual(expand(["wfh", "pto", "wfh"], GLOSSARY), ["work from home", "paid time off"], "in the order of the query")
        self.assertEqual(expand(["leave", "pto"], {"pto": "paid time off", "leave": "paid time off"}), ["paid time off"], "one long form of two words is added once")
        self.assertEqual(expand(["ooo"], {"ooo": "out of office", "office": "head office"}), ["out of office"], "only typed words are looked up: what was added is not expanded again")

    def test_holds_finds_a_phrase_only_as_words_one_after_another(self):
        page = words("Single sign on is set up by the help desk.")
        self.assertEqual([holds(page, "single sign on"), holds(page, "sign on"), holds(page, "help desk"), holds(page, "single")], [True, True, True, True])
        self.assertEqual([holds(page, "sign single on"), holds(page, "single on"), holds(page, "sign o"), holds(page, "ingle sign on")], [False, False, False, False],
                         "not in another order, not with a word between, and not as part of a longer word")
        self.assertEqual([holds(words("The design only works here"), "sign on"), holds([], "sign on"), holds(words(TEXTS["p07"]), "single sign on")], [False, False, False])

    def test_score_gives_a_point_for_a_typed_word_and_half_for_an_added_phrase(self):
        rules = words(TEXTS["p02"])
        self.assertEqual([score(["pto", "rules"], ["paid time off"], rules), score(["pto", "rules"], [], rules), score(["pto"], ["paid time off"], rules), score([], [], rules)], [1.5, 1.0, 0.5, 0.0])
        self.assertEqual(score(["pto", "balance"], ["paid time off"], words(TEXTS["p01"])), 2.0)
        self.assertEqual(score(["time", "off"], ["paid time off"], rules), 2.5, "the words that were typed count, and the phrase beside them")
        self.assertEqual(score(["the"], [], words("the the the")), 1.0, "a word counts once, however often the page says it")

    def test_search_gives_the_pages_best_first_and_by_id(self):
        for query, answer in QUERIES:
            self.assertEqual(search(query, PAGES, GLOSSARY), WITH[query], query)
            self.assertEqual(search(query, PAGES, GLOSSARY), search_another_way(query, PAGES, one_form(GLOSSARY)), query)
        self.assertEqual(search("pto", PAGES, GLOSSARY), [("p01", 1.0), ("p02", 0.5)], "what was typed stands before what was added")
        self.assertEqual([search("PTO, rules?", PAGES, GLOSSARY), search("pto pto rules", PAGES, GLOSSARY)], [WITH["pto rules"], WITH["pto rules"]], "capitals, marks, and a word typed twice change nothing")
        self.assertEqual([search("", PAGES, GLOSSARY), search("payroll", PAGES, GLOSSARY), search("pto", [], GLOSSARY)], [[], [], []])
        self.assertEqual(search("the", PAGES, GLOSSARY), [(f"p{number:02d}", 1.0) for number in range(1, 9)], "pages with one score stand in the order of their ids")
        self.assertEqual(search("the", list(reversed(PAGES)), GLOSSARY), search("the", PAGES, GLOSSARY), "whatever order the pages are handed in")

    def test_what_shipped_finds_nothing_for_three_queries_and_another_page_for_one(self):
        for query, answer in QUERIES:
            self.assertEqual(search_shipped(query, PAGES), TYPED[query], query)
            self.assertEqual(search_shipped(query, PAGES), search_another_way(query, PAGES, lambda word: []), query)
        self.assertEqual([query for query, answer in QUERIES if not search_shipped(query, PAGES)], ["sso", "wfh", "2fa"])
        self.assertEqual([first_right(QUERIES, PAGES, {}), search_shipped("pto rules", PAGES)[0][0]], [4, "p01"], "the page about the balance stands before the page about the rules")

    def test_with_the_glossary_every_query_has_its_page_first(self):
        self.assertEqual([first_right(QUERIES, PAGES, GLOSSARY), first_right([], PAGES, GLOSSARY), first_right([("sso", "p04")], PAGES, GLOSSARY)], [8, 0, 0])
        self.assertEqual([sum(len(search_shipped(query, PAGES)) for query, answer in QUERIES), sum(len(search(query, PAGES, GLOSSARY)) for query, answer in QUERIES)], [6, 10])
        self.assertEqual(search("laptop", PAGES, GLOSSARY), search_shipped("laptop", PAGES), "a query without an abbreviation is not changed")
        self.assertEqual([shown([]), shown([("p02", 1.5), ("p01", 1.0)])], ["nothing", "p02 1.5, p01 1.0"])

    def test_the_rule_has_its_limits(self):
        self.assertEqual(search("pto rule", PAGES, GLOSSARY), [("p01", 1.0), ("p02", 0.5)], "rule is not rules: the search knows no word forms")
        self.assertEqual(search("paid time off balance", PAGES, GLOSSARY)[0], ("p02", 3.0), "a long form that is typed is not turned into its abbreviation, so the page about the balance is not first")
        self.assertEqual(search("annual leave", PAGES, GLOSSARY), [("p09", 2.0)], "and the glossary of the worked example knows one long form for a word")
        self.assertEqual([page for page, points in search("pto", PAGES, GLOSSARY)], ["p01", "p02"], "so the page about annual leave is not found for pto")
        self.assertEqual(search("sso", [("x", "Sign on. Single rooms are on the first floor.")], GLOSSARY), [], "the words of a phrase have to stand in its order")
        self.assertEqual(search("sso", [("x", "A single. Sign on the line.")], GLOSSARY), [("x", 0.5)], "a phrase is found across the end of a sentence, because the marks are taken off")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy([PAGES, GLOSSARY, QUERIES])
        first = search("pto rules", PAGES, GLOSSARY)
        first.append(("p99", 9.0))
        self.assertEqual(search("pto rules", PAGES, GLOSSARY), WITH["pto rules"], "every call builds a new list")
        typed = ["pto", "pto"]
        expand(typed, GLOSSARY)
        self.assertEqual([typed, [PAGES, GLOSSARY, QUERIES]], [["pto", "pto"], before])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its expand replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def expand(typed, glossary):")
        end = source.index("def holds(page_words, phrase):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: every long form of a typed word is added; for wfh got ['work from home']\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.expand(["wfh", "pto"], starter.GLOSSARY), starter.search("wfh", PAGES, starter.GLOSSARY)], [["work from home", "paid time off"], WITH["wfh"]],
                         "as shipped, the first long form of each word is added, which finds what the worked example finds")

    def test_starter_check_catches_a_version_that_adds_a_shared_long_form_twice(self):
        body = '''def expand(typed, glossary):
    added = []
    for word in typed:
        if word in glossary:
            added.extend(glossary[word])
    return added'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a long form that two typed words share is added once; got ['paid time off', 'annual leave', 'annual leave', 'time off']")

    def test_starter_check_catches_a_version_that_follows_the_order_of_the_glossary(self):
        body = '''def expand(typed, glossary):
    added = []
    for word in glossary:
        if word in typed:
            for phrase in glossary[word]:
                added.append(phrase)
    return once(added)'''
        self.assertEqual(self.first_line_of(body),
                         "NOT OK: the long forms come in the order of the query, and then of the glossary; got ['paid time off', 'annual leave', 'work from home', 'remote work']")

    def test_starter_check_catches_a_version_that_adds_an_unknown_word_itself(self):
        body = '''def expand(typed, glossary):
    added = []
    for word in typed:
        for phrase in glossary.get(word, [word]):
            added.append(phrase)
    return once(added)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a typed word that the glossary does not know adds nothing; got ['laptop', 'single sign on']")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def expand(typed, glossary):
    added = []
    for word in typed:
        added = added + glossary.get(word, [])
    return once(added)'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_adds_every_long_form_of_a_typed_word(self):
        answer = practice_answer.expand
        glossary = practice_answer.GLOSSARY
        self.assertEqual(glossary, {"pto": ["paid time off", "annual leave"], "sso": ["single sign on"], "2fa": ["two factor authentication"], "wfh": ["work from home", "remote work"]})
        self.assertEqual([practice_answer.PAGES, practice_answer.QUERIES, practice_answer.ADDED], [PAGES, QUERIES, ADDED], "the practice has the pages and the queries of the worked example")
        self.assertEqual([answer(["wfh"], glossary), answer(["wfh", "pto"], glossary), answer(["laptop", "sso"], glossary), answer([], glossary), answer(["pto", "pto"], glossary)],
                         [["work from home", "remote work"], ["work from home", "remote work", "paid time off", "annual leave"], ["single sign on"], [], ["paid time off", "annual leave"]])
        self.assertEqual(answer(["pto", "leave"], {"pto": ["paid time off", "annual leave"], "leave": ["annual leave", "time off"]}), ["paid time off", "annual leave", "time off"])
        for query, answer_page in QUERIES:
            self.assertEqual(practice_answer.search(query, PAGES, glossary), EVERY[query], query)
            self.assertEqual(practice_answer.search(query, PAGES, glossary), search_another_way(query, PAGES, every_form(glossary)), query)
        self.assertEqual([sum(len(found) for found in EVERY.values()), practice_answer.first_right(QUERIES, PAGES, glossary)], [14, 8])
        before = copy.deepcopy(glossary)
        answer(["pto", "wfh"], glossary).append("changed")
        self.assertEqual(glossary, before, "the lists of the glossary are not changed")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def expand(typed, glossary):"))
        self.assertEqual(segment(answer, "def holds(page_words, phrase):"), segment(source, "def holds(page_words, phrase):"))
        self.assertEqual(segment(source, "ADDED = 0.5", "# The practice glossary"), segment(text, "ADDED = 0.5", "GLOSSARY = {"), "the practice has the pages of the worked example")
        self.assertEqual(segment(source, "# Each query with", "def expand("), segment(text, "# Each query with", "def expand("), "its queries, words, and once")
        self.assertEqual(segment(source, "def holds(", 'if __name__ == "__main__":'), segment(text, "def holds(", 'if __name__ == "__main__":'), "and the rest of its functions")
        self.assertIn("            added.append(glossary[word][0])\n", source)


def derive_trace():
    """Everything the animation shows, from the real functions: for every
    query the long forms that are added, the pages found as typed and with
    the glossary, and whether the page that answers it is first; the
    totals; the points of the two pages for one query; and the practice
    variation."""
    rows = []
    for query, answer in QUERIES:
        typed = search_shipped(query, PAGES)
        found = search(query, PAGES, GLOSSARY)
        rows.append({"query": query, "answer": answer, "added": expand(once(words(query)), GLOSSARY),
                     "typed": [list(pair) for pair in typed], "glossary": [list(pair) for pair in found],
                     "typedRight": bool(typed) and typed[0][0] == answer, "glossaryRight": bool(found) and found[0][0] == answer})
    example = []
    typed_words = once(words("pto rules"))
    added = expand(typed_words, GLOSSARY)
    for page, points in search_shipped("pto rules", PAGES):
        page_words = words(TEXTS[page])
        example.append({"page": page, "text": TEXTS[page], "typed": [word for word in typed_words if word in page_words],
                        "added": [phrase for phrase in added if holds(page_words, phrase)], "points": score(typed_words, added, page_words)})
    every = practice_answer.GLOSSARY
    results = {query: [list(pair) for pair in practice_answer.search(query, PAGES, every)] for query, answer in QUERIES}
    return {
        "added": ADDED,
        "queries": rows,
        "typedRight": first_right(QUERIES, PAGES, {}),
        "glossaryRight": first_right(QUERIES, PAGES, GLOSSARY),
        "typedFound": sum(len(row["typed"]) for row in rows),
        "glossaryFound": sum(len(row["glossary"]) for row in rows),
        "example": {"query": "pto rules", "pages": example},
        "practice": {"forms": sum(len(forms) for forms in every.values()), "found": sum(len(found) for found in results.values()),
                     "right": practice_answer.first_right(QUERIES, PAGES, every), "results": results},
    }


class AnimationFixtures(unittest.TestCase):
    def test_queries_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "queries.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"added": ADDED, "pages": [list(page) for page in PAGES], "glossary": GLOSSARY, "queries": [list(query) for query in QUERIES],
                                "practiceGlossary": practice_answer.GLOSSARY})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
