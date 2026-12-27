"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the conversation of the lesson and on small inputs made for one
purpose each. The same functions on 400 seeded conversations are measured
in test_measurements.py."""
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, joined, run_alone, run_source_alone
from trace_support import derive_trace
from follow_up import practice_answer, starter
from follow_up.solution import K, PAGES, QUESTIONS, STOP, as_shipped, best, by_the_rule, shared, words

LISTED = [(name, words(text)) for name, text in PAGES]
ASKED = [question for question, wanted in QUESTIONS]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_eight_pages_and_a_conversation_of_four_questions(self):
        names = [name for name, text in PAGES]
        self.assertEqual([len(PAGES), len(set(names)), len(QUESTIONS), K, len(STOP), [wanted in names for question, wanted in QUESTIONS], [len(words(question)) for question in ASKED],
                          shared(words(ASKED[1]), words(ASKED[0])), shared(words(ASKED[3]), words(ASKED[2])), shared(words(ASKED[2]), words(ASKED[1]))],
                         [8, 8, 4, 2, 14, [True, True, True, True], [3, 3, 3, 3], 0, 0, 0],
                         "eight pages with names of their own, four questions that each have a page, and three words that count in every question; the second question has no word of the first, and the fourth none of the third")

    def test_the_python_constructs_do_what_the_page_says(self):
        self.assertEqual([[1, 2, 3][-1], [1, 2, 3][-2:-1], [1, 2][-2:-1], [1][-2:-1], " ".join([]), " ".join(["a"]), "Month?".lower().strip("?:.,"), "a.b.".strip("."), "them" in STOP, "invoices" not in STOP,
                          sorted([(-3, 1, "b"), (-3.5, 2, "c"), (-3, 0, "a")]), 3 / 2, 2 + 3 / 2, f"{'ab':5}|", list(enumerate(["x", "y"]))],
                         [3, [2], [1], [], "", "a", "month", "a.b", True, True, [(-3.5, 2, "c"), (-3, 0, "a"), (-3, 1, "b")], 1.5, 3.5, "ab   |", [(0, "x"), (1, "y")]],
                         "a negative index counts from the end; a slice that begins before the list is empty and not an error; join of nothing is an empty text; strip takes marks from the ends only; "
                         "tuples sort by their first part and then by the next; a division gives a number with a fraction; a width in an f-string fills with spaces")

    def test_words_keeps_the_words_that_carry_meaning(self):
        self.assertEqual([words("Can I get them every month?"), words("Export invoices to a file on a schedule: every week or every month."), words(""), words("The the THE a."), words("pay, Pay; PAY."), words(" ?  : ")],
                         [["get", "every", "month"], ["export", "invoices", "file", "on", "schedule", "every", "week", "or", "month"], [], [], ["pay", "pay;"], []],
                         "lower case, the marks ? : . , taken from the ends, every word once in the order of the text, and no stop words; a mark that is not among the four stays")

    def test_shared_counts_the_asked_words_that_are_on_the_page(self):
        self.assertEqual([shared(["get", "every", "month"], ["get", "usage", "report", "by", "mail", "every", "month"]), shared(["get", "every", "month"], ["export", "invoices", "every", "month"]), shared([], ["a"]), shared(["a"], []),
                          shared(["month"], ["monthly"])], [3, 2, 0, 0, 0], "a word counts when the page has that very word: month is not on a page that says monthly")

    def test_best_gives_the_names_of_the_highest_scores_and_keeps_the_order_of_a_tie(self):
        scores = [(1, "a"), (2.5, "b"), (0, "c"), (2.5, "d"), (3, "e")]
        self.assertEqual([best(scores, 2), best(scores, 3), best(scores, 1), best(scores, 0), best(scores, 9), best([], 2), scores[0]], [["e", "b"], ["e", "b", "d"], ["e"], [], ["e", "b", "d", "a", "c"], [], (1, "a")])

    def test_as_shipped_sees_the_last_question_alone(self):
        got = [as_shipped(ASKED[:turn], LISTED, K) for turn in range(1, 5)]
        self.assertEqual([got, as_shipped(ASKED[:2], LISTED, K) == as_shipped(ASKED[1:2], LISTED, K), [wanted in names for names, (question, wanted) in zip(got, QUESTIONS)]],
                         [[["schedule", "export"], ["report", "calendar"], ["plans", "students"], ["card", "archive"]], True, [True, False, True, False]],
                         "as shipped the two follow-ups get pages that share their words and not their topic: a report and a calendar for the invoices, a card and an archive for the plan; "
                         "the page that answers the first question is the second of its two, which counts as found")

    def test_by_the_rule_adds_the_question_before_at_half_the_weight(self):
        got = [by_the_rule(ASKED[:turn], LISTED, K) for turn in range(1, 5)]
        asked, before = words(ASKED[1]), words(ASKED[0])
        scores = [shared(asked, on_page) + shared(before, on_page) / 2 for name, on_page in LISTED]
        self.assertEqual([got, scores, [wanted in names for names, (question, wanted) in zip(got, QUESTIONS)], by_the_rule(ASKED, LISTED, K) == by_the_rule(ASKED[2:], LISTED, K), by_the_rule(ASKED[:1], LISTED, K) == as_shipped(ASKED[:1], LISTED, K)],
                         [[["schedule", "export"], ["schedule", "report"], ["plans", "students"], ["students", "card"]], [3.5, 1.5, 3.0, 3.0, 0.0, 0.0, 0.0, 0.0], [True, True, True, True], True, True],
                         "for the second question the page about a schedule has 2 words of the question and 3 of the one before it, 3.5 in all, and comes before the two pages with 3; only the last two questions are seen")

    def test_a_question_on_a_new_topic_keeps_its_page_because_the_earlier_question_counts_half(self):
        full = joined(ASKED[:3], LISTED, K, words, shared, best)
        self.assertEqual([full, by_the_rule(ASKED[:3], LISTED, K), [shared(words(" ".join(ASKED[1:3])), on_page) for name, on_page in LISTED]], [["report", "calendar"], ["plans", "students"], [2, 0, 3, 3, 3, 3, 0, 0]],
                         "with the two questions as one text, the report and the calendar have as many words as the two pages about the plan and come first: the question about the plan loses its page. At half the weight they have 1.5")

    def test_the_order_of_the_pages_decides_a_tie(self):
        turned = list(reversed(LISTED))
        self.assertEqual([as_shipped(ASKED[:1], turned, K), by_the_rule(ASKED[:1], turned, K), by_the_rule(ASKED[:2], turned, K), by_the_rule(ASKED[:4], turned, K)], [["export", "schedule"], ["export", "schedule"], ["schedule", "calendar"], ["students", "archive"]],
                         "with the pages in the other order, pages with one score change places, and the page that the rule puts first stays first")

    def test_inputs_are_not_modified(self):
        asked, pages = list(ASKED), [(name, list(on_page)) for name, on_page in LISTED]
        as_shipped(asked, pages, K)
        by_the_rule(asked, pages, K)
        self.assertEqual([asked, pages], [ASKED, [(name, list(on_page)) for name, on_page in LISTED]])


class PracticeVariation(unittest.TestCase):
    # The answer of the practice variation, as text: each wrong version below is this text with one part changed.
    ANSWER = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8").split("# --- answer begins ---\n")[1].split("# --- answer ends ---")[0].rstrip()

    def edited_starter(self, body):
        """The starter with its search replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def search(conversation, pages, k):")
        end = source.index('if __name__ == "__main__":')
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        self.assertNotEqual(body, self.ANSWER)
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: 2 of 3 questions find their page; the third one finds guests, letters\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        pages = [(name, starter.words(text)) for name, text in starter.PAGES]
        asked = [question for question, wanted in starter.QUESTIONS]
        self.assertEqual([starter.search(asked[:turn], pages, starter.K) for turn in range(1, 4)], [["schedule", "export"], ["schedule", "report"], ["guests", "letters"]],
                         "as shipped the practice file is the rule of the worked example: the third question is searched with the second, and neither has a word about invoices")

    def test_starter_check_catches_a_version_in_which_every_question_counts_fully(self):
        self.assertEqual(self.first_line_of(self.ANSWER.replace("        weight = weight / 2\n", "")), "NOT OK: a question on a new topic should find plans; it finds schedule, arrival", "an old topic has to fade")

    def test_starter_check_catches_a_version_in_which_the_oldest_question_counts_most(self):
        for body in (self.ANSWER.replace("for question in reversed(conversation):", "for question in conversation:"), self.ANSWER.replace("weight = weight / 2", "weight = weight * 2")):
            self.assertEqual(self.first_line_of(body), "NOT OK: a question on a new topic should find plans; it finds schedule, arrival")

    def test_starter_check_catches_a_version_that_turns_the_conversation_round_in_place(self):
        body = self.ANSWER.replace("    for question in reversed(conversation):\n", "    conversation.reverse()\n    for question in conversation:\n")
        self.assertEqual(self.first_line_of(body), "NOT OK: the search changed the conversation that it was given", "reversed gives the items in the other order and leaves the list alone; reverse changes the list of the caller")

    def test_starter_check_catches_a_version_with_another_weight_for_each_step_back(self):
        self.assertEqual([self.first_line_of(self.ANSWER.replace("weight / 2", "weight / 3")), self.first_line_of(self.ANSWER.replace("weight / 2", "weight * 0.75"))],
                         ["NOT OK: 2 of 3 questions find their page; the third one finds guests, letters", "NOT OK: with a half for each step back the third question finds arrival, guests; it finds arrival, schedule"],
                         "at a third the topic is too faint by the third question; at three quarters the page of the second question comes back in")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def search(conversation, pages, k):
    scores = []
    for name, on_page in pages:
        score = 0
        for place, question in enumerate(conversation):
            score += 2 ** place * shared(words(question), on_page)
        scores.append((score, name))
    return best(scores, k)'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"), "a weight that doubles with every question, from the first one on, ranks the pages the same way")

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_counts_every_question_each_half_as_much_as_the_one_after_it(self):
        module = practice_answer
        pages = [(name, module.words(text)) for name, text in module.PAGES]
        asked = [question for question, wanted in module.QUESTIONS]
        self.assertEqual([[module.search(asked[:turn], pages, module.K) for turn in range(1, 4)], module.search(asked + [module.NEXT[0]], pages, module.K), module.search(asked[:1], pages, 3)],
                         [[["schedule", "export"], ["schedule", "report"], ["arrival", "guests"]], ["plans", "students"], ["schedule", "export", "arrival"]],
                         "the third question finds the page about the day of a scheduled export: 1 for its own word, a half for one word of the second question, and a quarter for each of three words of the first")
        # The weights themselves: a page with two words of the oldest of three questions has 1/4 and 1/4, exactly what
        # a page with one word of the middle question has, so the earlier page comes first whichever it is.
        small = [("two", ["x1", "x2"]), ("one", ["y"]), ("last", ["z"])]
        self.assertEqual([module.search(["x1 x2", "y", "z"], small, 3), module.search(["x1 x2", "y", "z"], list(reversed(small)), 3), module.search(["x1 x2", "y"], small, 3), module.search(["z"], small, 3)],
                         [["last", "two", "one"], ["last", "one", "two"], ["two", "one", "last"], ["last", "two", "one"]])
        for turn in range(1, 5):
            self.assertEqual(module.search(ASKED[:turn][-2:], LISTED, K), by_the_rule(ASKED[:turn], LISTED, K), "with two questions the answer is the rule of the worked example")
        given = list(asked)
        module.search(given, pages, module.K)
        self.assertEqual(given, asked, "the conversation is left as it was")
        self.assertEqual([module.search(asked, pages, 1), [module.QUESTIONS[2][1]], by_the_rule(asked, pages, module.K), module.search(asked, pages, 4)], [["arrival"], ["arrival"], ["guests", "letters"], ["arrival", "guests", "letters", "schedule"]],
                         "the page that answers the third question is the best single page with the answer; the pages of the answer file, searched the way the practice file shipped, give the two pages that only share its words")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import sys", "# --- answer begins ---"), segment(source, "import sys", "def search(conversation, pages, k):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertIn("        scores.append((shared(asked, on_page) + shared(before, on_page) / 2, name))\n", source, "as shipped the practice file sees two questions")
        for module in (starter, practice_answer):
            self.assertEqual([module.PAGES[:8], module.K, module.STOP, module.QUESTIONS[:2], module.NEXT, module.THIRD, len(module.PAGES), module.words("Can I get them every month?"), module.shared(["a", "b"], ["b"]), module.best([(1, "a"), (2, "b")], 1)],
                             [PAGES, K, STOP, QUESTIONS[:2], QUESTIONS[2], ["arrival", "guests"], 11, ["get", "every", "month"], 1, ["b"]], "the practice file has the pages, the stop words, and the search of the worked example, and three pages more")


