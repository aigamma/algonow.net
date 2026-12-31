"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every count is compared with
one taken another way, each by itself over the questions (lesson_support.py).
The last pin the page's animation, its further inputs and the limits of what
it can draw. The seeded property checks and the measurement of what shipped
live beside this file in test_measurements.py."""
import copy
import json
import math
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


def derive_trace(data=None):
    """Everything the animation shows, from the real functions: for every
    question what each model did with it, then the counts and the rates of
    both models beside the number that shipped, and the practice variation.
    Of the lesson's own answers, or of any input of the same fields."""
    if data is None:
        gold, model_a, model_b = GOLD, MODEL_A, MODEL_B
    else:
        gold, model_a, model_b = data["gold"], data["models"]["A"], data["models"]["B"]

    def outcome(answer, right):
        return "open" if answer is None else ("correct" if answer == right else "wrong")

    def rates(answers):
        result = scored(answers, gold)
        return {"answered": result["answered"], "correct": result["correct"], "wrong": result["wrong"], "abstained": result["abstained"],
                "shipped": f"{accuracy_shipped(answers, gold):.0%}", "coverage": f"{result['coverage']:.0%}",
                "whenAnswering": f"{result['when_answering']:.0%}", "ofAll": f"{result['of_all']:.0%}"}

    return {
        "questions": len(gold),
        "outcomes": {"A": [outcome(answer, right) for answer, right in zip(model_a, gold)], "B": [outcome(answer, right) for answer, right in zip(model_b, gold)]},
        "models": {"A": rates(model_a), "B": rates(model_b)},
        "practice": [{"penalty": penalty, "A": practice_answer.utility(model_a, gold, penalty), "B": practice_answer.utility(model_b, gold, penalty)} for penalty in (0, 1, 2, 3)],
    }


# The limits of the figure (abstainScoresModel.js), mirrored in its order: the model refuses, with the first limit an
# input breaks, any answers whose steps it cannot tell truthfully or whose picture it cannot hold.
PREFIX = "these answers cannot be drawn truthfully: "
FIELDS = ["gold", "models", "penalties"]
MODELS = ["A", "B"]
MOST_QUESTIONS = 12
LEAST_WRONG = 2
LEAST_ANSWERED = 3
LEAST_OPEN = 2
PENALTIES = [0, 1, 2, 3]
PACE = 60
DURATION = {"intro": 4.0, "silent": 4.4, "shipped": 4.4, "hidden": 4.2, "three": 4.6, "ofall": 4.2, "price": 4.2, "practice": 4.4}
LIMITS = ["fields", "gold", "label", "models", "A", "A answer", "B", "B answer", "penalties", "A wrong", "B wrong", "B answered", "B open",
          "of all", "percent"]
FURTHER_CAPTIONS = [
    [
        "10 questions, and what model A did with each of them: 8 answers are right, and 2 are wrong.",
        "Model B may say that it does not know. It answers 4 questions, all of them correctly, and leaves 6 open.",
        "As shipped, the score is the correct answers divided by the questions that were answered: 80% for A, and 100% for B.",
        "That number does not see the 6 open questions. B is ahead with 100%, having answered 40% of the questions.",
        "So report three rates. Coverage: 100% for A and 40% for B. Accuracy when answering: 80% and 100%. Correct of all: 80% and 40%.",
        "Of all 10 questions, A answers 8 correctly, and B answers 4.",
        "A gives 2 wrong answers, and B leaves 6 questions open. Which of the two is worse depends on what a wrong answer costs.",
        "Practice variation: a point for a correct answer, and a penalty for a wrong one. With a penalty of 1, A has 6 points and B has 4. With 3, A has 2, and B still 4.",
    ],
    [
        "11 questions, and what model A did with each of them: 7 answers are right, and 4 are wrong.",
        "Model B may say that it does not know. It answers 6 questions, all of them correctly, and leaves 5 open.",
        "As shipped, the score is the correct answers divided by the questions that were answered: 64% for A, and 100% for B.",
        "That number does not see the 5 open questions. B is ahead with 100%, having answered 55% of the questions.",
        "So report three rates. Coverage: 100% for A and 55% for B. Accuracy when answering: 64% and 100%. Correct of all: 64% and 55%.",
        "Of all 11 questions, A answers 7 correctly, and B answers 6.",
        "A gives 4 wrong answers, and B leaves 5 questions open. Which of the two is worse depends on what a wrong answer costs.",
        "Practice variation: a point for a correct answer, and a penalty for a wrong one. With a penalty of 1, A has 3 points and B has 6. With 3, A has -5, and B still 6.",
    ],
]


def keyed(value, keys):
    """A mapping of exactly these keys, as JSON reads an object."""
    return isinstance(value, dict) and len(value) == len(keys) and all(key in value for key in keys)


