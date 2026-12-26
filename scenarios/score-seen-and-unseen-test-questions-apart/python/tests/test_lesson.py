"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every key is compared with
one made with patterns, and every split with one made with a dictionary and
two filters (lesson_support.py). The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, key_another_way, run_alone, run_source_alone, split_another_way, wilson
from seen_unseen import practice_answer, starter
from seen_unseen.solution import TEST, TRAINING, count_right, key, keys_of, split, told

SEEN = [1, 2, 4, 6, 8]
UNSEEN = [3, 5, 7, 9, 10, 11, 12]


def numbers(items, test=TEST):
    """The numbers of some test items, from 1."""
    return [test.index(item) + 1 for item in items]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_eight_training_questions_and_twelve_test_questions(self):
        self.assertEqual([len(TRAINING), len(TEST), len(set(TRAINING)), len({question for question, right in TEST}), sum(1 for question, right in TEST if right)], [8, 12, 8, 12, 9])
        self.assertEqual([numbers([item for item in TEST if item[0] in TRAINING]), TEST[1][0], TEST[5][0]], [[1, 4, 8], "how do I rotate an API key", "Where do I change the  billing email?"],
                         "three test questions are in the training data word for word, one in small letters without its question mark, and one with two spaces")
        self.assertTrue(all(len(question) <= 44 for question, right in TEST), "every question fits its column")

    def test_casefold_makes_letters_small_and_split_with_join_leaves_single_spaces(self):
        kept = []
        for sign in "A-b c?":
            if sign.isalnum() or sign.isspace():
                kept.append(sign)
        known = set()
        known.add("a")
        known.add("a")
        self.assertEqual(["How Do I".casefold(), "".join(kept), " ".join("a   b \t c".split()), "-".isalnum(), "7".isalnum(), "\t".isspace(), known, "a" in known, "b" in known, not [], not [1], f"{4 / 7:.0%}", f"{5 / 5:.0%}", f"{'yes':<13}|"],
                         ["how do i", "Ab c", "a b c", False, True, True, {"a"}, True, False, True, False, "57%", "100%", "yes          |"])

    def test_key_leaves_small_letters_digits_and_single_spaces(self):
        self.assertEqual([key("How do I turn on single sign-on?"), key("  HOW do I\trotate\nan API key?? "), key(""), key("???"), key("Stra\u00dfe"), key("a_b"), key("Plan 2, seat 14.")],
                         ["how do i turn on single signon", "how do i rotate an api key", "", "", "strasse", "ab", "plan 2 seat 14"])
        self.assertEqual([key(TEST[1][0]) == key(TRAINING[1]), key(TEST[5][0]) == key(TRAINING[4]), key(TEST[2][0]) == key(TRAINING[2])], [True, True, False], "other capitals, no question mark, and two spaces are the same question")
        for text in TRAINING + [question for question, right in TEST] + ["  HOW do I\trotate\nan API key?? ", "", "???", "Caf\u00e9 9", "a_b", "Plan 2, seat 14."]:
            self.assertEqual(key(text), key_another_way(text), repr(text))
            self.assertEqual(key(key(text)), key(text), "the key of a key is that key")

    def test_keys_of_gives_the_keys_as_a_set(self):
        self.assertEqual([keys_of(["A b", "a  B?", "c"]), keys_of([]), len(keys_of(TRAINING)), key("How do I rotate an API key?") in keys_of(TRAINING)], [{"a b", "c"}, set(), 8, True])

    def test_what_shipped_is_one_score_for_all_twelve(self):
        self.assertEqual([count_right(TEST), len(TEST), told(TEST)], [9, 12, "9 of 12 right (75%)"])

    def test_split_puts_a_question_with_a_key_of_the_training_data_on_the_seen_side(self):
        seen, unseen = split(TEST, TRAINING)
        self.assertEqual([numbers(seen), numbers(unseen)], [SEEN, UNSEEN])
        self.assertEqual((seen, unseen), tuple(split_another_way(TEST, TRAINING)))
        self.assertEqual([sorted(seen + unseen) == sorted(TEST), split([], TRAINING), split(TEST, []), split(TEST[:2], TRAINING)], [True, ([], []), ([], TEST), (TEST[:2], [])], "every item is on one side, and with no training data nothing is seen")

    def test_the_two_scores_apart_are_100_and_57_percent(self):
        seen, unseen = split(TEST, TRAINING)
        self.assertEqual([count_right(seen), len(seen), count_right(unseen), len(unseen), told(seen), told(unseen)], [5, 5, 4, 7, "5 of 5 right (100%)", "4 of 7 right (57%)"])
        self.assertEqual(count_right(seen) + count_right(unseen), count_right(TEST), "the two sides add up to the one score")

    def test_a_comparison_of_the_texts_as_they_are_misses_two_of_the_five(self):
        there = [item for item in TEST if item[0] in TRAINING]
        other = [item for item in TEST if item[0] not in TRAINING]
        self.assertEqual([numbers(there), told(there), told(other)], [[1, 4, 8], "3 of 3 right (100%)", "6 of 9 right (67%)"], "without the key the two questions with other capitals and spacing count as not seen, and their right answers lift that score from 57 to 67 percent")

    def test_count_right_counts_the_right_answers_and_told_gives_no_share_of_nothing(self):
        self.assertEqual([count_right([]), count_right([("q", True), ("r", False), ("s", True)]), told([]), told([("q", False)]), told([("q", True)]), told([("q", True), ("r", False), ("s", False)])],
                         [0, 2, "no questions", "0 of 1 right (0%)", "1 of 1 right (100%)", "1 of 3 right (33%)"])

    def test_the_rule_has_its_limits(self):
        known = keys_of(TRAINING)
        self.assertEqual([key("What happens when my trial ends?") in known, key("How do I turn on single sign on?") in known, key("How do I rotate an API key") in known], [False, False, True],
                         "a question with one word changed, and one with a space where the hyphen was, are not found")
        low, high = wilson(4, 7)
        self.assertEqual([round(low, 3), round(high, 3), [round(value, 3) for value in wilson(9, 12)]], [0.25, 0.842, [0.468, 0.911]], "seven questions are few: four of seven leaves anything from 25 to 84 percent")
        wrong = TEST + [("Does the free plan include audit logs?", False)]
        self.assertEqual(told(split(wrong, TRAINING)[0]), "5 of 6 right (83%)", "a question from the training data that is answered wrong is on the seen side all the same")

    def test_inputs_are_not_modified(self):
        before = [list(TRAINING), copy.deepcopy(TEST)]
        training, test = list(TRAINING), copy.deepcopy(TEST)
        seen, unseen = split(test, training)
        seen.append("changed")
        unseen.clear()
        keys_of(training).add("changed")
        count_right(test)
        told(test)
        self.assertEqual([[training, test], [TRAINING, TEST], [len(part) for part in split(test, training)], test[5][0]], [before, before, [5, 7], "Where do I change the  billing email?"], "split builds two new lists, and a question keeps its capitals and its spaces")


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its overlap replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def overlap(one, other):")
        end = source.index("def most_alike(question, training):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: the two questions have the same seven words, so the overlap is 1.0; got 0.0\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        seen, unseen = starter.split(starter.TEST, starter.TRAINING)
        self.assertEqual([numbers(seen, starter.TEST), starter.told(unseen)], [SEEN, "4 of 7 right (57%)"], "as shipped only a question with a key of the training data is seen")

    def test_starter_check_catches_a_version_that_counts_a_repeated_word_twice(self):
        body = '''def overlap(one, other):
    first = key(one).split()
    second = key(other).split()
    shared = [word for word in first if word in second]
    return len(shared) / (len(first) + len(second) - len(shared))'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the two questions have the same seven words, so the overlap is 1.0; got 1.1428571428571428")

    def test_starter_check_catches_a_version_that_divides_by_the_words_of_the_question_alone(self):
        body = '''def overlap(one, other):
    first = set(key(one).split())
    second = set(key(other).split())
    return len(first & second) / len(first)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: five words are in both and eight in either, which is 0.625; got 1.0")

    def test_starter_check_catches_a_version_that_divides_by_the_larger_set(self):
        body = '''def overlap(one, other):
    first = set(key(one).split())
    second = set(key(other).split())
    return len(first & second) / max(len(first), len(second))'''
        self.assertEqual(self.first_line_of(body), "NOT OK: two words are in both and four in either, which is 0.5; got 0.6666666666666666")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def overlap(one, other):
    first = key(one).split()
    second = key(other).split()
    both = []
    either = []
    for word in first + second:
        if word not in either:
            either.append(word)
        if word in first and word in second and word not in both:
            both.append(word)
    return len(both) / len(either)'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_the_share_of_the_words_that_two_questions_have_in_common(self):
        overlap = practice_answer.overlap
        self.assertEqual([practice_answer.TRAINING, practice_answer.LIMIT, len(practice_answer.TEST), [item for item in practice_answer.TEST if item not in TEST]], [TRAINING, 0.7, 12, [("Does the free plan include the audit logs?", True), ("What happens when my trial ends?", True)]],
                         "the practice has the training questions of the worked example, and two test questions that are worded a little differently")
        self.assertEqual([overlap("a b", "a b"), overlap("a", "b"), overlap("A b.", "b  a"), overlap("add a workspace", "delete a workspace"), round(overlap("What happens when my trial ends?", "What happens when a trial ends?"), 6), overlap("x y", "y z") == overlap("y z", "x y")],
                         [1.0, 0.0, 1.0, 0.5, 0.714286, True], "the same both ways round, and capitals, order, and repeats do not count")
        self.assertEqual([round(practice_answer.most_alike(question, TRAINING), 3) for question, right in practice_answer.TEST], [1.0, 1.0, 0.3, 1.0, 0.273, 1.0, 0.071, 1.0, 1.0, 0.3, 0.5, 0.714])
        seen, unseen = practice_answer.split(practice_answer.TEST, practice_answer.TRAINING)
        self.assertEqual([numbers(seen, practice_answer.TEST), numbers(unseen, practice_answer.TEST), practice_answer.told(seen), practice_answer.told(unseen)], [[1, 2, 4, 6, 8, 9, 12], [3, 5, 7, 10, 11], "7 of 7 right (100%)", "2 of 5 right (40%)"])
        self.assertEqual([numbers(part) for part in practice_answer.split(TEST, TRAINING)], [SEEN, UNSEEN], "the test questions of the worked example are split as before")
        self.assertEqual(round(overlap("How do I delete a workspace?", "How do I add a workspace?"), 3), 0.714, "the limit of the overlap: two different questions with five of seven words in common count as one")
        self.assertEqual([practice_answer.key("A-b  c?"), practice_answer.told([]), practice_answer.count_right(TEST)], [key("A-b  c?"), told([]), 9])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def overlap(one, other):"))
        self.assertEqual(segment(answer, "def most_alike(question, training):"), segment(source, "def most_alike(question, training):"))
        self.assertEqual(segment(source, "TRAINING = [", "# (the test question"), segment(text, "TRAINING = [", "# (the test question"), "the practice has the training questions of the worked example")
        self.assertEqual(segment(source, "def key(", "def overlap("), segment(text, "def key(", "def keys_of("), "and its key")
        self.assertEqual(segment(source, "def count_right(", 'if __name__ == "__main__":'), segment(text, "def count_right(", 'if __name__ == "__main__":'), "and its two functions for the score")
        self.assertIn('    """Your change goes here. As shipped: 1 for one key, and 0 otherwise."""\n    if key(one) == key(other):\n        return 1.0\n    return 0.0\n', source)


def derive_trace():
    """Everything the animation shows, from the real functions: each test
    question with its answer, whether its text is in the training data
    word for word, and whether its key is; the one score that shipped
    and the two scores apart; and the practice variation."""
    seen, unseen = split(TEST, TRAINING)
    known = keys_of(TRAINING)
    again, left = practice_answer.split(practice_answer.TEST, practice_answer.TRAINING)
    score = lambda items: {"right": count_right(items), "total": len(items)}
    return {"training": len(TRAINING), "test": [{"question": question, "right": right, "wordForWord": question in TRAINING, "seen": key(question) in known} for question, right in TEST],
            "shipped": score(TEST), "seen": score(seen), "unseen": score(unseen),
            "practice": {"limit": practice_answer.LIMIT, "seen": score(again), "unseen": score(left), "moved": [practice_answer.TEST.index(item) + 1 for item in again if key(item[0]) not in known]}}


class AnimationFixtures(unittest.TestCase):
    def test_questions_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "questions.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"training": TRAINING, "test": [list(item) for item in TEST], "practice": {"test": [list(item) for item in practice_answer.TEST], "limit": practice_answer.LIMIT}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([[number for number, item in enumerate(trace["test"], start=1) if item["seen"]], [number for number, item in enumerate(trace["test"], start=1) if item["wordForWord"]], trace["shipped"], trace["seen"], trace["unseen"], trace["practice"]],
                         [SEEN, [1, 4, 8], {"right": 9, "total": 12}, {"right": 5, "total": 5}, {"right": 4, "total": 7}, {"limit": 0.7, "seen": {"right": 7, "total": 7}, "unseen": {"right": 2, "total": 5}, "moved": [9, 12]}])


if __name__ == "__main__":
    unittest.main()
