"""Measurements behind the claims of the page, and checks of the fixtures.

Two things are measured with the functions of the lesson files. First, what the
rule does with sixty real words and their plurals: that is a fact about the
rule. Second, how often a seeded keyword search finds the page that a query
was made from, with the words read in seven ways: 300 pages and 2,000 queries a
run, five runs. Every number that the page gives is pinned here, the two main
ones are worked out a second time by a slow search, and the fixtures are held
against what the lesson files do.

The pages and the queries are made up; the numbers of the search show the
direction of each way of reading, not the size of the effect on a real help
center."""
import json
import math
import unittest

from lesson_support import ALSO, FILLER, FIXTURES, OTHER, PAIRS, RUN, groups, harsh, joined, measured, one_apart, right, same, world
from trace_support import SEARCHES, TEXTS, WORDS, derive_matching, derive_trace
from plural_match import practice_answer, solution, starter

KIND = {word: kind for kind, pairs in PAIRS.items() for pair in pairs for word in pair}


def slow(seed, for_query, for_page):
    """The second calculation of the search: every page is scored for every query, and the first of the best is given."""
    pages, queries = world(seed)
    index = [set(for_page(word) for word in text) for text in pages]
    counts = {}
    for page in index:
        for word in page:
            counts[word] = counts.get(word, 0) + 1
    found = []
    for target, query in queries:
        best, top = 0.0, None
        for number, page in enumerate(index):
            score = 0.0
            for word in sorted({for_query(word) for word in query}):
                if word in page:
                    score += math.log(len(index) / counts[word])
            if score > best:
                best, top = score, number
        found.append(top == target)
    return found