def number(value):
    """A value as JavaScript reads it from JSON: a float, or None when it is no number. A bool is no number, and an
    integer too large for a float is infinite."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    try:
        return float(value)
    except OverflowError:
        return math.inf


def plural(count, word):
    return f"{count} {word}{'' if count == 1 else 's'}"


def captions_of(trace):
    """The figure's eight captions of a trace, with the seconds each is on show, as buildTimeline writes them."""
    questions, a, b = trace["questions"], trace["models"]["A"], trace["models"]["B"]
    at = {row["penalty"]: row for row in trace["practice"]}
    texts = [
        ("intro", f"{questions} questions, and what model A did with each of them: {a['correct']} answers are right, and {a['wrong']} are wrong."),
        ("silent", f"Model B may say that it does not know. It answers {b['answered']} questions, all of them correctly, and leaves {b['abstained']} open."),
        ("shipped", f"As shipped, the score is the correct answers divided by the questions that were answered: {a['shipped']} for A, and {b['shipped']} for B."),
        ("hidden", f"That number does not see the {b['abstained']} open questions. B is ahead with {b['shipped']}, having answered {b['coverage']} of the questions."),
        ("three", f"So report three rates. Coverage: {a['coverage']} for A and {b['coverage']} for B. Accuracy when answering: {a['whenAnswering']} and "
                  f"{b['whenAnswering']}. Correct of all: {a['ofAll']} and {b['ofAll']}."),
        ("ofall", f"Of all {questions} questions, A answers {a['correct']} correctly, and B answers {b['correct']}."),
        ("price", f"A gives {a['wrong']} wrong answers, and B leaves {b['abstained']} questions open. Which of the two is worse depends on what a wrong answer costs."),
        ("practice", f"Practice variation: a point for a correct answer, and a penalty for a wrong one. With a penalty of 1, A has {plural(at[1]['A'], 'point')} "
                     f"and B has {at[1]['B']}. With 3, A has {at[3]['A']}, and B still {at[3]['B']}."),
    ]
    return [(kind, DURATION[kind], text) for kind, text in texts]


def practice_line(trace):
    """The line of the practice under the rows, as the finished picture writes it."""
    at = {row["penalty"]: row for row in trace["practice"]}
    return (f"practice: with a penalty of 1 for a wrong answer, A has {plural(at[1]['A'], 'point')} and B {at[1]['B']}; "
            f"with a penalty of 3, A has {at[3]['A']} and B {at[3]['B']}")


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, FIELDS):
        return "fields"
    gold, models, penalties = data["gold"], data["models"], data["penalties"]
    if not (isinstance(gold, list) and 1 <= len(gold) <= MOST_QUESTIONS):
        return "gold"
    if not all(isinstance(label, str) for label in gold):
        return "label"
    if not keyed(models, MODELS):
        return "models"
    answers_a, answers_b = models["A"], models["B"]
    if not (isinstance(answers_a, list) and len(answers_a) == len(gold)):
        return "A"
    if not all(isinstance(answer, str) for answer in answers_a):
        return "A answer"
    if not (isinstance(answers_b, list) and len(answers_b) == len(gold)):
        return "B"
    if not all(answer is None or isinstance(answer, str) for answer in answers_b):
        return "B answer"
    if not (isinstance(penalties, list) and len(penalties) == len(PENALTIES) and all(number(penalty) == wanted for penalty, wanted in zip(penalties, PENALTIES))):
        return "penalties"
    a, b = scored(answers_a, gold), scored(answers_b, gold)
    if a["wrong"] < LEAST_WRONG:
        return "A wrong"
    if b["wrong"]:
        return "B wrong"
    if b["answered"] < LEAST_ANSWERED:
        return "B answered"
    if b["abstained"] < LEAST_OPEN:
        return "B open"
    if a["correct"] <= b["correct"]:
        return "of all"
    questions = len(gold)
    rates = [(a["correct"], a["answered"]), (a["answered"], questions), (a["correct"], questions),
             (b["correct"], b["answered"]), (b["answered"], questions), (b["correct"], questions)]
    if any(200 * count % of == 0 and 100 * count % of != 0 for count, of in rates):
        return "percent"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