class AnimationFixtures(unittest.TestCase):
    def test_conversation_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "conversation.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"k": K, "stop": sorted(STOP), "pages": [list(page) for page in PAGES], "questions": [list(pair) for pair in QUESTIONS],
                                "practice": {"pages": [list(page) for page in starter.PAGES[8:]], "questions": [list(pair) for pair in starter.QUESTIONS], "next": list(starter.NEXT)}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), json.loads(json.dumps(trace)))
        second = trace["turns"][1]
        self.assertEqual([trace["found"], second["words"], second["before"], second["last"], second["earlier"], second["shipped"], second["rule"], trace["turns"][3]["last"], trace["turns"][3]["earlier"], trace["practice"]["shipped"], trace["practice"]["answer"]],
                         [{"shipped": 2, "rule": 4}, ["get", "every", "month"], ["export", "invoices", "file"], [2, 0, 3, 3, 0, 0, 0, 0], [3, 3, 0, 0, 0, 0, 0, 0], {"names": ["report", "calendar"], "found": False}, {"names": ["schedule", "report"], "found": True},
                          [0, 0, 0, 0, 0, 1, 2, 2], [0, 0, 0, 0, 3, 3, 0, 0], {"found": 2, "third": ["guests", "letters"], "next": ["plans", "students"]}, {"found": 3, "third": ["arrival", "guests"], "next": ["plans", "students"]}])


if __name__ == "__main__":
    unittest.main()