class TheListOfWords(unittest.TestCase):
    def test_the_list_has_sixty_words_with_their_plurals_and_five_pairs_that_are_no_plural(self):
        every = [word for pairs in PAIRS.values() for pair in pairs for word in pair]
        self.assertEqual([{kind: len(pairs) for kind, pairs in PAIRS.items()}, len(every), len(set(every)), len(OTHER), all(one != many for pairs in PAIRS.values() for one, many in pairs), all(many == one + "s" for one, many in PAIRS["s"]),
                          all(one.endswith("y") and many == one[:-1] + "ies" for one, many in PAIRS["ies"]), all(many == one + "es" for one, many in PAIRS["es"]), all(one.endswith("ie") and many == one + "s" for one, many in PAIRS["ie"]),
                          all(many == one + "s" for many, one in OTHER), all(word.isascii() and word.islower() for word in every + FILLER + ALSO), len(FILLER), len(set(FILLER) & set(every))],
                         [{"s": 30, "ies": 10, "es": 10, "ie": 4, "odd": 6}, 120, 120, 5, True, True, True, True, True, True, True, 36, 0])

    def test_the_rule_joins_forty_of_the_sixty_pairs_and_also_five_pairs_that_are_not_one_word(self):
        self.assertEqual([joined(solution.stem), groups(solution.stem), [solution.stem(many) for one, many in PAIRS["es"][:3]], [solution.stem(many) for one, many in PAIRS["ie"]], [solution.stem(many) for one, many in PAIRS["odd"]]],
                         [({"s": 30, "ies": 10, "es": 0, "ie": 0, "odd": 0}, [["news", "new"], ["customs", "custom"], ["goods", "good"], ["premises", "premise"], ["means", "mean"]]),
                          [["custom", "customs"], ["good", "goods"], ["mean", "means"], ["new", "news"], ["premise", "premises"]], ["addresse", "boxe", "taxe"], ["movy", "cooky", "calory", "selfy"], ["children", "people", "men", "feet", "mice", "analyse"]],
                         "the rule brings all 30 plurals in s and all 10 in ies to the form of their word; it joins none of the 10 plurals in es, since addresses gives addresse; none of the 4 words in ie, since movies gives movy; and none of the 6 that follow no "
                         "rule. And it reads news as new and customs as custom, which are other words")

    def test_the_answer_of_the_practice_variation_joins_six_more_and_a_harsh_rule_joins_fewer_and_mixes_more(self):
        self.assertEqual([joined(practice_answer.stem)[0], [one for one, many in PAIRS["es"] if practice_answer.stem(one) == practice_answer.stem(many)], [practice_answer.stem(many) for one, many in PAIRS["es"][6:]], joined(harsh)[0], groups(harsh),
                          [harsh(word) for word in ("police", "policy", "policies", "university", "universe", "refunds", "address", "shipments", "settings")], groups(practice_answer.stem)],
                         [{"s": 30, "ies": 10, "es": 6, "ie": 0, "odd": 0}, ["address", "box", "tax", "class", "process", "inbox"], ["batche", "wishe", "bonuse", "crashe"], {"s": 21, "ies": 9, "es": 6, "ie": 0, "odd": 0},
                          [["bus", "busy"], ["custom", "customs"], ["good", "goods"], ["mean", "means"], ["new", "news"], ["organ", "organization"], ["police", "policies", "policy"], ["premise", "premises"], ["universe", "university"]],
                          ["polic", "polic", "polic", "univers", "univers", "refund", "addres", "shipment", "setting"], [["custom", "customs"], ["good", "goods"], ["mean", "means"], ["new", "news"], ["premise", "premises"]]],
                         "with es cut after ss and after x the answer joins 46 of the 60 pairs: address, box, tax, class, process and inbox, and not batch, wish, bonus and crash. A rule that cuts the first of fourteen endings joins 36, since it cuts a word and "
                         "its plural at other places, as in shipment and ship for shipments and shipment, and it makes one word of police and policy, of universe and university, of organ and organization, and of bus and busy")

    def test_a_match_of_words_one_letter_apart_joins_the_plurals_that_add_one_letter_and_takes_change_for_charge(self):
        known = {frozenset(pair) for pairs in PAIRS.values() for pair in pairs}
        words = sorted({word for pairs in PAIRS.values() for pair in pairs for word in pair} | {word for pair in OTHER for word in pair} | set(FILLER))
        near = [[one, other] for place, one in enumerate(words) for other in words[place + 1:] if one_apart(one, other) and frozenset((one, other)) not in known]
        self.assertEqual([{kind: sum(1 for one, many in pairs if one_apart(one, many)) for kind, pairs in PAIRS.items()}, near, [one_apart(*pair) for pair in (("card", "cards"), ("card", "cart"), ("card", "card"), ("card", "cord"), ("policy", "policies"), ("box", "boxes"), ("", "a"), ("ab", "ba"), ("", ""))]],
                         [{"s": 30, "ies": 0, "es": 0, "ie": 4, "odd": 2}, [["add", "and"], ["can", "man"], ["change", "charge"], ["custom", "customs"], ["get", "set"], ["good", "goods"], ["man", "mean"], ["mean", "means"], ["mean", "men"], ["new", "news"],
                                                                         ["premise", "premises"], ["seat", "set"], ["wish", "with"]], [True, True, True, True, False, False, True, False, True]],
                         "one letter apart are the 30 plurals in s, the 4 words in ie and 2 of the odd ones, 36 of 60 pairs, and no plural in ies or es; and 13 more pairs of the list, among them change and charge, wish and with, and get and set")


