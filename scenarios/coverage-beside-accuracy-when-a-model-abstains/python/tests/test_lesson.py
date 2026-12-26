"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every count is compared with
one taken another way, each by itself over the questions (lesson_support.py).
The seeded property checks and the measurement of what shipped live beside
this file in test_measurements.py."""
import copy
import json
import unittest

from abstain_scores import practice_answer
from abstain_scores.solution import GOLD, MODEL_A, MODEL_B, accuracy_shipped, scored
from lesson_support import FIXTURES, PACKAGE, counted, expected, run_alone, run_source_alone


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_questions_and_two_models(self):
        self.assertEqual((len(GOLD), len(MODEL_A), len(MODEL_B)), (12, 12, 12))
        self.assertNotIn(None, MODEL_A)
        self.assertEqual(MODEL_B.count(None), 7)
        wrong_for_a = [place for place, (answer, right) in enumerate(zip(MODEL_A, GOLD), start=1) if answer != right]
        open_for_b = [place for place, answer in enumerate(MODEL_B, start=1) if answer is None]
        self.assertEqual(wrong_for_a, [6, 7, 11])
        self.assertEqual(open_for_b, [3, 6, 7, 8, 9, 10, 11])
        self.assertTrue(set(wrong_for_a) <= set(open_for_b), "B is silent on every question that A gets wrong, and on four that A gets right")
        # The two lines of marks that the lesson page shows for the input.
        self.assertEqual("  ".join("+" if answer == right else "x" for answer, right in zip(MODEL_A, GOLD)), "+  +  +  +  +  x  x  +  +  +  x  +")
        self.assertEqual("  ".join("." if answer is None else ("+" if answer == right else "x") for answer, right in zip(MODEL_B, GOLD)), "+  +  .  +  +  .  .  .  .  .  .  +")

    def test_the_counts_and_the_rates_of_both_models(self):
        a, b = scored(MODEL_A, GOLD), scored(MODEL_B, GOLD)
        self.assertEqual(a, {"answered": 12, "correct": 9, "wrong": 3, "abstained": 0, "coverage": 1.0, "when_answering": 0.75, "of_all": 0.75})
        self.assertEqual(b, {"answered": 5, "correct": 5, "wrong": 0, "abstained": 7, "coverage": 5 / 12, "when_answering": 1.0, "of_all": 5 / 12})
        for answers in (MODEL_A, MODEL_B):
            result = scored(answers, GOLD)
            self.assertEqual({key: result[key] for key in ("answered", "correct", "wrong", "abstained")}, counted(answers, GOLD))
            self.assertEqual(result["correct"] + result["wrong"], result["answered"])
            self.assertEqual(result["answered"] + result["abstained"], len(GOLD))

    def test_the_number_that_shipped_is_the_accuracy_when_answering_and_nothing_else(self):
        self.assertEqual((accuracy_shipped(MODEL_A, GOLD), accuracy_shipped(MODEL_B, GOLD)), (0.75, 1.0))
        for answers in (MODEL_A, MODEL_B):
            self.assertEqual(accuracy_shipped(answers, GOLD), scored(answers, GOLD)["when_answering"], "the arithmetic was right: it was one rate of three, shown alone")
        self.assertGreater(accuracy_shipped(MODEL_B, GOLD), accuracy_shipped(MODEL_A, GOLD), "as shipped B is ahead")
        self.assertGreater(scored(MODEL_A, GOLD)["of_all"], scored(MODEL_B, GOLD)["of_all"], "and of all the questions A answers more correctly")

    def test_the_three_rates_belong_together(self):
        for answers in (MODEL_A, MODEL_B, [None] * 11 + ["login"], ["refund"] + [None] * 11):
            result = scored(answers, GOLD)
            self.assertAlmostEqual(result["of_all"], result["coverage"] * result["when_answering"], places=12, msg="correct of all is the coverage times the accuracy when answering")
            self.assertTrue(0 <= result["of_all"] <= result["when_answering"] <= 1)
        self.assertEqual(scored(MODEL_A, GOLD)["of_all"], scored(MODEL_A, GOLD)["when_answering"], "for a model that answers everything the two are the same")

    def test_a_model_that_answers_nothing_has_no_accuracy_when_answering(self):
        result = scored([None] * 12, GOLD)
        self.assertEqual(result, {"answered": 0, "correct": 0, "wrong": 0, "abstained": 12, "coverage": 0.0, "when_answering": None, "of_all": 0.0})
        self.assertIsNone(result["when_answering"])
        with self.assertRaises(ZeroDivisionError):
            accuracy_shipped([None] * 12, GOLD)

    def test_only_none_is_no_answer(self):
        result = scored(["", 0, None, "no idea"], ["", 0, "x", "no idea"])
        self.assertEqual((result["answered"], result["correct"], result["abstained"]), (3, 3, 1), "an empty text and a zero are answers; only None is silence")
        self.assertEqual(scored(["I do not know"], ["refund"])["wrong"], 1, "a sentence that says so is an answer, and a wrong one")
        self.assertEqual(accuracy_shipped(["", "x"], ["", "y"]), 0.5, "what shipped also takes only None for silence")
        empty, zero = "", 0
        self.assertTrue(empty is not None and zero is not None, "is None asks for that one value, where a test of truth would take an empty text and a zero for silence too")
        self.assertFalse(empty or zero)

    def test_answers_and_questions_have_to_match_in_number(self):
        with self.assertRaisesRegex(ValueError, r"^11 answers for 12 questions$"):
            scored(MODEL_A[:11], GOLD)
        with self.assertRaisesRegex(ValueError, r"^12 answers for 11 questions$"):
            scored(MODEL_A, GOLD[:11])
        with self.assertRaisesRegex(ValueError, r"^0 answers for 0 questions$"):
            scored([], [])
        # What shipped says nothing: zip stops at the shorter list, and the last question is dropped.
        self.assertEqual(accuracy_shipped(MODEL_A[:11] + ["extra", "more"], GOLD[:11]), accuracy_shipped(MODEL_A[:11], GOLD[:11]))
        self.assertEqual(list(zip([1, 2, 3], ["a", "b"])), [(1, "a"), (2, "b")])

    def test_one_question_and_every_outcome(self):
        self.assertEqual(scored(["x"], ["x"]), {"answered": 1, "correct": 1, "wrong": 0, "abstained": 0, "coverage": 1.0, "when_answering": 1.0, "of_all": 1.0})
        self.assertEqual(scored(["y"], ["x"]), {"answered": 1, "correct": 0, "wrong": 1, "abstained": 0, "coverage": 1.0, "when_answering": 0.0, "of_all": 0.0})
        self.assertEqual(scored([None], ["x"])["when_answering"], None)
        self.assertEqual(scored(["y"], ["x"])["when_answering"], 0.0, "all wrong is an accuracy of 0, which is not the same as none")

    def test_the_result_has_seven_named_values_and_tuples_work_as_lists_do(self):
        result = scored(MODEL_B, GOLD)
        self.assertEqual(list(result), ["answered", "correct", "wrong", "abstained", "coverage", "when_answering", "of_all"])
        self.assertEqual(scored(tuple(MODEL_B), tuple(GOLD)), result)

    def test_inputs_are_not_modified_and_every_call_returns_a_new_dictionary(self):
        gold, a, b = copy.deepcopy(GOLD), copy.deepcopy(MODEL_A), copy.deepcopy(MODEL_B)
        first, second = scored(MODEL_B, GOLD), scored(MODEL_B, GOLD)
        self.assertEqual(first, second)
        self.assertIsNot(first, second)
        accuracy_shipped(MODEL_A, GOLD)
        practice_answer.utility(MODEL_A, GOLD, 2)
        self.assertEqual((GOLD, MODEL_A, MODEL_B), (gold, a, b))


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its utility replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def utility(answers, gold, penalty):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def version(self, expression):
        return f'''def utility(answers, gold, penalty):
    result = scored(answers, gold)
    return {expression}'''

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: with a penalty of 1, the 9 correct and 3 wrong answers of A make 6 points; got 9\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_charges_for_open_questions(self):
        self.assertEqual(self.first_line_of(self.version('result["correct"] - penalty * (result["wrong"] + result["abstained"])')),
                         "NOT OK: B has 5 correct answers and no wrong one, and a question left open costs nothing, so B has 5 points at any penalty; got -16")

    def test_starter_check_catches_a_version_with_the_penalty_written_into_it(self):
        self.assertEqual(self.first_line_of(self.version('result["correct"] - result["wrong"]')),
                         "NOT OK: A has 0 points with a penalty of 3, and 9 with a penalty of 0; got 6 and 6")

    def test_starter_check_catches_a_version_that_gives_the_average_for_an_answer(self):
        self.assertEqual(self.first_line_of(self.version('(result["correct"] - penalty * result["wrong"]) / result["answered"]')),
                         "NOT OK: with a penalty of 1, the 9 correct and 3 wrong answers of A make 6 points; got 0.5")

    def test_starter_check_catches_a_version_that_cuts_the_penalty_to_a_whole_number(self):
        self.assertEqual(self.first_line_of(self.version('result["correct"] - int(penalty) * result["wrong"]')),
                         "NOT OK: a penalty can be a part of a point: with 0.5, A has 7.5 points; got 9")

    def test_starter_check_catches_a_version_that_never_goes_below_zero(self):
        self.assertEqual(self.first_line_of(self.version('max(1, result["correct"] - penalty * result["wrong"])')),
                         "NOT OK: A has 0 points with a penalty of 3, and 9 with a penalty of 0; got 1 and 9")

    def test_a_version_that_counts_for_itself_also_prints_the_expected_output(self):
        other = '''def utility(answers, gold, penalty):
    points = 0
    for answer, right in zip(answers, gold):
        if answer is None:
            continue
        if answer == right:
            points += 1
        else:
            points -= penalty
    return points'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_a_point_for_a_correct_answer_and_takes_the_penalty_for_a_wrong_one(self):
        utility = practice_answer.utility
        self.assertEqual((practice_answer.GOLD, practice_answer.MODEL_A, practice_answer.MODEL_B), (GOLD, MODEL_A, MODEL_B))
        self.assertEqual([utility(MODEL_A, GOLD, penalty) for penalty in (0, 1, 2, 3)], [9, 6, 3, 0])
        self.assertEqual([utility(MODEL_B, GOLD, penalty) for penalty in (0, 1, 2, 3)], [5, 5, 5, 5])
        self.assertEqual(utility(MODEL_A, GOLD, 0.5), 7.5)
        self.assertEqual(utility([None] * 12, GOLD, 3), 0, "silence scores nothing, and costs nothing")
        self.assertEqual(utility(["wrong"] * 12, GOLD, 2), -24)
        self.assertEqual(utility(MODEL_A, GOLD, 0), scored(MODEL_A, GOLD)["correct"])
        # The penalty at which the two models are level: 9 - 3 p = 5.
        self.assertAlmostEqual(utility(MODEL_A, GOLD, 4 / 3), utility(MODEL_B, GOLD, 4 / 3), places=12)
        self.assertGreater(utility(MODEL_A, GOLD, 1.3), utility(MODEL_B, GOLD, 1.3))
        self.assertLess(utility(MODEL_A, GOLD, 1.4), utility(MODEL_B, GOLD, 1.4))
        with self.assertRaises(ValueError):
            utility(MODEL_A[:11], GOLD, 1)
        self.assertEqual(practice_answer.scored(MODEL_B, GOLD), scored(MODEL_B, GOLD), "the practice file scores as the worked example does")
        self.assertEqual(practice_answer.scored(["", None], ["", "x"])["answered"], 1)
        self.assertEqual(practice_answer.scored([None], ["x"]), scored([None], ["x"]))
        self.assertIsNone(practice_answer.scored([None], ["x"])["when_answering"])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def utility(answers, gold, penalty):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "GOLD = [", "def scored(answers, gold):"), segment(text, "GOLD = [", "def accuracy_shipped("), "the practice has the questions and the answers of the worked example")
        self.assertEqual(segment(starter, "def scored(answers, gold):", "def utility("), segment(text, "def scored(answers, gold):", 'if __name__ == "__main__":'), "and its scored, unchanged")


def derive_trace():
    """Everything the animation shows, from the real functions: for every
    question what each model did with it, then the counts and the rates of
    both models beside the number that shipped, and the practice variation."""
    def outcome(answer, right):
        return "open" if answer is None else ("correct" if answer == right else "wrong")

    def rates(answers):
        result = scored(answers, GOLD)
        return {"answered": result["answered"], "correct": result["correct"], "wrong": result["wrong"], "abstained": result["abstained"],
                "shipped": f"{accuracy_shipped(answers, GOLD):.0%}", "coverage": f"{result['coverage']:.0%}",
                "whenAnswering": f"{result['when_answering']:.0%}", "ofAll": f"{result['of_all']:.0%}"}

    return {
        "questions": len(GOLD),
        "outcomes": {"A": [outcome(answer, right) for answer, right in zip(MODEL_A, GOLD)], "B": [outcome(answer, right) for answer, right in zip(MODEL_B, GOLD)]},
        "models": {"A": rates(MODEL_A), "B": rates(MODEL_B)},
        "practice": [{"penalty": penalty, "A": practice_answer.utility(MODEL_A, GOLD, penalty), "B": practice_answer.utility(MODEL_B, GOLD, penalty)} for penalty in (0, 1, 2, 3)],
    }


class AnimationFixtures(unittest.TestCase):
    def test_answers_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "answers.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"gold": GOLD, "models": {"A": MODEL_A, "B": MODEL_B}, "penalties": [0, 1, 2, 3]})
        self.assertIn(None, data["models"]["B"], "a silence is null in the file, as it is None in Python")

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