GONE = "@gone@"
# Inputs at the edges of the limits: the same list, under the same names, as the node suite's. Each is the lesson's
# answers, the IT help desk's or the bank's with changes, a path and a value each (GONE takes the name away), or a
# whole input. Each is drawn (key None), or refused at the first limit it breaks.
LIMIT_CASES = json.loads(r"""[
  {"name": "an input with a further field", "base": "lesson", "changes": [[["note"], "support"]], "key": "fields"},
  {"name": "an input without its penalties", "base": "lesson", "changes": [[["penalties"], "@gone@"]], "key": "fields"},
  {"name": "an input whose right answers are named labels", "base": "lesson", "changes": [[["labels"], ["refund", "login", "billing", "refund", "shipping", "login", "chargeback", "billing", "refund", "shipping", "chargeback", "login"]], [["gold"], "@gone@"]], "key": "fields"},
  {"name": "a list for an input", "base": null, "input": [["refund", "login", "billing", "refund", "shipping", "login", "chargeback", "billing", "refund", "shipping", "chargeback", "login"], {"A": ["refund", "login", "billing", "refund", "shipping", "billing", "refund", "billing", "refund", "shipping", "refund", "login"], "B": ["refund", "login", null, "refund", "shipping", null, null, null, null, null, null, "login"]}, [0, 1, 2, 3]], "key": "fields"},
  {"name": "null for an input", "base": null, "input": null, "key": "fields"},
  {"name": "a text for an input", "base": null, "input": "answers.json", "key": "fields"},
  {"name": "an empty object for an input", "base": null, "input": {}, "key": "fields"},
  {"name": "thirteen questions, one more than a row has room for", "base": "lesson", "changes": [[["gold"], ["refund", "login", "billing", "refund", "shipping", "login", "chargeback", "billing", "refund", "shipping", "chargeback", "login", "refund"]], [["models", "A"], ["refund", "login", "billing", "refund", "shipping", "billing", "refund", "billing", "refund", "shipping", "refund", "login", "refund"]], [["models", "B"], ["refund", "login", null, "refund", "shipping", null, null, null, null, null, null, "login", null]]], "key": "gold"},
  {"name": "no questions", "base": "lesson", "changes": [[["gold"], []], [["models", "A"], []], [["models", "B"], []]], "key": "gold"},
  {"name": "right answers as a text", "base": "lesson", "changes": [[["gold"], "refund"]], "key": "gold"},
  {"name": "right answers as null", "base": "lesson", "changes": [[["gold"], null]], "key": "gold"},
  {"name": "right answers as an object", "base": "lesson", "changes": [[["gold"], {"1": "refund"}]], "key": "gold"},
  {"name": "six questions, the fewest that can be drawn", "base": null, "input": {"gold": ["refund", "login", "billing", "shipping", "chargeback", "invoice"], "models": {"A": ["refund", "unsure", "billing", "shipping", "unsure", "invoice"], "B": ["refund", null, "billing", null, null, "invoice"]}, "penalties": [0, 1, 2, 3]}, "key": null},
  {"name": "twelve questions where B answers nine, the most it can", "base": null, "input": {"gold": ["refund", "login", "billing", "shipping", "chargeback", "invoice", "refund", "login", "billing", "shipping", "chargeback", "invoice"], "models": {"A": ["refund", "login", "billing", "unsure", "chargeback", "invoice", "refund", "login", "unsure", "shipping", "chargeback", "invoice"], "B": [null, "login", "billing", null, "chargeback", "invoice", "refund", "login", null, "shipping", "chargeback", "invoice"]}, "penalties": [0, 1, 2, 3]}, "key": null},
  {"name": "seven questions", "base": null, "input": {"gold": ["refund", "login", "billing", "shipping", "chargeback", "invoice", "refund"], "models": {"A": ["refund", "login", "unsure", "shipping", "chargeback", "unsure", "refund"], "B": [null, "login", null, "shipping", "chargeback", null, "refund"]}, "penalties": [0, 1, 2, 3]}, "key": null},
  {"name": "one question", "base": null, "input": {"gold": ["refund"], "models": {"A": ["login"], "B": [null]}, "penalties": [0, 1, 2, 3]}, "key": "A wrong"},
  {"name": "a right answer of null", "base": "lesson", "changes": [[["gold", 3], null]], "key": "label"},
  {"name": "a right answer of 7", "base": "lesson", "changes": [[["gold", 0], 7]], "key": "label"},
  {"name": "a right answer as a list", "base": "lesson", "changes": [[["gold", 11], ["login"]]], "key": "label"},
  {"name": "a right answer of true", "base": "lesson", "changes": [[["gold", 5], true]], "key": "label"},
  {"name": "a right answer that is an empty text, which an empty answer gets right", "base": "lesson", "changes": [[["gold", 0], ""], [["models", "A", 0], ""], [["models", "B", 0], ""]], "key": null},
  {"name": "right answers beyond ASCII, which are never written", "base": "desk", "changes": [[["gold", 2], "imprimante étiquette"], [["models", "A", 2], "imprimante étiquette"]], "key": null},
  {"name": "a right answer of 200 characters, which is never written", "base": "lesson", "changes": [[["gold", 2], "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"]], "key": null},
  {"name": "a right answer in capitals, which neither model's answer matches", "base": "lesson", "changes": [[["gold", 0], "Refund"]], "key": "B wrong"},
  {"name": "a right answer with a space at its end, which no answer matches", "base": "lesson", "changes": [[["gold", 1], "login "]], "key": "B wrong"},
  {"name": "right answers of digits, as text", "base": "lesson", "changes": [[["gold", 1], "404"], [["models", "A", 1], "404"], [["models", "B", 1], "404"]], "key": null},
  {"name": "models without B", "base": "lesson", "changes": [[["models", "B"], "@gone@"]], "key": "models"},
  {"name": "a third model", "base": "lesson", "changes": [[["models", "C"], ["refund", "login", "billing", "refund", "shipping", "billing", "refund", "billing", "refund", "shipping", "refund", "login"]]], "key": "models"},
  {"name": "models as a list", "base": "lesson", "changes": [[["models"], [["refund", "login", "billing", "refund", "shipping", "billing", "refund", "billing", "refund", "shipping", "refund", "login"], ["refund", "login", null, "refund", "shipping", null, null, null, null, null, null, "login"]]]], "key": "models"},
  {"name": "models as null", "base": "lesson", "changes": [[["models"], null]], "key": "models"},
  {"name": "models named a and b", "base": "lesson", "changes": [[["models"], {"a": ["refund", "login", "billing", "refund", "shipping", "billing", "refund", "billing", "refund", "shipping", "refund", "login"], "b": ["refund", "login", null, "refund", "shipping", null, null, null, null, null, null, "login"]}]], "key": "models"},
  {"name": "A with eleven answers", "base": "lesson", "changes": [[["models", "A"], ["refund", "login", "billing", "refund", "shipping", "billing", "refund", "billing", "refund", "shipping", "refund"]]], "key": "A"},
  {"name": "A with thirteen answers", "base": "lesson", "changes": [[["models", "A"], ["refund", "login", "billing", "refund", "shipping", "billing", "refund", "billing", "refund", "shipping", "refund", "login", "refund"]]], "key": "A"},
  {"name": "A as a text", "base": "lesson", "changes": [[["models", "A"], "refund"]], "key": "A"},
  {"name": "A as null", "base": "lesson", "changes": [[["models", "A"], null]], "key": "A"},
  {"name": "A as an object", "base": "lesson", "changes": [[["models", "A"], {"0": "refund"}]], "key": "A"},
  {"name": "A says that it does not know", "base": "lesson", "changes": [[["models", "A", 2], null]], "key": "A answer"},
  {"name": "an answer of A that is a number", "base": "lesson", "changes": [[["models", "A", 0], 1]], "key": "A answer"},
  {"name": "an answer of A as a list", "base": "lesson", "changes": [[["models", "A", 11], ["login"]]], "key": "A answer"},
  {"name": "an answer of A of false", "base": "lesson", "changes": [[["models", "A", 4], false]], "key": "A answer"},
  {"name": "B with eleven answers", "base": "lesson", "changes": [[["models", "B"], ["refund", "login", null, "refund", "shipping", null, null, null, null, null, null]]], "key": "B"},
  {"name": "B as an object", "base": "lesson", "changes": [[["models", "B"], {"0": "refund"}]], "key": "B"},
  {"name": "B as null", "base": "lesson", "changes": [[["models", "B"], null]], "key": "B"},
  {"name": "an answer of B that is 0", "base": "lesson", "changes": [[["models", "B", 2], 0]], "key": "B answer"},
  {"name": "an answer of B of false", "base": "lesson", "changes": [[["models", "B", 2], false]], "key": "B answer"},
  {"name": "an answer of B that is a list holding null", "base": "lesson", "changes": [[["models", "B", 2], [null]]], "key": "B answer"},
  {"name": "an answer of B that is an object", "base": "lesson", "changes": [[["models", "B", 0], {"answer": "refund"}]], "key": "B answer"},
  {"name": "penalties of 0, 1 and 2", "base": "lesson", "changes": [[["penalties"], [0, 1, 2]]], "key": "penalties"},
  {"name": "penalties of 1 and 3 alone", "base": "lesson", "changes": [[["penalties"], [1, 3]]], "key": "penalties"},
  {"name": "penalties up to 4", "base": "lesson", "changes": [[["penalties"], [0, 1, 2, 3, 4]]], "key": "penalties"},
  {"name": "penalties out of order", "base": "lesson", "changes": [[["penalties"], [0, 1, 3, 2]]], "key": "penalties"},
  {"name": "penalties as texts", "base": "lesson", "changes": [[["penalties"], ["0", "1", "2", "3"]]], "key": "penalties"},
  {"name": "a penalty of true, which Python counts as 1", "base": "lesson", "changes": [[["penalties"], [0, true, 2, 3]]], "key": "penalties"},
  {"name": "a penalty of a half", "base": "lesson", "changes": [[["penalties"], [0, 0.5, 2, 3]]], "key": "penalties"},
  {"name": "penalties as null", "base": "lesson", "changes": [[["penalties"], null]], "key": "penalties"},
  {"name": "no penalties", "base": "lesson", "changes": [[["penalties"], []]], "key": "penalties"},
  {"name": "a penalty of 3.0, which JSON reads as 3", "base": "lesson", "changes": [[["penalties"], [0, 1, 2, 3.0]]], "key": null},
  {"name": "a penalty of -0.0, which is 0 in both languages", "base": "lesson", "changes": [[["penalties"], [-0.0, 1, 2, 3]]], "key": null},
  {"name": "A with two wrong answers, the fewest there are", "base": "lesson", "changes": [[["models", "A", 5], "login"]], "key": null},
  {"name": "A with one wrong answer", "base": "lesson", "changes": [[["models", "A", 5], "login"], [["models", "A", 6], "chargeback"]], "key": "A wrong"},
  {"name": "A with no wrong answer", "base": "lesson", "changes": [[["models", "A"], ["refund", "login", "billing", "refund", "shipping", "login", "chargeback", "billing", "refund", "shipping", "chargeback", "login"]]], "key": "A wrong"},
  {"name": "A wrong on every question", "base": "lesson", "changes": [[["models", "A"], ["unsure", "unsure", "unsure", "unsure", "unsure", "unsure", "unsure", "unsure", "unsure", "unsure", "unsure", "unsure"]]], "key": "of all"},
  {"name": "the help desk with A wrong on one question only", "base": "desk", "changes": [[["models", "A", 3], "access"]], "key": "A wrong"},
  {"name": "four right answers of A and eight wrong, the fewest right there are", "base": null, "input": {"gold": ["refund", "login", "billing", "shipping", "chargeback", "invoice", "refund", "login", "billing", "shipping", "chargeback", "invoice"], "models": {"A": ["refund", "unsure", "unsure", "shipping", "unsure", "unsure", "refund", "unsure", "unsure", "shipping", "unsure", "unsure"], "B": ["refund", null, null, null, null, null, "refund", null, null, "shipping", null, null]}, "penalties": [0, 1, 2, 3]}, "key": null},
  {"name": "one point for A at a penalty of 1, written in the singular", "base": null, "input": {"gold": ["refund", "login", "billing", "shipping", "chargeback", "invoice", "refund", "login", "billing", "shipping", "chargeback"], "models": {"A": ["refund", "unsure", "billing", "unsure", "chargeback", "unsure", "refund", "unsure", "billing", "unsure", "chargeback"], "B": ["refund", null, null, null, "chargeback", null, "refund", null, "billing", null, null]}, "penalties": [0, 1, 2, 3]}, "key": null},
  {"name": "minus one point for A at a penalty of 1", "base": null, "input": {"gold": ["refund", "login", "billing", "shipping", "chargeback", "invoice", "refund", "login", "billing", "shipping", "chargeback"], "models": {"A": ["unsure", "login", "unsure", "shipping", "unsure", "invoice", "unsure", "login", "unsure", "shipping", "unsure"], "B": [null, "login", null, "shipping", null, "invoice", null, "login", null, null, null]}, "penalties": [0, 1, 2, 3]}, "key": null},
  {"name": "no points for A at a penalty of 1", "base": null, "input": {"gold": ["refund", "login", "billing", "shipping", "chargeback", "invoice", "refund", "login", "billing", "shipping"], "models": {"A": ["unsure", "login", "unsure", "shipping", "unsure", "invoice", "unsure", "login", "unsure", "shipping"], "B": [null, "login", null, "shipping", null, "invoice", null, "login", null, null]}, "penalties": [0, 1, 2, 3]}, "key": null},
  {"name": "B answers one question wrongly", "base": "lesson", "changes": [[["models", "B", 0], "login"]], "key": "B wrong"},
  {"name": "B answers wrongly where it was silent", "base": "lesson", "changes": [[["models", "B", 2], "refund"]], "key": "B wrong"},
  {"name": "B wrong on the last question", "base": "lesson", "changes": [[["models", "B", 11], "refund"]], "key": "B wrong"},
  {"name": "an answer of B that is the text null, which is an answer and a wrong one", "base": "lesson", "changes": [[["models", "B", 2], "null"]], "key": "B wrong"},
  {"name": "an answer of B that is an empty text, a wrong one", "base": "lesson", "changes": [[["models", "B", 2], ""]], "key": "B wrong"},
  {"name": "B answers two questions", "base": "lesson", "changes": [[["models", "B", 0], null], [["models", "B", 1], null], [["models", "B", 3], null]], "key": "B answered"},
  {"name": "B answers one question", "base": "lesson", "changes": [[["models", "B"], [null, null, null, null, null, null, null, null, null, null, null, "login"]]], "key": "B answered"},
  {"name": "B answers nothing", "base": "lesson", "changes": [[["models", "B"], [null, null, null, null, null, null, null, null, null, null, null, null]]], "key": "B answered"},
  {"name": "B answers three questions, the fewest there are", "base": "lesson", "changes": [[["models", "B", 0], null], [["models", "B", 1], null]], "key": null},
  {"name": "the help desk with B answering a question A gets wrong as well", "base": "desk", "changes": [[["models", "B", 7], "access"]], "key": null},
  {"name": "the bank with B silent on one more question", "base": "bank", "changes": [[["models", "B", 0], null]], "key": null},
  {"name": "the open questions of B first", "base": "lesson", "changes": [[["models", "B"], [null, null, null, null, null, null, null, "billing", "refund", "shipping", "chargeback", "login"]]], "key": null},
  {"name": "B leaves one question open", "base": "lesson", "changes": [[["models", "B"], ["refund", "login", "billing", "refund", "shipping", "login", "chargeback", "billing", "refund", "shipping", "chargeback", null]]], "key": "B open"},
  {"name": "B leaves no question open", "base": "lesson", "changes": [[["models", "B"], ["refund", "login", "billing", "refund", "shipping", "login", "chargeback", "billing", "refund", "shipping", "chargeback", "login"]]], "key": "B open"},
  {"name": "B leaves two questions open, and answers more correctly than A", "base": "lesson", "changes": [[["models", "B"], ["refund", "login", "billing", "refund", "shipping", "login", "chargeback", "billing", "refund", "shipping", null, null]]], "key": "of all"},
  {"name": "B answers as many correctly as A", "base": "lesson", "changes": [[["models", "B", 2], "billing"], [["models", "B", 7], "billing"], [["models", "B", 8], "refund"], [["models", "B", 9], "shipping"]], "key": "of all"},
  {"name": "B answers one fewer correctly than A", "base": "lesson", "changes": [[["models", "B", 2], "billing"], [["models", "B", 7], "billing"], [["models", "B", 8], "refund"]], "key": null},
  {"name": "the bank with B answering every question A gets right", "base": "bank", "changes": [[["models", "B", 6], "statement"]], "key": "of all"},
  {"name": "six questions where B answers as many correctly as A", "base": null, "input": {"gold": ["refund", "login", "billing", "shipping", "chargeback", "invoice"], "models": {"A": ["refund", "unsure", "billing", "shipping", "unsure", "invoice"], "B": ["refund", null, "billing", "shipping", null, "invoice"]}, "penalties": [0, 1, 2, 3]}, "key": "of all"},
  {"name": "eight questions where A is right on five, 62.5%", "base": null, "input": {"gold": ["refund", "login", "billing", "shipping", "chargeback", "invoice", "refund", "login"], "models": {"A": ["refund", "unsure", "billing", "unsure", "chargeback", "invoice", "unsure", "login"], "B": ["refund", null, "billing", null, "chargeback", null, null, "login"]}, "penalties": [0, 1, 2, 3]}, "key": "percent"},
  {"name": "eight questions where B answers three, 37.5%", "base": null, "input": {"gold": ["refund", "login", "billing", "shipping", "chargeback", "invoice", "refund", "login"], "models": {"A": ["refund", "login", "unsure", "shipping", "chargeback", "unsure", "refund", "login"], "B": [null, "login", null, "shipping", null, null, "refund", null]}, "penalties": [0, 1, 2, 3]}, "key": "percent"},
  {"name": "eight questions where A is right on five and B answers three, A first", "base": null, "input": {"gold": ["refund", "login", "billing", "shipping", "chargeback", "invoice", "refund", "login"], "models": {"A": ["refund", "unsure", "billing", "unsure", "chargeback", "invoice", "unsure", "login"], "B": ["refund", null, null, null, "chargeback", null, null, "login"]}, "penalties": [0, 1, 2, 3]}, "key": "percent"},
  {"name": "eight questions with whole percents, 75% and 50%", "base": null, "input": {"gold": ["refund", "login", "billing", "shipping", "chargeback", "invoice", "refund", "login"], "models": {"A": ["refund", "login", "unsure", "shipping", "chargeback", "unsure", "refund", "login"], "B": [null, "login", null, "shipping", "chargeback", null, "refund", null]}, "penalties": [0, 1, 2, 3]}, "key": null},
  {"name": "eight questions where A is right on five and B answers as many, the comparison first", "base": null, "input": {"gold": ["refund", "login", "billing", "shipping", "chargeback", "invoice", "refund", "login"], "models": {"A": ["refund", "unsure", "billing", "unsure", "chargeback", "invoice", "unsure", "login"], "B": ["refund", null, "billing", null, "chargeback", "invoice", null, "login"]}, "penalties": [0, 1, 2, 3]}, "key": "of all"},
  {"name": "a further field and thirteen questions, the field first", "base": "lesson", "changes": [[["note"], 1], [["gold"], ["refund", "login", "billing", "refund", "shipping", "login", "chargeback", "billing", "refund", "shipping", "chargeback", "login", "refund"]]], "key": "fields"},
  {"name": "thirteen questions and a right answer of null, the count first", "base": "lesson", "changes": [[["gold"], ["refund", "login", "billing", "refund", "shipping", "login", "chargeback", "billing", "refund", "shipping", "chargeback", "login", null]]], "key": "gold"},
  {"name": "a right answer of null and models without B, the label first", "base": "lesson", "changes": [[["gold", 0], null], [["models", "B"], "@gone@"]], "key": "label"},
  {"name": "a third model and A with eleven answers, the models first", "base": "lesson", "changes": [[["models", "C"], ["refund", "login", "billing", "refund", "shipping", "billing", "refund", "billing", "refund", "shipping", "refund", "login"]], [["models", "A"], ["refund", "login", "billing", "refund", "shipping", "billing", "refund", "billing", "refund", "shipping", "refund"]]], "key": "models"},
  {"name": "A with eleven answers and an answer of B that is 0, A first", "base": "lesson", "changes": [[["models", "A"], ["refund", "login", "billing", "refund", "shipping", "billing", "refund", "billing", "refund", "shipping", "refund"]], [["models", "B", 2], 0]], "key": "A"},
  {"name": "A silent on a question and B with eleven answers, A first", "base": "lesson", "changes": [[["models", "A", 2], null], [["models", "B"], ["refund", "login", null, "refund", "shipping", null, null, null, null, null, null]]], "key": "A answer"},
  {"name": "B with eleven answers and penalties of 0, 1 and 2, B first", "base": "lesson", "changes": [[["models", "B"], ["refund", "login", null, "refund", "shipping", null, null, null, null, null, null]], [["penalties"], [0, 1, 2]]], "key": "B"},
  {"name": "an answer of B that is 0 and no penalties, the answer first", "base": "lesson", "changes": [[["models", "B", 2], 0], [["penalties"], []]], "key": "B answer"},
  {"name": "penalties of 0, 1 and 2 and A with one wrong answer, the penalties first", "base": "lesson", "changes": [[["penalties"], [0, 1, 2]], [["models", "A", 5], "login"], [["models", "A", 6], "chargeback"]], "key": "penalties"},
  {"name": "A with one wrong answer and B wrong, A first", "base": "lesson", "changes": [[["models", "A", 5], "login"], [["models", "A", 6], "chargeback"], [["models", "B", 0], "login"]], "key": "A wrong"},
  {"name": "B wrong and answering two questions, the wrong answer first", "base": "lesson", "changes": [[["models", "B", 0], "login"], [["models", "B", 1], null], [["models", "B", 3], null], [["models", "B", 4], null]], "key": "B wrong"},
  {"name": "three questions where B answers two and leaves one open, its count first", "base": null, "input": {"gold": ["refund", "login", "billing"], "models": {"A": ["login", "refund", "billing"], "B": ["refund", "login", null]}, "penalties": [0, 1, 2, 3]}, "key": "B answered"},
  {"name": "B leaving one question open and an answer of B that is wrong, the wrong answer first", "base": "lesson", "changes": [[["models", "B"], ["refund", "login", "billing", "refund", "shipping", "login", "chargeback", "billing", "refund", "shipping", "refund", null]]], "key": "B wrong"}
]""")


