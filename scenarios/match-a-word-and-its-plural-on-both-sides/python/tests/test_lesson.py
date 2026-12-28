"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the four pages and the four queries of the lesson, by hand, and on
words and small searches made for one purpose each. The same functions on a
list of sixty real words with their plurals, and on seeded pages and queries,
are measured in test_measurements.py."""
import random
import unittest

from lesson_support import PACKAGE, expected, run_alone, run_source_alone
from plural_match import practice_answer, starter
from plural_match.solution import PAGES, QUERIES, best, plain, stem, stemmed, told

STUB = (PACKAGE / "starter.py").read_text(encoding="utf-8")
SHIPPED = STUB[STUB.index("def stem(word):"):STUB.index("def stemmed(text):")]
FIRST = "NOT OK: stem gives {} for boxes; a box has boxes, so after an x the whole ending es goes, and not the s alone\n"
SECOND = "NOT OK: stem gives {} for addresses; after ss the ending es goes, and the two letters s stay: address\n"
THIRD = "NOT OK: stem gives {} for invoices; the word is invoice, so its e stays: the ending es is cut after ss and after x, and after nothing else\n"
FOURTH = "NOT OK: stem gives {} for cases; one s before the es is not enough, since the word is case: look for the four letters sses\n"
IES = '    if len(word) > 4 and word.endswith("ies"):\n        return word[:-3] + "y"\n'
LAST = '    if len(word) > 3 and word.endswith("s") and not word.endswith(("ss", "us")):\n        return word[:-1]\n    return word'


def edited(body):
    """The starter with another body of stem."""
    assert STUB.count(SHIPPED) == 1
    return STUB.replace(SHIPPED, f"def stem(word):\n{body}\n\n\n")


def shared(one, other):
    """The second calculation of a count: the words of one list that the other list has, each once."""
    found = []
    for word in one:
        if word in other and word not in found:
            found.append(word)
    return len(found)


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_four_pages_and_four_queries_that_have_the_other_form_of_their_words(self):
        self.assertEqual([list(PAGES), [len(text.split()) for text in PAGES.values()], [wanted for query, wanted in QUERIES], [query for query, wanted in QUERIES], [shared(plain(query), plain(PAGES[wanted])) for query, wanted in QUERIES],
                          [shared(stemmed(query), stemmed(PAGES[wanted])) for query, wanted in QUERIES], all(text == text.lower() and text.isascii() for text in list(PAGES.values()) + [query for query, wanted in QUERIES])],
                         [["refunds", "policy", "invoice", "address"], [8, 6, 6, 6], ["refunds", "policy", "invoice", "address"], ["refund for my cards", "deliveries and policies", "invoices for orders", "addresses on accounts"], [0, 0, 1, 1], [2, 2, 3, 2], True],
                         "four pages and a query for each; a query writes the plural where its page has the singular, or the other way round, so as written a query and its page share no word or one small word, and without the plural endings two or three")

    def test_the_python_constructs_do_what_the_page_says(self):
        name, count = ("invoice", 1)
        total = 0
        total += "a" == "a"
        total += "a" == "b"
        self.assertEqual(["policies".endswith("ies"), "address".endswith(("ss", "us")), "status".endswith(("ss", "us")), "refunds".endswith(("ss", "us")), "policies"[:-3] + "y", "refunds"[:-1], "ab"[:-3], len("ties") > 4, "  Two  words ".lower().split(), "".split(),
                          {"a", "b", "c"} & {"b", "c", "d"} == {"b", "c"}, len({"for", "for", "my"}), set(["b", "a", "b"]) == {"a", "b"}, [name, count], total, f"{'query':<25}|", f"{1} word{'s' if 1 != 1 else ''}", f"{3} word{'s' if 3 != 1 else ''}",
                          " ".join(["delivery", "and", "policy"]), list({"x": 1, "a": 2}.items()), (None, 0)[0] is None, "refunds".endswith("")],
                         [True, True, True, False, "policy", "refund", "", False, ["two", "words"], [], True, 2, True, ["invoice", 1], 1, "query                    |", "1 word", "3 words", "delivery and policy", [("x", 1), ("a", 2)], True, True],
                         "endswith takes one ending or a tuple of endings; a slice with a negative end leaves the last letters off; a set holds each word once, and & gives the words that two sets share; split cuts at blanks of any length")

    def test_plain_gives_the_words_of_a_text_in_small_letters(self):
        self.assertEqual([plain("Late Deliveries"), plain("  two  spaces "), plain(""), plain("refunds REFUNDS"), plain("tab\tand\nline"), plain(PAGES["invoice"])],
                         [["late", "deliveries"], ["two", "spaces"], [], ["refunds", "refunds"], ["tab", "and", "line"], ["download", "an", "invoice", "for", "an", "order"]])

    def test_stem_cuts_a_plural_ending_and_leaves_short_words_and_words_in_ss_and_us(self):
        words = ["refunds", "refund", "policies", "policy", "cities", "ties", "pies", "flies", "address", "glass", "status", "bonus", "plus", "bus", "gas", "yes", "is", "us", "s", "", "cards", "accounts", "orders", "invoices", "cases", "news", "this", "series", "movies",
                 "boxes", "addresses", "glasses", "Refunds", "POLICIES", "ies", "sies", "sss"]
        self.assertEqual([stem(word) for word in words],
                         ["refund", "refund", "policy", "policy", "city", "tie", "pie", "fly", "address", "glass", "status", "bonus", "plus", "bus", "gas", "yes", "is", "us", "s", "", "card", "account", "order", "invoice", "case", "new", "thi", "sery", "movy",
                          "boxe", "addresse", "glasse", "Refund", "POLICIES", "ies", "sie", "sss"],
                         "refunds and refund give refund, policies and policy give policy; a word of four letters in ies loses its s alone, so that ties gives tie; address, status and bus are left as they are; and the rule also makes new of news and movy of movies")
        rng = random.Random(1682)
        for _ in range(400):
            word = "".join(rng.choice("aeisuxy") for _ in range(rng.randint(0, 8)))
            once = stem(word)
            self.assertEqual([stem(once), once in (word, word[:-1], word[:-3] + "y"), len(once) <= len(word), once == word or word.endswith("s")], [once, True, True, True], word)

    def test_stemmed_reads_a_text_word_by_word(self):
        self.assertEqual([stemmed("Late Deliveries"), stemmed("refunds REFUNDS Refunds"), stemmed(""), stemmed(QUERIES[0][0]), stemmed(PAGES["refunds"]), stemmed(QUERIES[3][0]), stemmed("tab\tand\nlines")],
                         [["late", "delivery"], ["refund", "refund", "refund"], [], ["refund", "for", "my", "card"], ["how", "refund", "are", "paid", "back", "to", "your", "card"], ["addresse", "on", "account"], ["tab", "and", "line"]],
                         "the letters are made small before a word is looked at, so a word in capital letters loses its ending too; and addresses gives addresse, which is the case of the practice variation")

    def test_best_gives_the_page_with_the_most_words_of_the_query(self):
        pages = {"first": "a tie", "second": "tie b", "third": "tie b c"}
        self.assertEqual([best("tie", pages, plain), best("tie b", pages, plain), best("c b tie tie", pages, plain), best("nothing here", pages, plain), best("", pages, plain), best("tie", {}, plain), best("ties", pages, plain), best("ties", pages, stemmed),
                          best("B", pages, plain), type(best("tie", pages, plain)), best("a a a", {"x": "b", "y": "a a"}, plain), best("tie b", dict(reversed(list(pages.items()))), plain)],
                         [("first", 1), ("second", 2), ("third", 3), (None, 0), (None, 0), (None, 0), (None, 0), ("first", 1), ("second", 1), tuple, ("y", 1), ("third", 2)],
                         "of pages with as many words the first is given; a word that stands twice counts once; no page at all, and no word in common, give None and 0")
        rng = random.Random(1683)
        for _ in range(100):
            texts = {f"p{number}": " ".join(rng.choice("abcdefg") for _ in range(rng.randint(0, 5))) for number in range(rng.randint(0, 5))}
            query = " ".join(rng.choice("abcdefg") for _ in range(rng.randint(0, 4)))
            counts = [shared(query.split(), text.split()) for text in texts.values()]
            most = max(counts, default=0)
            self.assertEqual(best(query, texts, plain), (list(texts)[counts.index(most)] if most else None, most), (query, texts))

    def test_as_shipped_one_query_finds_its_page_by_a_small_word_two_find_another_page_and_one_nothing(self):
        found = [best(query, PAGES, plain) for query, wanted in QUERIES]
        self.assertEqual([found, [name == wanted for (name, count), (query, wanted) in zip(found, QUERIES)], sorted(set(plain(QUERIES[2][0])) & set(plain(PAGES["invoice"]))), sorted(set(plain(QUERIES[3][0])) & set(plain(PAGES["address"]))),
                          sorted(set(plain(QUERIES[0][0])) & set(plain(PAGES["policy"]))), sorted(set(plain(QUERIES[2][0])) & set(plain(PAGES["policy"]))), [shared(plain(QUERIES[2][0]), plain(text)) for text in PAGES.values()],
                          [shared(plain(QUERIES[0][0]), plain(text)) for text in PAGES.values()], [shared(plain(QUERIES[1][0]), plain(text)) for text in PAGES.values()], [shared(plain(QUERIES[3][0]), plain(text)) for text in PAGES.values()]],
                         [[("policy", 1), (None, 0), ("policy", 1), ("address", 1)], [False, False, False, True], ["for"], ["on"], ["for"], ["for"], [0, 1, 1, 0], [0, 1, 1, 0], [0, 0, 0, 0], [0, 0, 0, 1]],
                         "as shipped the query about a refund finds the page about a policy, by the word for; the query about invoices finds the same page by the same word, since that page stands before its own, which has the word too; the query about deliveries "
                         "finds nothing; and the query about addresses finds its page by the word on")

    def test_with_the_rule_every_query_finds_its_page_by_two_or_three_words(self):
        found = [best(query, PAGES, stemmed) for query, wanted in QUERIES]
        self.assertEqual([found, [name == wanted for (name, count), (query, wanted) in zip(found, QUERIES)], sorted(set(stemmed(QUERIES[0][0])) & set(stemmed(PAGES["refunds"]))), sorted(set(stemmed(QUERIES[1][0])) & set(stemmed(PAGES["policy"]))),
                          sorted(set(stemmed(QUERIES[2][0])) & set(stemmed(PAGES["invoice"]))), sorted(set(stemmed(QUERIES[3][0])) & set(stemmed(PAGES["address"])))],
                         [[("refunds", 2), ("policy", 2), ("invoice", 3), ("address", 2)], [True] * 4, ["card", "refund"], ["delivery", "policy"], ["for", "invoice", "order"], ["account", "on"]],
                         "with the rule each query finds its page: by card and refund, by delivery and policy, by for, invoice and order, and by account and on")

    def test_the_rule_on_one_side_alone_finds_no_more_than_no_rule_and_can_find_less(self):
        query, text = "refunds for cards", PAGES["refunds"]
        self.assertEqual([shared(plain(query), plain(text)), shared(stemmed(query), stemmed(text)), shared(stemmed(query), plain(text)), shared(plain(query), stemmed(text)), shared(stemmed("refund for card"), plain(text)), shared(plain("refund for card"), stemmed(text))],
                         [1, 2, 1, 0, 1, 2],
                         "the page says refunds and card: read as written, a query for refunds and cards shares the word refunds with it, and with the rule on both sides refund and card; with the rule on the page alone it shares nothing, since the page then "
                         "says refund and the query refunds")

    def test_told_says_what_a_search_found(self):
        self.assertEqual([told(("invoice", 1)), told(("refunds", 2)), told((None, 0)), told(("a", 0)), told(("policy", 10))], ["invoice (1 word)", "refunds (2 words)", "nothing", "a (0 words)", "policy (10 words)"])

    def test_inputs_are_not_modified(self):
        before = repr([PAGES, QUERIES])
        for query, wanted in QUERIES:
            best(query, PAGES, plain)
            best(query, PAGES, stemmed)
        words = stemmed("two words")
        words.append("more")
        self.assertEqual([repr([PAGES, QUERIES]), stemmed("two words"), plain("a b") is not plain("a b")], [before, ["two", "word"], True])


class PracticeVariation(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), FIRST.format("boxe"))

    def test_starter_as_shipped_cuts_as_the_worked_example_cuts(self):
        self.assertEqual([list(starter.PAGES.items()), starter.QUERY, starter.WORDS, [starter.stem(word) for word in starter.WORDS], starter.best(starter.QUERY, starter.PAGES, starter.stemmed), list(practice_answer.PAGES.items()), practice_answer.QUERY, practice_answer.WORDS],
                         [list(PAGES.items()), QUERIES[3][0], ["boxes", "addresses", "invoices", "cases", "policies"], ["boxe", "addresse", "invoice", "case", "policy"], ("address", 2), list(PAGES.items()), QUERIES[3][0], starter.WORDS],
                         "the practice file has the pages of the worked example, in their order, and its last query; as shipped boxes gives boxe and addresses gives addresse, and the query finds its page by two words")
        rng = random.Random(1684)
        compared = 0
        for module in (starter, practice_answer):
            for _ in range(150):
                word = "".join(rng.choice("aeisuxy") for _ in range(rng.randint(0, 8)))
                texts = {f"p{number}": " ".join(rng.choice(["tie", "ties", "policy", "policies", "for", "Bus"]) for _ in range(rng.randint(0, 4))) for number in range(rng.randint(0, 4))}
                query = " ".join(rng.choice(["tie", "ties", "policy", "policies", "for", "Bus"]) for _ in range(rng.randint(0, 3)))
                self.assertEqual([module.stemmed(query), module.best(query, texts, module.stemmed), module.best(query, texts, plain)], [stemmed(query), best(query, texts, stemmed), best(query, texts, plain)], (module.__name__, query, texts))
                if module is starter or not word.endswith(("sses", "xes")):
                    self.assertEqual(module.stem(word), stem(word), (module.__name__, word))
                compared += 1
        self.assertEqual(compared, 300)

    def test_starter_check_catches_a_version_whose_new_test_comes_after_the_test_for_an_s(self):
        late = f'{IES}    if len(word) > 3 and word.endswith("s") and not word.endswith(("ss", "us")):\n        return word[:-1]\n    if len(word) > 4 and word.endswith(("sses", "xes")):\n        return word[:-2]\n    return word'
        result = run_source_alone(edited(late))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", FIRST.format("boxe")])

    def test_starter_check_catches_a_version_that_cuts_after_x_alone_and_one_that_cuts_a_letter_too_many(self):
        result = run_source_alone(edited(f'{IES}    if len(word) > 4 and word.endswith("xes"):\n        return word[:-2]\n{LAST}'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", SECOND.format("addresse")])
        result = run_source_alone(edited(f'{IES}    if len(word) > 4 and word.endswith("sses"):\n        return word[:-3]\n    if len(word) > 4 and word.endswith("xes"):\n        return word[:-2]\n{LAST}'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", SECOND.format("addres")])

    def test_starter_check_catches_a_version_that_cuts_es_from_every_word(self):
        result = run_source_alone(edited(f'{IES}    if len(word) > 4 and word.endswith("es"):\n        return word[:-2]\n{LAST}'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", THIRD.format("invoic")])

    def test_starter_check_catches_a_version_that_looks_for_one_s_before_the_es(self):
        result = run_source_alone(edited(f'{IES}    if len(word) > 4 and word.endswith(("ses", "xes")):\n        return word[:-2]\n{LAST}'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", FOURTH.format("cas")])

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        first = f'{IES}    if word.endswith("sses") and len(word) > 4:\n        return word[:-2]\n    if word.endswith("xes") and len(word) > 4:\n        return word[:-2]\n{LAST}'
        second = f'{IES}    if len(word) > 4 and (word[-4:] == "sses" or word[-3:] == "xes"):\n        return word[:-2]\n{LAST}'
        for source in (edited(first), edited(second)):
            result = run_source_alone(source)
            self.assertEqual([result.returncode, result.stderr], [0, ""], result.stdout)
            self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))
        self.assertEqual(expected("expected-practice-output.txt").splitlines()[-2:], ["addresses on accounts finds address by 3 words", "OK"])
        self.assertIn("Expected:   addresses on accounts finds address by 3 words\n", STUB)

    def test_answer_cuts_es_after_ss_and_after_x(self):
        answer = practice_answer.stem
        words = ["boxes", "addresses", "taxes", "classes", "processes", "inboxes", "glasses", "kisses", "invoices", "cases", "houses", "policies", "refunds", "address", "box", "status", "axes", "sses", "xes", "wishes", "batches", "bonuses", "sizes", "ties", "asses"]
        self.assertEqual([answer(word) for word in words],
                         ["box", "address", "tax", "class", "process", "inbox", "glass", "kiss", "invoice", "case", "house", "policy", "refund", "address", "box", "status", "axe", "sse", "xes", "wishe", "batche", "bonuse", "size", "tie", "ass"],
                         "after ss and after x the ending es goes: addresses gives address and boxes gives box; invoices, cases and houses lose their s alone; and wishes, batches and bonuses are not joined with their words by this answer either")
        self.assertEqual([practice_answer.best(practice_answer.QUERY, PAGES, practice_answer.stemmed), sorted(set(practice_answer.stemmed(practice_answer.QUERY)) & set(practice_answer.stemmed(PAGES["address"])))], [("address", 3), ["account", "address", "on"]])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        head, rest = answer.split("# --- answer begins ---\n")
        region, tail = rest.split("# --- answer ends ---\n")
        stub_head, stub_rest = STUB.split("def stem(word):")
        stub_tail = stub_rest[stub_rest.index("def stemmed(text):"):]
        self.assertEqual(head.split('"""', 2)[2], stub_head.split('"""', 2)[2])
        self.assertEqual(tail.lstrip("\n"), stub_tail)
        self.assertEqual([region.count("def "), starter.PAGES, starter.QUERY, starter.WORDS], [1, practice_answer.PAGES, practice_answer.QUERY, practice_answer.WORDS])


if __name__ == "__main__":
    unittest.main()
