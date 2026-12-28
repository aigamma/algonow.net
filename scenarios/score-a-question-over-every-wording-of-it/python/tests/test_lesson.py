"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the two tables of the lesson, by hand, and on tables made for one
purpose each: one question, one wording, every answer right, every answer
wrong, two questions with the same marks, and a question with another number
of wordings than the first. The shares of the rule are held against a second
way to them on seeded tables. The same functions on a seeded test set of 400
questions in five wordings are measured in test_measurements.py."""
import random
import statistics
import unittest

from lesson_support import PACKAGE, expected, run_alone, run_source_alone
from trace_support import SCORES, SHARES, TABLES, percent, tried
from wordings import practice_answer, starter
from wordings.solution import RESULTS, ahead, by_wording, every_wording, first_wording

STUB = (PACKAGE / "starter.py").read_text(encoding="utf-8")
SHIPPED = STUB[STUB.index("def depends(marks):"):STUB.index('if __name__ == "__main__":')]
FIRST = "NOT OK: of four questions, the second and the fourth are answered in some wordings and not in others, but depends gave {} and not [2, 4]\n"
SECOND = "NOT OK: two questions with the same marks, 1 and 0, gave {}; they are two questions, the first and the second, so it is [1, 2]\n"
LOOP = "    numbers = []\n    for number, row in enumerate(marks, start=1):\n        if {}:\n            numbers.append(number)\n    return numbers"


def edited(body):
    """The starter with another body of depends."""
    assert STUB.count(SHIPPED) == 1
    return STUB.replace(SHIPPED, f"def depends(marks):\n{body}\n\n\n")


def refusal(function, *given):
    """What a function says when it refuses its input."""
    try:
        function(*given)
    except ValueError as error:
        return str(error)
    return "not refused"


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_two_models_marked_on_eight_questions_in_three_wordings(self):
        self.assertEqual([list(RESULTS), [len(marks) for marks in RESULTS.values()], {len(row) for marks in RESULTS.values() for row in marks}, {mark for marks in RESULTS.values() for row in marks for mark in row},
                          [[sum(column) for column in zip(*marks)] for marks in RESULTS.values()], [sum(sum(row) for row in marks) for marks in RESULTS.values()], [[number for number, row in enumerate(marks, start=1) if all(row)] for marks in RESULTS.values()]],
                         [["A", "B"], [8, 8], {3}, {0, 1}, [[6, 6, 6], [7, 4, 4]], [18, 15], [[1, 2, 4, 6], [4]]],
                         "two models, each marked with a 1 or a 0 on eight questions in three wordings; A is right 6 times on each wording; B is right 7 times on the first wording and 4 times on each of the others; A answers questions 1, 2, 4 and 6 in every "
                         "wording, and B question 4")

    def test_the_python_constructs_do_what_the_page_says(self):
        scores = {"A": 0.75, "B": 0.875}
        self.assertEqual([sum((1, 1, 0)), all((1, 1, 1)), all((1, 1, 0)), all(()), any((0, 0, 1)), any((0, 0, 0)), list(zip(*[(1, 2, 3), (4, 5, 6)])), list(enumerate(["a", "b"], start=1)), max(scores, key=scores.get), scores.get("B"),
                          max({"A": 0.5, "B": 0.5}, key={"A": 0.5, "B": 0.5}.get), f"{0.875:.1%}", f"{0.75:>13.1%}|", f"{0.0625:.1%}", f"{0.1875:.1%}", f"{2 / 3:.1%}", list(scores.items()), refusal(list, zip(*[(1, 2), (3,)], strict=True)).startswith("zip() argument 2 is shorter"),
                          (1, 0, 1)[0]],
                         [2, True, False, True, True, False, [(1, 4), (2, 5), (3, 6)], [(1, "a"), (2, "b")], "B", 0.875, "A", "87.5%", "        75.0%|", "6.2%", "18.8%", "66.7%", [("A", 0.75), ("B", 0.875)], True, 1],
                         "the sum of ones and zeros counts the ones; all asks whether every mark is a 1 and any whether one is; zip with a star gives the columns of a table; enumerate with a start counts from 1; max with a key gives the name whose score is "
                         "highest, the first of them; and a share is written in percent with one place, a 5 after that place going to the even digit")

    def test_first_wording_is_the_share_of_first_marks(self):
        self.assertEqual([tried(first_wording, marks) for marks in TABLES], [0.75, 0.875, 1.0, 0.75, 1.0, 0.0, 0.75, 0.3125, 1.0, 1.0, 1.0, 0.6666666666666666, {"error": "ZeroDivisionError"}, 0.5],
                         "as shipped A has 6 of 8 and B 7 of 8; only the first mark of a question counts, so a question with another number of wordings is not noticed; a table without a question has no share")

    def test_every_wording_gives_the_share_over_all_wordings_and_the_share_of_questions_that_hold(self):
        self.assertEqual([tried(every_wording, marks) for marks in TABLES[:9]] + [tried(every_wording, TABLES[13]), type(every_wording(TABLES[0])).__name__, every_wording(tuple(TABLES[0]))],
                         [[0.75, 0.5], [0.625, 0.125], [0.6666666666666666, 0.0], [0.75, 0.75], [1.0, 1.0], [0.0, 0.0], [0.1875, 0.0], [0.234375, 0.0], [0.6666666666666666, 0.3333333333333333], [0.5, 0.25], "tuple", (0.75, 0.5)],
                         "A has 18 of 24 answers right and holds 4 of 8 questions; B has 15 of 24 and holds 1; with one wording to a question the two shares are the same; a question that is right in three wordings of four is not held")

    def test_every_wording_refuses_a_question_with_another_number_of_wordings(self):
        self.assertEqual([refusal(every_wording, TABLES[9]), refusal(every_wording, TABLES[10]), refusal(every_wording, TABLES[11]), refusal(every_wording, [(1, 1), (1, 1), (0, 0)]), tried(every_wording, [])],
                         ["question 2 has a row of 2, and the first a row of 3", "question 2 has a row of 3, and the first a row of 2", "question 3 has a row of 1, and the first a row of 2", "not refused", {"error": "IndexError", "says": "list index out of range"}],
                         "a question with fewer or with more wordings than the first stops the count with its number, counted from 1")

    def test_by_wording_gives_the_share_of_each_column(self):
        self.assertEqual([tried(by_wording, marks) for marks in TABLES[:9]] + [tried(by_wording, marks) for marks in TABLES[9:13]],
                         [[0.75, 0.75, 0.75], [0.875, 0.5, 0.5], [1.0, 0.0, 1.0], [0.75], [1.0, 1.0], [0.0, 0.0], [0.75, 0.0, 0.0, 0.0], [0.3125, 0.3125, 0.3125, 0.0], [1.0, 0.3333333333333333], {"error": "ValueError", "says": "rows of one length"},
                          {"error": "ValueError", "says": "rows of one length"}, {"error": "ValueError", "says": "rows of one length"}, []],
                         "A is right on 75.0% of each wording; B on 87.5% of the first, the team's own, and on 50.0% of the second and of the third; rows of different lengths have no columns")

    def test_ahead_names_the_first_model_with_the_highest_score(self):
        self.assertEqual([tried(ahead, scores) for scores in SCORES] + [tried(ahead, {})], ["B", "A", "A", "only", "second", "y", {"error": "ValueError", "says": "no score"}],
                         "of two names with the same score the first is given, and a table without a score has no name")

    def test_as_shipped_model_b_is_ahead_on_the_wording_of_the_team(self):
        shipped = {name: first_wording(marks) for name, marks in RESULTS.items()}
        self.assertEqual([shipped, ahead(shipped), percent(shipped["B"]), [by_wording(marks)[0] for marks in RESULTS.values()] == list(shipped.values()), [sum(row[0] for row in marks) for marks in RESULTS.values()],
                          [number for number, row in enumerate(RESULTS["B"], start=1) if row[0] and not all(row)]],
                         [{"A": 0.75, "B": 0.875}, "B", "87.5%", True, [6, 7], [1, 2, 3, 5, 6, 7]],
                         "as shipped B is ahead, 7 of 8 against 6 of 8; but six of the seven questions that B answers in the wording of the team it does not answer in every wording")

    def test_with_the_rule_model_a_is_ahead_and_holds_four_questions_where_b_holds_one(self):
        ruled = {name: every_wording(marks)[0] for name, marks in RESULTS.items()}
        held = {name: every_wording(marks)[1] for name, marks in RESULTS.items()}
        self.assertEqual([ruled, held, ahead(ruled), ahead(held), [percent(value) for value in list(ruled.values()) + list(held.values())], [sum(sum(row) for row in marks) for marks in RESULTS.values()], [sum(all(row) for row in marks) for marks in RESULTS.values()],
                          [by_wording(marks) for marks in RESULTS.values()]],
                         [{"A": 0.75, "B": 0.625}, {"A": 0.5, "B": 0.125}, "A", "A", ["75.0%", "62.5%", "50.0%", "12.5%"], [18, 15], [4, 1], [[0.75, 0.75, 0.75], [0.875, 0.5, 0.5]]],
                         "over all the wordings A is ahead, 18 of 24 against 15 of 24, and A holds 4 of 8 questions in every wording where B holds 1")

    def test_the_two_shares_of_the_rule_are_held_against_a_second_way(self):
        rng = random.Random(175)
        for _ in range(200):
            wordings = rng.randint(1, 5)
            marks = [tuple(rng.randint(0, 1) for wording in range(wordings)) for question in range(rng.randint(1, 12))]
            over, held = every_wording(marks)
            columns = by_wording(marks)
            self.assertTrue(abs(over - statistics.fmean(columns)) < 1e-12 and abs(held - sum(min(row) for row in marks) / len(marks)) < 1e-12 and held <= min(columns) + 1e-12 and columns[0] == first_wording(marks)
                            and len(practice_answer.depends(marks)) + round(held * len(marks)) + sum(not any(row) for row in marks) == len(marks), marks)

    def test_inputs_are_not_modified(self):
        before = repr(RESULTS)
        for marks in RESULTS.values():
            first_wording(marks)
            every_wording(marks)
            by_wording(marks)
        ahead({"A": 1.0})
        self.assertEqual(repr(RESULTS), before, "the marks are as they were")


class PracticeVariation(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), FIRST.format("[]"))

    def test_starter_as_shipped_names_no_question(self):
        self.assertEqual([[starter.depends(marks) for marks in starter.RESULTS.values()], starter.RESULTS == RESULTS, practice_answer.RESULTS == RESULTS, [starter.depends(marks) for marks in TABLES], starter.depends(TABLES[0]) is starter.depends(TABLES[0])],
                         [[[], []], True, True, [[]] * 14, False], "the practice files hold the marks of the worked example; as shipped no question is named, whatever the marks")

    def test_starter_check_catches_a_version_that_names_a_question_that_is_never_answered(self):
        for body, told in ((LOOP.format("not all(row)"), "[2, 3, 4]"), (LOOP.format("any(row)"), "[1, 2, 4]"), (LOOP.format("row[0] != row[-1]"), "[4]"), (LOOP.format("any(row) and not all(row)").replace("start=1", "start=0"), "[1, 3]"),
                           (LOOP.format("any(row) and not all(row)").replace("return numbers", "return len(numbers)"), "2"), (LOOP.format("any(row) and not all(row)").replace("    return numbers", "    numbers.sort()"), "None"),
                           (LOOP.format("any(row) and not all(row)").replace("return numbers", "return tuple(numbers)"), "(2, 4)")):
            result = run_source_alone(edited(body))
            self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", FIRST.format(told)], body)

    def test_starter_check_catches_a_version_that_looks_a_question_up_by_its_marks(self):
        body = "    numbers = []\n    for row in marks:\n        if any(row) and not all(row):\n            numbers.append(marks.index(row) + 1)\n    return numbers"
        result = run_source_alone(edited(body))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", SECOND.format("[1, 1]")], "the first check passes, since its four questions have four different rows, and the second finds that two equal rows are told as one question")
        body = "    numbers = []\n    for number, row in enumerate(marks, start=1):\n        if any(row) and not all(row) and number not in numbers and row not in marks[:number - 1]:\n            numbers.append(number)\n    return numbers"
        result = run_source_alone(edited(body))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", SECOND.format("[1]")])

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        for body in (LOOP.format("0 < sum(row) < len(row)"), LOOP.format("len(set(row)) > 1"), LOOP.format("1 in row and 0 in row"),
                     "    numbers = []\n    number = 0\n    for row in marks:\n        number += 1\n        if min(row) != max(row):\n            numbers.append(number)\n    return numbers"):
            result = run_source_alone(edited(body))
            self.assertEqual([result.returncode, result.stderr], [0, ""], result.stdout)
            self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))
        self.assertEqual(expected("expected-practice-output.txt").splitlines(), ["A: 3 of 8 questions depend on the wording: 3, 7, 8", "B: 7 of 8 questions depend on the wording: 1, 2, 3, 5, 6, 7, 8", "OK"])
        self.assertIn("Expected:   B: 7 of 8 questions depend on the wording: 1, 2, 3, 5, 6, 7, 8\n", STUB)

    def test_answer_names_the_questions_that_are_answered_in_some_wordings_and_not_in_others(self):
        depends = practice_answer.depends
        self.assertEqual([[depends(marks) for marks in TABLES], depends(tuple(TABLES[13])), depends([(1, 0)] * 12), type(depends(TABLES[0])).__name__, depends([(0, 1, 0), (1, 1), (0,)])],
                         [[[3, 7, 8], [1, 2, 3, 5, 6, 7, 8], [1], [], [], [], [1, 2, 3], [1, 2, 3, 4, 5], [1, 2], [2], [2], [2], [], [2, 4]], [2, 4], list(range(1, 13)), "list", [1]],
                         "A has three questions that depend on the wording and B seven; a question that is right every time or wrong every time does not depend on it, and with one wording none can; the numbers count from 1 and stand in their order")
        before = repr(practice_answer.RESULTS)
        depends(practice_answer.RESULTS["A"])
        self.assertEqual(repr(practice_answer.RESULTS), before)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        head, rest = answer.split("# --- answer begins ---\n")
        region, tail = rest.split("# --- answer ends ---\n")
        stub_head, stub_rest = STUB.split("def depends(marks):")
        stub_tail = stub_rest[stub_rest.index('if __name__ == "__main__":'):]
        self.assertEqual(head.split('"""', 2)[2], stub_head.split('"""', 2)[2])
        self.assertEqual(tail.lstrip("\n"), stub_tail)
        self.assertIn("def depends(marks):", region)
        self.assertIn("enumerate", region)
        self.assertNotIn("enumerate", SHIPPED)


if __name__ == "__main__":
    unittest.main()