def input_of(case):
    """The input of an edge case: its base with its changes made, or its whole input."""
    if case["base"] is None:
        return copy.deepcopy(case["input"])
    lesson = json.loads((FIXTURES / "answers.json").read_text(encoding="utf-8"))
    desk, bank = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    data = copy.deepcopy({"lesson": lesson, "desk": desk, "bank": bank}[case["base"]])
    for path, value in case["changes"]:
        holder = data
        for part in path[:-1]:
            holder = holder[part]
        if value == GONE:
            del holder[path[-1]]
        else:
            holder[path[-1]] = copy.deepcopy(value)
    return data


def limit_cases():
    """Each edge input with its name and the limits it is refused at: the first it breaks, or none."""
    return [(case["name"], input_of(case), [case["key"]] if case["key"] else []) for case in LIMIT_CASES]


class AnimationFixtures(unittest.TestCase):
    def test_answers_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "answers.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"gold": GOLD, "models": {"A": MODEL_A, "B": MODEL_B}, "penalties": [0, 1, 2, 3]})
        self.assertIn(None, data["models"]["B"], "a silence is null in the file, as it is None in Python")

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


PUBLISHED_CAPTIONS = [
    "12 questions, and what model A did with each of them: 9 answers are right, and 3 are wrong.",
    "Model B may say that it does not know. It answers 5 questions, all of them correctly, and leaves 7 open.",
    "As shipped, the score is the correct answers divided by the questions that were answered: 75% for A, and 100% for B.",
    "That number does not see the 7 open questions. B is ahead with 100%, having answered 42% of the questions.",
    "So report three rates. Coverage: 100% for A and 42% for B. Accuracy when answering: 75% and 100%. Correct of all: 75% and 42%.",
    "Of all 12 questions, A answers 9 correctly, and B answers 5.",
    "A gives 3 wrong answers, and B leaves 7 questions open. Which of the two is worse depends on what a wrong answer costs.",
    "Practice variation: a point for a correct answer, and a penalty for a wrong one. With a penalty of 1, A has 6 points and B has 5. With 3, A has 0, and B still 5.",
]


