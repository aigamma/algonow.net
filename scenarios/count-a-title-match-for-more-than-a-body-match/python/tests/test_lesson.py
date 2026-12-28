"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the six pages of the lesson and on small texts made for one
purpose each. The same functions on a seeded help center are measured in
test_measurements.py."""
import math
import unittest

from lesson_support import PACKAGE, expected, one, run_alone, run_source_alone
from trace_support import BY_HAND, SMALL
from title_weight import practice_answer, starter
from title_weight.solution import PAGES, QUERY, WEIGHT, matches, ranked, scored, scores, text_of

STUB = (PACKAGE / "starter.py").read_text(encoding="utf-8")
SHIPPED = '''def text_of(page, weights=WEIGHTS):
    """Your change goes here. As shipped: the title and the body, each
    as often as its weight says, and no other field."""
    return " ".join([page["title"]] * weights["title"] + [page["body"]] * weights["body"])
'''
LOG2 = math.log(2)
NOT_READ = "NOT OK: the text of the page Send an item back has no word of the query; its tags have the word refund\n"
MISCOUNTED = ("NOT OK: in the text of the page Send an item back the word refund is counted {} and the words {}; its tags have the word once and their weight is 3, so 3 and 42 are right: the title five times, the body, and the tags three times\n")
NOT_ALONE = ("NOT OK: with a weight of 2 for the tags alone the word refund is counted {} and the words {} in the text of the page Send an item back; its two tags twice are 4 words with the word refund 2 times\n")


def edited(body):
    """The starter with another body of text_of."""
    assert STUB.count(SHIPPED) == 1
    return STUB.replace(SHIPPED, f"def text_of(page, weights=WEIGHTS):\n{body}")


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_six_pages_and_a_query_of_two_words(self):
        bodies = [page["body"].split() for page in PAGES]
        titles = [page["title"].lower().split() for page in PAGES]
        self.assertEqual([len(PAGES), [page["title"] for page in PAGES], QUERY, WEIGHT, [len(body) for body in bodies], [[body.count("refund"), body.count("policy")] for body in bodies], [[title.count("refund"), title.count("policy")] for title in titles],
                          [sorted(page) for page in PAGES] == [["body", "title"]] * 6, all(page["body"].isascii() and page["body"] == page["body"].lower() and page["title"].isascii() for page in PAGES), [len(title) for title in titles]],
                         [6, ["Refund policy", "Order status", "Gift cards", "Privacy policy", "Shipping times", "Contact us"], "refund policy", 5, [59, 13, 7, 26, 18, 10], [[1, 1], [2, 1], [1, 0], [0, 1], [0, 0], [0, 0]],
                          [[1, 1], [0, 0], [0, 0], [0, 1], [0, 0], [0, 0]], True, True, [2] * 6],
                         "the page with the title has each word of the query once in a body of 59 words; the note about orders has three matches in 13 words; and one more page has half the title")

    def test_the_python_constructs_do_what_the_page_says(self):
        def two():
            return 3, 61
        lists = [["a"], ["b", "c"]]
        with self.assertRaises(TypeError):
            ["ab"] * 2.5
        self.assertEqual([["ab"] * 3, ["ab"] * 0, ["ab"] * -1, " ".join(["a"] * 2 + ["b"]), "A b".lower().split(), " a\tb\n".split(), "".split(), ["a", "b", "a"].count("a"), ["refund"].count("fund"), 0 + ("a" in ["a"]) + ("a" in ["ab"]), "fund" in "refund",
                          sorted([(-1.0, 1), (-2.0, 0), (-1.0, 0)]), list(zip([1, 2], "ab", [True, False])), list(zip([1, 2, 3], "ab")), f"{'page':<6}|", f"{4:>4} of {61:>2}{1.3342:>6.2f}|", f"{1:>4} of {9:>2}|", f"{12:>6} of {69:>2}{2.2233:>6.2f}|",
                          ", ".join(["a", "b", "c", "d"][:3]), sorted(set("b a b".split())), math.log(1), round(LOG2, 6), [0.0] * 2, lists[-1], len(two()), list({"b": 1, "a": 2}.items())],
                         [["ab", "ab", "ab"], [], [], "a a b", ["a", "b"], ["a", "b"], [], 2, 0, 1, True, [(-2.0, 0), (-1.0, 0), (-1.0, 1)], [(1, "a", True), (2, "b", False)], [(1, "a"), (2, "b")], "page  |", "   4 of 61  1.33|", "   1 of  9|",
                          "    12 of 69  2.22|", "a, b, c", ["a", "b"], 0.0, 0.693147, [0.0, 0.0], ["b", "c"], 2, [("b", 1), ("a", 2)]],
                         "a list times a number is the list that many times, and no list at all for 0 or less; count and in ask for a whole item of a list, where in on a text finds a part; sorted puts pairs in order by their first value and then their second; "
                         "and zip stops with the shortest list")

    def test_scores_are_what_a_calculation_by_hand_gives(self):
        want = [(("refund", ["refund", "parcel"]), [LOG2, 0.0]), (("refund", ["refund now", "parcel"]), [0.88 * LOG2, 0.0]), (("a", ["a a", "b b"]), [1.375 * LOG2, 0.0]), (("a", ["a", "a", "a"]), [math.log(8 / 7)] * 3),
                (("a b", ["a b", "a", "c"]), [(math.log(1.6) + math.log(8 / 3)) * 2.2 / 2.65, math.log(1.6) * 2.2 / 1.975, 0.0]), (("a", ["a a a", "b"], 2.0, 0.0), [1.8 * LOG2, 0.0]), (("a", ["a a a", "b"], 1.2, 1.0), [1.375 * LOG2, 0.0]),
                (("Refund POLICY", ["refund Policy", "REFUND"]), [0.88 * math.log(2.4), math.log(1.2) * 2.2 / 1.9]), (("a a", ["a", "b"]), [LOG2, 0.0]), (("", ["a"]), [0.0]), (("a", ["", ""]), [0.0, 0.0]), (("a", []), []),
                (("a", ["a", ""]), [LOG2 * 2.2 / 3.1, 0.0]), (("fund", ["refund", "fund"]), [0.0, LOG2]), (("refund policy", ["contact us"]), [0.0]), (("zebra", ["a b", "c d"]), [0.0, 0.0])]
        for case, values in want:
            found = scores(*case)
            self.assertEqual(len(found), len(values), case)
            for value, wanted in zip(found, values):
                self.assertAlmostEqual(value, wanted, places=12, msg=case)
        self.assertEqual([type(value) for value in scores("a", ["a", "b", ""])], [float] * 3)
        whole = scores("a", ["a", ""], 1.2, 1.0) + scores("a", ["a a", "", "b"], 0.0, 1.0)
        self.assertEqual([scores("a", ["", ""]), scores("", ["a b"]), scores("a", []), scores("a", ["b"]), scores("a b", ["c d", "e"]), [round(value, 12) for value in whole]],
                         [[0.0, 0.0], [0.0], [], [0.0], [0.0, 0.0], [round(LOG2 * 2.2 / 3.4, 12), 0.0, round(math.log(8 / 3), 12), 0.0, 0.0]],
                         "a text without the word scores nothing, also when the whole of its length counts and it has no word at all")
        self.assertEqual([list(case[:2]) for case, values in want], [case[:2] for case in BY_HAND[:15]] + [BY_HAND[17][:2]], "the fixture for the port holds these cases as well")

    def test_text_of_writes_the_title_weight_times_and_then_the_body(self):
        page = {"title": "A b", "body": "c"}
        self.assertEqual([text_of(page, 0), text_of(page, 1), text_of(page, 2), text_of(page), text_of(page, -1), text_of(page, True), text_of({"title": "", "body": "c d"}, 2), text_of({"title": "A", "body": ""}, 2), text_of({"title": "x  y", "body": " z "}, 1),
                          text_of(PAGES[2], 1), text_of(PAGES[2], 3), len(text_of(PAGES[0]).split()), text_of(PAGES[0])[:41], text_of({"title": "A", "body": "b", "tags": "t"}, 1)],
                         ["c", "A b c", "A b A b c", "A b A b A b A b A b c", "c", "A b c", "  c d", "A A ", "x  y  z ", "Gift cards there is no refund on gift cards", "Gift cards Gift cards Gift cards there is no refund on gift cards", 69,
                          "Refund policy Refund policy Refund policy", "A b"],
                         "the title stands weight times before the body, with one blank between the parts; a weight of 0 or less leaves the title out; and no other field is read")
        for wrong in ({"body": "b"}, {"title": "a"}, {}):
            with self.assertRaises(KeyError):
                text_of(wrong, 1)
        with self.assertRaises(TypeError):
            text_of(page, 2.0)
        with self.assertRaises(TypeError):
            text_of({"title": 5, "body": "b"}, 1)

    def test_matches_counts_each_word_of_the_query_in_the_text_and_the_words_of_the_text(self):
        self.assertEqual([matches("refund policy", "Refund policy refund"), matches("a", ""), matches("", "a b"), matches("a a", "a b"), matches("A", "a A b"), matches("fund", "refund fund"), matches("a b", "b  a\ta\nc"), matches("x", "a b"),
                          matches("refund policy", "POLICY"), type(matches("a", "a")), matches(QUERY, PAGES[1]["body"])],
                         [(3, 3), (0, 0), (0, 2), (1, 2), (2, 3), (1, 2), (3, 4), (0, 2), (1, 1), tuple, (3, 13)],
                         "a word of the query that stands in it twice is counted once, capitals do not matter, and a word is counted only whole")
        self.assertEqual([[matches(QUERY, text_of(page, 1)) for page in PAGES], [matches(QUERY, text_of(page)) for page in PAGES]],
                         [[(4, 61), (3, 15), (1, 9), (2, 28), (0, 20), (0, 12)], [(12, 69), (3, 23), (1, 17), (6, 36), (0, 28), (0, 20)]])

    def test_ranked_puts_the_best_score_first_and_keeps_the_order_of_a_tie(self):
        self.assertEqual([ranked(PAGES, [0.0, 2.0, 1.0, 2.0, -1.0, 0.0]), ranked(PAGES[:2], [1.0, 1.0]), ranked(PAGES[:3], [1, 2, 3]), ranked([], []), ranked(PAGES, [5.0]), ranked(PAGES[:3], [0.0, -0.0, 0.0]), ranked(PAGES[:2], [float("-inf"), -1e300])],
                         [["Order status", "Privacy policy", "Gift cards", "Refund policy", "Contact us", "Shipping times"], ["Refund policy", "Order status"], ["Gift cards", "Order status", "Refund policy"], [], ["Refund policy"],
                          ["Refund policy", "Order status", "Gift cards"], ["Order status", "Refund policy"]],
                         "the titles come by their score, the best first; pages with one score keep the order in which they came; and only as many titles come back as there are scores")
        with self.assertRaises(IndexError):
            ranked(PAGES[:1], [1.0, 2.0])

    def test_scored_is_the_score_of_the_texts_with_the_title_weight_times(self):
        for weight in (0, 1, 2, 5, 9):
            self.assertEqual(scored(QUERY, PAGES, weight), scores(QUERY, [text_of(page, weight) for page in PAGES]), weight)
        self.assertEqual([scored(QUERY, PAGES) == scored(QUERY, PAGES, 5), scored(QUERY, []), scored("zebra", PAGES), scored(QUERY, PAGES, 0)[0] < scored(QUERY, PAGES, 0)[1], [round(value, 9) for value in scored(QUERY, PAGES, 1)]],
                         [True, [], [0.0] * 6, True, [1.334222058, 1.887354744, 0.932576763, 0.912374461, 0.0, 0.0]])

    def test_as_shipped_the_note_about_orders_comes_before_the_page_with_the_title(self):
        shipped = scored(QUERY, PAGES, 1)
        mean = (61 + 15 + 9 + 28 + 20 + 12) / 6
        by_hand = [LOG2 * 2 * one(2, 61 / mean), LOG2 * (one(2, 15 / mean) + one(1, 15 / mean)), LOG2 * one(1, 9 / mean), LOG2 * one(2, 28 / mean), 0.0, 0.0]
        for value, wanted in zip(shipped, by_hand):
            self.assertAlmostEqual(value, wanted, places=12)
        self.assertEqual([[f"{value:.2f}" for value in shipped], ranked(PAGES, shipped), round(mean, 4), round(61 / mean, 3), round(15 / mean, 3)],
                         [["1.33", "1.89", "0.93", "0.91", "0.00", "0.00"], ["Order status", "Refund policy", "Gift cards", "Privacy policy", "Shipping times", "Contact us"], 24.1667, 2.524, 0.621],
                         "each word of the query stands on three of the six pages, so each has the weight log 2; the page with the title is two and a half times as long as the mean, and the note about orders not two thirds of it")

    def test_with_the_rule_the_page_with_the_title_comes_first(self):
        counted = scored(QUERY, PAGES)
        mean = (69 + 23 + 17 + 36 + 28 + 20) / 6
        by_hand = [LOG2 * 2 * one(6, 69 / mean), LOG2 * (one(2, 23 / mean) + one(1, 23 / mean)), LOG2 * one(1, 17 / mean), LOG2 * one(6, 36 / mean), 0.0, 0.0]
        for value, wanted in zip(counted, by_hand):
            self.assertAlmostEqual(value, wanted, places=12)
        self.assertEqual([[f"{value:.2f}" for value in counted], ranked(PAGES, counted), round(mean, 4), round(69 / mean, 3)],
                         [["2.22", "1.82", "0.86", "1.25", "0.00", "0.00"], ["Refund policy", "Order status", "Privacy policy", "Gift cards", "Shipping times", "Contact us"], 32.1667, 2.145],
                         "with the title five times each of its words stands six times in a text of 69 words, and the page is still more than twice as long as the mean")

    def test_the_weight_is_a_dial_and_half_a_title_never_passes_the_note(self):
        firsts = [ranked(PAGES, scored(QUERY, PAGES, weight))[0] for weight in range(0, 201)]
        self.assertEqual([firsts[:3], set(firsts[3:])], [["Order status"] * 3, {"Refund policy"}], "a weight of 2 is too light for these pages, and from 3 on the page with the title is first")
        for weight in range(1, 201):
            found = scored(QUERY, PAGES, weight)
            self.assertLess(found[3], found[1], weight)
            self.assertLess(found[3], 2.2 * LOG2, weight)
            self.assertLess(found[0], 2 * 2.2 * LOG2, weight)
        far = scored(QUERY, PAGES, 200)
        self.assertEqual([round(far[3], 2) < round(far[1], 2), round(2.2 * LOG2, 2)], [True, 1.52],
                         "the page about privacy has one word of the query in its title: however often the title is written, that word adds less than 2.2 times its weight, and the note with both words stays ahead")

    def test_inputs_are_not_modified(self):
        pages = [dict(page) for page in PAGES]
        texts = [text_of(page) for page in pages]
        copy = list(texts)
        values = scored(QUERY, pages)
        kept = list(values)
        scores(QUERY, texts)
        ranked(pages, values)
        matches(QUERY, texts[0])
        self.assertEqual([pages == PAGES, texts, values, [sorted(page) for page in pages]], [True, copy, kept, [["body", "title"]] * 6])


class PracticeVariation(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), NOT_READ)

    def test_starter_as_shipped_writes_the_text_of_the_worked_example(self):
        for page in SMALL[:6]:
            for weight in (0, 1, 2, 5):
                self.assertEqual(starter.text_of(page, {"title": weight, "body": 1}), text_of(page, weight), (page, weight))
        found = starter.scored(starter.QUERY, starter.PAGES)
        self.assertEqual([starter.text_of(starter.PAGES[6]) == text_of(starter.PAGES[6]), [f"{value:.2f}" for value in found], starter.ranked(starter.PAGES, found)[6], starter.matches(starter.QUERY, starter.text_of(starter.PAGES[6]))],
                         [True, ["2.66", "2.18", "1.03", "1.50", "0.00", "0.00", "0.00"], "Send an item back", (0, 36)],
                         "as shipped the tags are not read: the page about sending an item back has no word of the query in its text and comes last")

    def test_starter_check_catches_a_version_that_asks_every_page_for_every_field(self):
        result = run_source_alone(edited('    parts = []\n    for field, times in weights.items():\n        parts += [page[field]] * times\n    return " ".join(parts)\n'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", "NOT OK: the page Gift cards has no tags and text_of raised KeyError; a page that lacks a field has no words in it\n"])

    def test_starter_check_catches_a_version_that_does_not_read_the_tags(self):
        result = run_source_alone(edited('    return " ".join([page["title"]] * weights["title"] + [page["body"]] * weights["body"] + [page.get("labels", "")] * weights["tags"])\n'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", NOT_READ])

    def test_starter_check_catches_a_version_that_writes_the_tags_once_or_glues_the_copies(self):
        result = run_source_alone(edited('    return " ".join([page["title"]] * weights["title"] + [page["body"]] * weights["body"] + [page.get("tags", "")])\n'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", MISCOUNTED.format(1, 38)])
        result = run_source_alone(edited('    parts = []\n    for field, times in weights.items():\n        parts.append(page.get(field, "") * times)\n    return " ".join(parts)\n'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", MISCOUNTED.format(1, 36)])
        result = run_source_alone(edited('    parts = []\n    for field, times in weights.items():\n        parts += [page.get(field, "")] * (times + 1)\n    return " ".join(parts)\n'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", MISCOUNTED.format(4, 64)])
        result = run_source_alone(edited('    return " ".join([page["title"]] + [page["body"]] + [page.get("tags", "")] * weights["tags"])\n'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", MISCOUNTED.format(3, 26)])

    def test_starter_check_catches_a_version_that_knows_three_fields_by_name(self):
        result = run_source_alone(edited('    return " ".join([page["title"]] * weights["title"] + [page["body"]] * weights["body"] + [page.get("tags", "")] * weights["tags"])\n'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", "NOT OK: with a weight for the tags alone text_of raised KeyError; the fields of the text are those that have a weight, and no others\n"])

    def test_starter_check_catches_a_version_that_writes_a_field_without_a_weight(self):
        result = run_source_alone(edited('    parts = [page["body"]] * weights.get("body", 1)\n    for field, times in weights.items():\n        if field != "body":\n            parts += [page.get(field, "")] * times\n    return " ".join(parts)\n'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", NOT_ALONE.format(2, 20)])

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        skipping = '    parts = []\n    for field in weights:\n        if field in page:\n            parts.extend([page[field].lower()] * weights[field])\n    return " ".join(parts)\n'
        counting = '    text = ""\n    for field, times in weights.items():\n        copies = 0\n        while copies < times:\n            text = text + " " + page.get(field, "")\n            copies += 1\n    return text\n'
        backwards = '    parts = []\n    for field, times in reversed(list(weights.items())):\n        parts = [page.get(field) or ""] * times + parts\n    return "\\n".join(parts)\n'
        for source in (edited(skipping), edited(counting), edited(backwards)):
            result = run_source_alone(source)
            self.assertEqual([result.returncode, result.stderr], [0, ""], result.stdout)
            self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))
        self.assertEqual(expected("expected-practice-output.txt").splitlines()[-3:], ["the first three are: Refund policy, Order status, Privacy policy", "the page Send an item back is now number 4 of 7", "OK"])
        self.assertIn("Expected:   the page Send an item back is now number 4 of 7\n", STUB)

    def test_answer_writes_every_field_that_has_a_weight_as_often_as_the_weight_says(self):
        answer = practice_answer.text_of
        page = {"title": "A b", "body": "c", "tags": "t u"}
        self.assertEqual([answer(page), answer(page, {"title": 1, "body": 1, "tags": 1}), answer(page, {"tags": 2}), answer(page, {"body": 1}), answer(page, {}), answer(page, {"title": 0, "body": 2}), answer(page, {"tags": 1, "title": 2}),
                          answer(page, {"nothing": 3}).split(), answer({"title": "A b", "body": "c"}).split(), answer({}).split(), answer({"tags": "t"}, {"tags": 2, "title": 3}).split(), answer(page, {"title": -1, "body": 1})],
                         ["A b A b A b A b A b c t u t u t u", "A b c t u", "t u t u", "c", "", "c c", "t u A b A b", [], ["A", "b"] * 5 + ["c"], [], ["t", "t"], "c"],
                         "the fields stand in the order of the weights, each as often as its weight says; a field that the page lacks adds no word, and a field without a weight is not written")
        found = practice_answer.scored(practice_answer.QUERY, practice_answer.PAGES)
        texts = [answer(one_page) for one_page in practice_answer.PAGES]
        self.assertEqual([[practice_answer.matches(practice_answer.QUERY, text) for text in texts], [f"{value:.2f}" for value in found], practice_answer.ranked(practice_answer.PAGES, found)],
                         [[(12, 75), (3, 26), (1, 17), (6, 39), (0, 31), (0, 20), (3, 42)], ["2.26", "1.79", "0.73", "1.50", "0.00", "0.00", "0.87"],
                          ["Refund policy", "Order status", "Privacy policy", "Send an item back", "Gift cards", "Shipping times", "Contact us"]])
        self.assertEqual(found, scores(practice_answer.QUERY, texts))
        for one_page in practice_answer.PAGES:
            self.assertEqual(answer(one_page, {"title": 4, "body": 1}), text_of(one_page, 4), "with weights for the title and the body alone the answer writes the text of the worked example")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        head, rest = answer.split("# --- answer begins ---\n")
        region, tail = rest.split("# --- answer ends ---\n")
        stub_head, stub_rest = STUB.split("def text_of(page, weights=WEIGHTS):")
        stub_tail = stub_rest.split("def scored(query, pages, weights=WEIGHTS):")[1]
        self.assertEqual(head.split('"""', 2)[2], stub_head.split('"""', 2)[2])
        self.assertEqual(tail.split("def scored(query, pages, weights=WEIGHTS):")[1], stub_tail)
        self.assertEqual(region.count("def "), 1)
        for name in ("scores", "matches", "ranked"):
            body = solution.split(f"def {name}(")[1].split("\n\n\n")[0]
            self.assertEqual([STUB.count(body), answer.count(body)], [1, 1], name)

if __name__ == "__main__":
    unittest.main()
