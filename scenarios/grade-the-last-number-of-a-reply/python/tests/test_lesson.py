"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every number is compared with
one read by the decimal module, and every grade with one made from all the
numbers of a reply (lesson_support.py). The seeded replies and the measurement
of what shipped live beside this file in test_measurements.py."""
import json
import math
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, graded_another_way, last_number_another_way, number_another_way, run_alone, run_source_alone
from last_number import practice_answer, starter
from last_number.solution import CASES, by_last_number, contains, last_number, number_of

GOLDS = [gold for gold, reply, right in CASES]
REPLIES = [reply for gold, reply, right in CASES]
PERSON = [right for gold, reply, right in CASES]
WORDS = ["12", "1,200", "12,000,000", "$12.", "30%", "(12)", "0.50", "-3", ".5", "1e5", "12th", "7-day", "10:30", "1/2", "nan", "inf", "Infinity", "", "...", "12,", "seats", "3.14.", "2026-03-02", "+7", "1,2,3", "x5", "5x", "$", "0", "007"]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_eight_replies_with_their_gold_answer_and_the_grade_of_a_person(self):
        self.assertEqual([len(CASES), GOLDS, PERSON, len(set(REPLIES)), max(len(reply) for reply in REPLIES) <= 44], [8, ["12", "12", "5", "1200", "0.50", "40", "7", "30"], [True, False, False, True, True, False, False, True], 8, True])
        self.assertTrue(all(reply.endswith(".") for reply in REPLIES) and all(float(gold) >= 0 for gold in GOLDS), "every reply is a sentence, and every gold answer is a number written without commas")

    def test_a_text_inside_a_text_and_a_text_read_as_a_number(self):
        self.assertEqual(["5" in "15 seats", "1200" in "1,200 euros", "12" in "It is 21.", "$12.".lstrip("($").rstrip(".,;:!?)%"), "1,200".replace(",", ""), float("1200") == float("1200.0") == float("1.2e3"), float("0.50"), list(reversed("a b c".split()))],
                         [True, False, False, "12", "1200", True, 0.5, ["c", "b", "a"]], "in looks for the signs of one text inside another, and knows nothing of numbers")
        with self.assertRaises(ValueError):
            float("seats")
        with self.assertRaises(ValueError):
            float("")
        self.assertEqual([math.isnan(float("nan")), float("inf"), float("Infinity"), float("1_000"), "nan"[-1:].isdigit(), "12"[-1:].isdigit(), ""[-1:].isdigit(), ""[-1:]], [True, math.inf, math.inf, 1000.0, False, True, False, ""],
                         "float also reads nan and inf, which end on a letter; and a slice of an empty text is an empty text, not an error")
        word = {True: "right", False: "wrong"}
        count = 0
        count += 3 == 3
        count += 3 == 4
        self.assertEqual([word[1 == 1], word["a" == "b"], count, True + True, abs(0.1 + 0.2 - 0.3) < 1e-9, 0.1 + 0.2 == 0.3, f"{'12':<6}|", f"{'right':<12}|"], ["right", "wrong", 1, 2, True, False, "12    |", "right       |"],
                         "True counts as 1 and False as 0 when they are added to a number")

    def test_what_shipped_marks_a_reply_right_when_the_gold_answer_is_somewhere_in_its_text(self):
        self.assertEqual([contains(gold, reply) for gold, reply, right in CASES], [True, True, True, False, False, True, False, True])
        self.assertEqual([contains("5", "15"), contains("5", "0.25"), contains("1200", "1,200"), contains("0.50", "0.5"), contains("12", "21"), contains("12", "It was 12 and then 13."), contains("", "anything")], [True, True, False, False, False, True, True],
                         "a 5 is found inside 15 and inside 0.25, and 1200 is not found in 1,200, nor 0.50 in 0.5")

    def test_number_of_reads_a_word_as_a_number_or_gives_none(self):
        self.assertEqual([number_of(word) for word in WORDS],
                         [12.0, 1200.0, 12000000.0, 12.0, 30.0, 12.0, 0.5, -3.0, 0.5, 100000.0, None, None, None, None, None, None, None, None, None, 12.0, None, 3.14, None, 7.0, 123.0, None, None, None, 0.0, 7.0])
        for word in WORDS + [word for reply in REPLIES for word in reply.split()]:
            self.assertEqual(number_of(word), number_another_way(word), word)
        self.assertTrue(all(number_of(word) is None or type(number_of(word)) is float for word in WORDS))

    def test_last_number_gives_the_last_number_of_a_reply_or_none(self):
        self.assertEqual([last_number(reply) for reply in REPLIES], [12.0, 21.0, 15.0, 1200.0, 0.5, 80.0, None, 10.0])
        self.assertEqual([last_number(""), last_number("   "), last_number("no number here"), last_number("7"), last_number("7 then 8 then nine"), last_number("It costs $1,250.50 (about 1,300)."), last_number("0 is the answer")], [None, None, None, 7.0, 8.0, 1300.0, 0.0],
                         "a zero is a number like any other, and is not taken for nothing")
        for reply in REPLIES + ["", "a 1 b 2 c", "12th of 3 parts", "nan inf 4 Infinity"]:
            self.assertEqual(last_number(reply), last_number_another_way(reply), reply)

    def test_by_last_number_compares_the_last_number_with_the_gold_answer_as_numbers(self):
        self.assertEqual([by_last_number(gold, reply) for gold, reply, right in CASES], [True, False, False, True, True, False, False, False])
        self.assertEqual([by_last_number("12", "It is 12.0."), by_last_number("12", "It is 012."), by_last_number("1200", "1.2e3"), by_last_number("0.5", "Half: .5"), by_last_number("5", "minus 5 is -5"), by_last_number("0", "Nothing: 0."), by_last_number("0.3", "The sum is 0.1 and 0.2, so 0.3.")],
                         [True, True, True, True, False, True, True])
        for gold, reply, right in CASES:
            self.assertIs(by_last_number(gold, reply), graded_another_way(gold, reply), reply)

    def test_as_shipped_three_of_the_eight_grades_are_those_of_a_person_and_by_the_rule_seven(self):
        shipped = [contains(gold, reply) == right for gold, reply, right in CASES]
        ruled = [by_last_number(gold, reply) == right for gold, reply, right in CASES]
        self.assertEqual([sum(shipped), sum(ruled), shipped, ruled], [3, 7, [True, False, False, False, False, False, True, True], [True] * 7 + [False]])

    def test_a_reply_without_a_number_is_wrong_and_not_an_error(self):
        for reply in ("I cannot work that out.", "", "nan", "About twelve.", "See the 2nd page.", "..."):
            self.assertEqual([last_number(reply), by_last_number("7", reply), by_last_number("0", reply)], [None, False, False], reply)
        self.assertIs(by_last_number("7", "I cannot work that out."), False, "the grade is False, and not None")

    def test_numbers_are_compared_as_numbers_and_not_as_texts(self):
        for reply in ("1,200", "1200", "1200.0", "1200.00.", "$1,200", "(1200)", "1.2e3", "It is 1,200!"):
            self.assertTrue(by_last_number("1200", reply), reply)
        for reply in ("12000", "120", "1201", "-1200", "1,200.5", "1 200", "12 00"):
            self.assertFalse(by_last_number("1200", reply), reply)

    def test_the_rule_has_its_limits(self):
        self.assertEqual([last_number("It is 30 percent, so 3 in 10."), last_number("The answer is 12, as in step 3."), by_last_number("12", "So it is 21, and not 12."), by_last_number("0.3", "It is 30%."), last_number("About twelve, or 10-12."), last_number("It is 12, due by 2026.")],
                         [10.0, 3.0, True, False, None, 2026.0], "a number after the answer is taken for the answer, a wrong reply that ends on the gold answer is marked right, and percent signs, number words, and ranges are not understood")

    def test_inputs_are_not_modified(self):
        before = list(CASES)
        for gold, reply, right in CASES:
            contains(gold, reply)
            by_last_number(gold, reply)
            last_number(reply)
        self.assertEqual([CASES, len(before), type(CASES[0])], [before, 8, tuple])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its by_last_number replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def by_last_number(gold, reply):")
        end = source.index('if __name__ == "__main__":')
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: 3.14 is 3.14159 rounded, and within one in a hundred of it: True; got False\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([[starter.by_last_number(gold, reply) for gold, reply, right in starter.CASES], sum(1 for gold, reply, right in starter.CASES if starter.by_last_number(gold, reply) == right)], [[False, False, False, False, False, False, True], 3],
                         "as shipped every rounded reply is marked wrong, and 3 of 7 grades are those of a person")
        for gold, reply, right in CASES:
            self.assertIs(starter.by_last_number(gold, reply), by_last_number(gold, reply), "as shipped the practice file has the rule of the worked example")

    def test_starter_check_catches_a_version_whose_tolerance_is_a_hundred_times_too_small(self):
        body = '''def by_last_number(gold, reply):
    number = last_number(reply)
    return number is not None and math.isclose(number, float(gold), rel_tol=TOLERANCE / 100)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: 3.14 is 3.14159 rounded, and within one in a hundred of it: True; got False")

    def test_starter_check_catches_a_version_that_allows_a_fixed_distance(self):
        body = '''def by_last_number(gold, reply):
    number = last_number(reply)
    return number is not None and abs(number - float(gold)) <= TOLERANCE'''
        self.assertEqual(self.first_line_of(body), "NOT OK: 1,200 is within one in a hundred of 1199.88: True; got False")

    def test_starter_check_catches_a_version_whose_tolerance_is_ten_times_too_large(self):
        body = '''def by_last_number(gold, reply):
    number = last_number(reply)
    return number is not None and math.isclose(number, float(gold), rel_tol=TOLERANCE * 10)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: 105 is five in a hundred away from 100: False; got True")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def by_last_number(gold, reply):
    number = last_number(reply)
    if number is None:
        return False
    larger = max(abs(number), abs(float(gold)))
    return abs(number - float(gold)) <= TOLERANCE * larger'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_counts_a_reply_within_one_in_a_hundred_as_right(self):
        grade = practice_answer.by_last_number
        cases = practice_answer.CASES
        self.assertEqual([len(cases), [grade(gold, reply) for gold, reply, right in cases], [right for gold, reply, right in cases], practice_answer.TOLERANCE, starter.CASES == cases, starter.TOLERANCE], [7, [True, True, True, False, True, False, True], [True, True, True, False, True, False, True], 0.01, True, 0.01])
        self.assertEqual([grade("100", "99.5"), grade("100", "100.9"), grade("100", "98"), grade("100", "102"), grade("0", "0"), grade("0", "0.001"), grade("-50", "-50.2"), grade("-50", "50"), grade("7", "no number"), grade("1000000", "1,005,000"), grade("0.0002", "0.000201")],
                         [True, True, False, False, True, False, True, False, False, True, True], "the distance is counted as a share of the larger number, so it works for millions and for thousandths; next to a gold answer of 0 only 0 itself is close")
        for gold, reply, right in CASES:
            self.assertIs(grade(gold, reply), by_last_number(gold, reply), "for the replies of the worked example the tolerance changes no grade")
        self.assertEqual([practice_answer.last_number("About 1,200 euros a year."), practice_answer.number_of("66.7"), math.isclose(3.14, 3.14159, rel_tol=0.01), math.isclose(105, 100, rel_tol=0.01)], [1200.0, 66.7, True, False])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import math"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def by_last_number(gold, reply):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertEqual(segment(source, "def number_of(word):", "def by_last_number("), segment(text, "def number_of(word):", "def by_last_number("), "the practice has the two functions that read a number of the worked example")
        self.assertIn("    number = last_number(reply)\n    return number is not None and abs(number - float(gold)) < 1e-9\n", source)


def derive_trace():
    """Everything the animation shows, from the real functions: each case
    with the grade of what shipped, of the rule, and of the person, the
    place in the reply where the gold answer is found as a text, the word
    that holds the last number and its place among the words, and the
    counts; then the practice variation as answered and as shipped."""
    rows = []
    for gold, reply, right in CASES:
        words = reply.split()
        place = None
        for index in range(len(words) - 1, -1, -1):
            if number_of(words[index]) is not None:
                place = index
                break
        rows.append({"gold": gold, "reply": reply, "right": right, "shipped": contains(gold, reply), "ruled": by_last_number(gold, reply), "found": reply.find(gold), "last": last_number(reply), "lastWord": place})
    cases = practice_answer.CASES
    return {"rows": rows, "cases": len(CASES), "shipped": sum(1 for row in rows if row["shipped"] == row["right"]), "ruled": sum(1 for row in rows if row["ruled"] == row["right"]),
            "practice": {"cases": len(cases), "agree": sum(1 for gold, reply, right in cases if practice_answer.by_last_number(gold, reply) == right), "shipped": sum(1 for gold, reply, right in cases if starter.by_last_number(gold, reply) == right), "tolerance": practice_answer.TOLERANCE}}


class AnimationFixtures(unittest.TestCase):
    def test_cases_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "cases.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"cases": [list(case) for case in CASES], "practice": [list(case) for case in practice_answer.CASES], "tolerance": practice_answer.TOLERANCE})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        rows = trace["rows"]
        self.assertEqual([[row["found"] for row in rows], [row["last"] for row in rows], [row["lastWord"] for row in rows], [row["shipped"] for row in rows], [row["ruled"] for row in rows]],
                         [[18, 12, 16, -1, -1, 0, -1, 6], [12.0, 21.0, 15.0, 1200.0, 0.5, 80.0, None, 10.0], [5, 9, 3, 2, 4, 8, None, 7], [True, True, True, False, False, True, False, True], [True, False, False, True, True, False, False, False]])
        self.assertEqual([trace["cases"], trace["shipped"], trace["ruled"], trace["practice"]], [8, 3, 7, {"cases": 7, "agree": 7, "shipped": 3, "tolerance": 0.01}])


if __name__ == "__main__":
    unittest.main()