class TheSeededSearch(unittest.TestCase):
    def test_a_run_has_300_pages_of_seven_or_eight_words_and_2000_queries_of_two_or_three(self):
        pages, queries = world(RUN["seed"])
        written = {2: 0, 1: 0, 0: 0}
        for number in range(RUN["runs"]):
            texts, asked = world(RUN["seed"] + number)
            for target, query in asked:
                written[sum(1 for word in query[:2] if word in texts[target])] += 1
        self.assertEqual([len(pages), len(queries), sorted({len(text) for text in pages}), sorted({len(query) for target, query in queries}), all(sum(1 for word in text if word in KIND) == 2 for text in pages), all(query[0] in KIND and query[1] in KIND for target, query in queries),
                          all(0 <= target < 300 for target, query in queries), written, sum(written.values())],
                         [300, 2000, [7, 8], [2, 3], True, True, True, {2: 2421, 1: 5054, 0: 2525}, 10000],
                         "a page has two of the sixty words, each in its singular or its plural, and five small words, and now and then a sixth; a query asks for the two words of a page. Of 10,000 queries, 2,421 write both words as their page writes them, "
                         "5,054 one of the two, and 2,525 neither")

    def test_the_runs_are_the_same_every_time_and_another_seed_gives_another(self):
        world.cache_clear()
        first = world(RUN["seed"])
        world.cache_clear()
        self.assertEqual([world(RUN["seed"]) == first, world(RUN["seed"] + 1) == first], [True, False])

    def test_as_shipped_a_search_finds_its_page_for_36_in_100_queries(self):
        by_written = {2: [0, 0], 1: [0, 0], 0: [0, 0]}
        for number in range(RUN["runs"]):
            texts, asked = world(RUN["seed"] + number)
            for (target, query), found in zip(asked, slow(RUN["seed"] + number, same, same)):
                key = sum(1 for word in query[:2] if word in texts[target])
                by_written[key][0] += 1
                by_written[key][1] += found
        self.assertEqual([measured()["shipped"], by_written], [3575, {2: [2421, 2381], 1: [5054, 1194], 0: [2525, 0]}],
                         "read as written, 3,575 of 10,000 queries find their page: 2,381 of the 2,421 that write both words as the page does, 1,194 of the 5,054 that write one of them so, and none of the 2,525 that write neither")

    def test_with_the_rule_on_both_sides_it_finds_68_in_100_and_on_one_side_alone_fewer_than_with_no_rule(self):
        by_kind = {True: [0, 0], False: [0, 0]}
        for number in range(RUN["runs"]):
            texts, asked = world(RUN["seed"] + number)
            for (target, query), found in zip(asked, slow(RUN["seed"] + number, solution.stem, solution.stem)):
                key = all(KIND[word] in ("s", "ies") for word in query[:2])
                by_kind[key][0] += 1
                by_kind[key][1] += found
        found = measured()
        self.assertEqual([found["rule"], found["query alone"], found["pages alone"], by_kind], [6829, 3144, 2934, {True: [4221, 3993], False: [5779, 2836]}],
                         "with the rule on both sides 6,829 of 10,000 queries find their page: 3,993 of the 4,221 whose two words have a plural in s or ies, and 2,836 of the others. With the rule on the query alone 3,144 find it, and on the pages alone "
                         "2,934: fewer than the 3,575 with no rule at all")

    def test_a_second_calculation_by_a_slow_search_agrees(self):
        self.assertEqual([[sum(slow(RUN["seed"], same, same)), sum(slow(RUN["seed"], solution.stem, solution.stem))], [right(RUN["seed"], same, same), right(RUN["seed"], solution.stem, solution.stem)]], [[711, 1378], [711, 1378]])

    def test_the_answer_finds_more_a_harsh_rule_fewer_and_a_match_one_letter_apart_nearly_as_many_as_the_rule(self):
        found = measured()
        self.assertEqual([found["practice"], found["harsh"], found["one letter apart"], sorted(found)], [7486, 6390, 6611, ["harsh", "one letter apart", "pages alone", "practice", "query alone", "rule", "shipped"]],
                         "with the answer of the practice variation 7,486 of 10,000 queries find their page; with the harsh rule 6,390; and with a match of words that are one letter apart, on the words as written, 6,611, where the rule finds 6,829")