def whole_percent(count, of):
    """A rate as a whole percent, by integer arithmetic: the nearest whole percent to count in of, which the limits keep
    from lying halfway between two."""
    return f"{(200 * count + of) // (2 * of)}%"


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further inputs, and turns away any input it could not draw truthfully.
    These pin both further inputs to the lesson's functions, and the limits to their edges."""

    def claims_hold(self, data, trace, what):
        """What the captions say of an input, checked another way: every count taken by itself over the questions
        (lesson_support.py), and the rates as whole percents by integer arithmetic. A answers every question and gets
        two or more wrong; B answers three or more, all correctly, and leaves two or more open; as shipped B is ahead;
        of all the questions A answers more correctly; which of the two is worse depends on what a wrong answer costs;
        and the points of B do not change with the penalty."""
        gold, models = data["gold"], data["models"]
        questions = len(gold)
        a, b = counted(models["A"], gold), counted(models["B"], gold)
        self.assertEqual(trace["questions"], questions, what)
        for name in MODELS:
            self.assertEqual(trace["outcomes"][name], ["open" if answer is None else ("correct" if answer == right else "wrong") for answer, right in zip(models[name], gold)], f"{what}: {name}")
            count = counted(models[name], gold)
            self.assertEqual(trace["models"][name], {**count, "shipped": whole_percent(count["correct"], count["answered"]), "coverage": whole_percent(count["answered"], questions),
                                                     "whenAnswering": whole_percent(count["correct"], count["answered"]), "ofAll": whole_percent(count["correct"], questions)}, f"{what}: {name}")
        self.assertEqual(trace["practice"], [{"penalty": penalty, "A": a["correct"] - penalty * a["wrong"], "B": b["correct"] - penalty * b["wrong"]} for penalty in PENALTIES], what)
        self.assertTrue(all(isinstance(answer, str) for answer in models["A"]) and a["answered"] == questions and a["abstained"] == 0, f"{what}: A answers every question")
        self.assertGreaterEqual(a["wrong"], 2, f"{what}: A gets two or more wrong")
        self.assertTrue(b["wrong"] == 0 and b["answered"] >= 3 and b["abstained"] >= 2, f"{what}: B answers three or more, all correctly, and leaves two or more open")
        self.assertTrue(accuracy_shipped(models["B"], gold) == 1 > accuracy_shipped(models["A"], gold), f"{what}: as shipped, B is ahead")
        self.assertGreater(a["correct"], b["correct"], f"{what}: of all the questions, A answers more correctly")
        level = (a["correct"] - b["correct"]) / a["wrong"]
        points = practice_answer.utility
        self.assertTrue(points(models["A"], gold, 0) > points(models["B"], gold, 0) and points(models["A"], gold, level + 1) < points(models["B"], gold, level + 1), f"{what}: which is worse depends on the cost")
        self.assertEqual(points(models["B"], gold, 1), points(models["B"], gold, 3), f"{what}: the points of B do not change with the penalty")

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further inputs (alternate-inputs.json): an IT help desk's ten
        questions, each to be sent to a queue, where model A answers all ten and gets questions 4 and 8 wrong, and model
        B answers questions 1, 4, 5 and 10, all correctly, and leaves six open, so that as shipped B is ahead with 100%
        against 80% while of all the questions it answers 4 correctly and A 8; and a bank's eleven chat questions,
        where A gets four wrong and B answers six and leaves five open, and B has more points already at a penalty of 1.
        Each trace (alternate-traces.json) is what the real functions give with the answers, and the captions say what
        was found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = json.loads((FIXTURES / "answers.json").read_text(encoding="utf-8"))
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own answers are traced as before")
        for data, trace, what in zip([own, *inputs], [derive_trace(), *traces], ["the lesson", "the IT help desk", "the bank"]):
            self.assertEqual((sorted(data), sorted(data["models"]), data["penalties"]), (["gold", "models", "penalties"], ["A", "B"], [0, 1, 2, 3]), what)
            self.assertEqual(limits_broken(data), [], what)
            self.claims_hold(data, trace, what)
            for answers in data["models"].values():
                result = scored(answers, data["gold"])
                self.assertEqual({key: result[key] for key in ("answered", "correct", "wrong", "abstained")}, counted(answers, data["gold"]), what)
                self.assertEqual(accuracy_shipped(answers, data["gold"]), result["when_answering"], f"{what}: what shipped is the accuracy when answering")
                self.assertEqual(practice_answer.scored(answers, data["gold"]), result, what)
        self.assertEqual([(trace["questions"], "".join(result[0] for result in trace["outcomes"]["A"]), "".join(result[0] for result in trace["outcomes"]["B"]),
                           [" ".join(str(value) for value in trace["models"][name].values()) for name in MODELS], [f"{row['penalty']}: {row['A']} {row['B']}" for row in trace["practice"]])
                          for trace in [derive_trace(), *traces]], [
            (12, "cccccwwcccwc", "ccoccooooooc", ["12 9 3 0 75% 100% 75% 75%", "5 5 0 7 100% 42% 100% 42%"], ["0: 9 5", "1: 6 5", "2: 3 5", "3: 0 5"]),
            (10, "cccwcccwcc", "cooccooooc", ["10 8 2 0 80% 100% 80% 80%", "4 4 0 6 100% 40% 100% 40%"], ["0: 8 4", "1: 6 4", "2: 4 4", "3: 2 4"]),
            (11, "ccwccwcwcwc", "ccoccooococ", ["11 7 4 0 64% 100% 64% 64%", "6 6 0 5 100% 55% 100% 55%"], ["0: 7 6", "1: 3 6", "2: -1 6", "3: -5 6"])])
        self.assertEqual([caption for _, _, caption in captions_of(derive_trace())], PUBLISHED_CAPTIONS, "the lesson's own captions are as before")
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        for trace in traces:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, PACE)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. Every limit refuses an input first."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (104, 104))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 20)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS), "every limit refuses an input first")
        # Where the two languages part, the limits refuse the input in both. True is the number 1 in Python and no
        # number in JavaScript, and it is no text in either; JSON's 3.0 is a float in Python and the whole number 3 in
        # JavaScript, and -0.0 is 0 in both; and a rate halfway between two whole percents is written to the even one by
        # Python and up by JavaScript, which writes 63% and 13% where Python writes 62% and 12%, so every such rate is
        # refused, also one that the two write alike.
        by_name = {name: data for name, data, _ in cases}
        self.assertEqual((True == 1, 3.0 == 3, -0.0 == 0, f"{5 / 8:.0%}", f"{1 / 8:.0%}", f"{3 / 8:.0%}"), (True, True, True, "62%", "12%", "38%"))
        for name, key in (("a penalty of true, which Python counts as 1", "penalties"), ("a penalty of 3.0, which JSON reads as 3", None),
                          ("a penalty of -0.0, which is 0 in both languages", None), ("a right answer of true", "label"), ("an answer of A of false", "A answer"),
                          ("an answer of B of false", "B answer"), ("an answer of B that is 0", "B answer"),
                          ("an answer of B that is the text null, which is an answer and a wrong one", "B wrong"),
                          ("eight questions where A is right on five, 62.5%", "percent"), ("eight questions where B answers three, 37.5%", "percent"),
                          ("eight questions with whole percents, 75% and 50%", None)):
            self.assertEqual(limits_broken(by_name[name]), [key] if key else [], name)
        # A row has room for 12 tiles: the twelfth runs from 660 to 704 px, and its ring to 707, before the count written
        # from 724; a thirteenth would run from 710 to 754, over it. The longest line drawn, the practice of a model A
        # with four right answers and eight wrong, has 113 characters and ends at 739.9 px, within 872.
        self.assertEqual((110 + (MOST_QUESTIONS - 1) * 50 + 44, 110 + (MOST_QUESTIONS - 1) * 50 + 22 + 24 + 1, 110 + MOST_QUESTIONS * 50, 110 + MOST_QUESTIONS * 50 + 44), (704, 707, 710, 754))
        longest = max(len(practice_line(derive_trace(data))) for data in drawn.values())
        fewest_right = practice_line(derive_trace(by_name["four right answers of A and eight wrong, the fewest right there are"]))
        self.assertEqual((longest, round(28 + longest * 6.3, 6), len(fewest_right)), (113, 739.9, 113))
        for name, data in drawn.items():
            with self.subTest(name):
                trace = derive_trace(data)
                self.claims_hold(data, trace, name)
                self.assertTrue(all(len(caption) / seconds <= PACE for _, seconds, caption in captions_of(trace)), name)

    def test_every_count_the_limits_allow_is_drawn_and_every_other_is_refused(self):
        """Every count of questions, right answers of A and answers of B, up to one question more than a row holds: the
        limits draw exactly those worked out here from the counts alone, 79 of them; the captions of each are read at
        60 characters a second at most, and none writes a practice line longer than 113 characters, which ends at
        739.9 px. The node suite holds the model to the same counts."""
        def halfway(count, of):
            return 200 * count % of == 0 and 100 * count % of != 0

        allowed = 0
        longest = 0
        for questions in range(1, MOST_QUESTIONS + 2):
            for right in range(questions + 1):
                for answered in range(questions + 1):
                    gold = [["refund", "login", "billing", "shipping"][place % 4] for place in range(questions)]
                    data = {"gold": gold, "models": {"A": ["unsure" if place < questions - right else label for place, label in enumerate(gold)],
                                                     "B": [label if place < answered else None for place, label in enumerate(gold)]}, "penalties": [0, 1, 2, 3]}
                    allow = (questions <= 12 and questions - right >= 2 and answered >= 3 and questions - answered >= 2 and right > answered
                             and not halfway(right, questions) and not halfway(answered, questions))
                    with self.subTest(questions=questions, right=right, answered=answered):
                        self.assertEqual(limits_broken(data) == [], allow)
                        if allow:
                            allowed += 1
                            trace = derive_trace(data)
                            self.claims_hold(data, trace, f"{questions} questions")
                            self.assertTrue(all(len(caption) / seconds <= PACE for _, seconds, caption in captions_of(trace)))
                            longest = max(longest, len(practice_line(trace)))
        self.assertEqual((allowed, longest), (79, 113))


if __name__ == "__main__":
    unittest.main()