class ThePage(unittest.TestCase):
    def test_the_numbers_of_the_page_are_those_of_the_worked_example(self):
        self.assertEqual([[solution.best(query, solution.PAGES, solution.plain) for query, wanted in solution.QUERIES], [solution.best(query, solution.PAGES, solution.stemmed) for query, wanted in solution.QUERIES], solution.stemmed("deliveries and policies"),
                          solution.stem("addresses"), practice_answer.stem("addresses"), practice_answer.best(starter.QUERY, starter.PAGES, practice_answer.stemmed), solution.stem("news"), solution.stem("movies"), 30 + 10, 40 + 6, 21 + 9 + 6],
                         [[("policy", 1), (None, 0), ("policy", 1), ("address", 1)], [("refunds", 2), ("policy", 2), ("invoice", 3), ("address", 2)], ["delivery", "and", "policy"], "addresse", "address", ("address", 3), "new", "movy", 40, 46, 36])


class TheFixtures(unittest.TestCase):
    def test_search_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "search.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"pages": [[name, text] for name, text in solution.PAGES.items()], "queries": [list(pair) for pair in solution.QUERIES], "practice": {"query": starter.QUERY, "words": starter.WORDS}})
        self.assertEqual([list(starter.PAGES.items()), list(practice_answer.PAGES.items()), starter.QUERY, practice_answer.WORDS], [list(solution.PAGES.items()), list(solution.PAGES.items()), solution.QUERIES[3][0], starter.WORDS])

    def test_expected_trace_is_what_the_solution_does(self):
        trace = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        self.assertEqual(trace, json.loads(json.dumps(derive_trace())))
        self.assertEqual([[page["name"] for page in trace["pages"]], trace["pages"][0]["rule"], [query["shipped"]["best"] for query in trace["queries"]], [query["rule"]["best"] for query in trace["queries"]], [query["shipped"]["told"] for query in trace["queries"]],
                          [query["rule"]["told"] for query in trace["queries"]], trace["queries"][0]["rule"]["counts"], trace["found"], trace["most"], trace["practice"]],
                         [["refunds", "policy", "invoice", "address"], ["how", "refund", "are", "paid", "back", "to", "your", "card"], [["policy", 1], [None, 0], ["policy", 1], ["address", 1]], [["refunds", 2], ["policy", 2], ["invoice", 3], ["address", 2]],
                          ["policy (1 word)", "nothing", "policy (1 word)", "address (1 word)"], ["refunds (2 words)", "policy (2 words)", "invoice (3 words)", "address (2 words)"], [["refunds", 2], ["policy", 1], ["invoice", 1], ["address", 0]], {"shipped": 1, "rule": 4}, 1,
                          {"query": "addresses on accounts", "words": ["boxes", "addresses", "invoices", "cases", "policies"], "shipped": {"stems": ["boxe", "addresse", "invoice", "case", "policy"], "best": ["address", 2]},
                           "answer": {"stems": ["box", "address", "invoice", "case", "policy"], "best": ["address", 3]}}])

    def test_matching_fixture_is_what_the_lesson_files_give_for_other_words_and_searches(self):
        matching = json.loads((FIXTURES / "matching.json").read_text(encoding="utf-8"))
        self.assertEqual(matching, json.loads(json.dumps(derive_matching())))
        self.assertEqual([len(matching["stems"]), len(WORDS), sum(1 for row in matching["stems"] if row[1] != row[0]), sum(1 for row in matching["stems"] if row[1] != row[2]), sum(1 for row in matching["stems"] if row[2] != row[3]), len(matching["texts"]), len(TEXTS),
                          len(matching["searches"]), len(SEARCHES), len(matching["seeded"]), sum(1 for row in matching["seeded"] if row[2] != row[3]), sum(1 for row in matching["seeded"] if row[3] != row[4]), sum(1 for row in matching["seeded"] if row[2][0] is None),
                          sum(1 for row in matching["seeded"] if row[3][0] is None)],
                         [212, 51, 89, 0, 14, 8, 8, 8, 8, 40, 12, 2, 9, 4])


if __name__ == "__main__":
    unittest.main()
