"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: both losses are compared to
twelve decimal places with the same arithmetic over exact fractions
(lesson_support.py). The seeded property checks and the comparison of what
each loss prefers live beside this file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, exact_margin_errors, exact_margin_mse, exact_score_mse, expected, run_alone, run_source_alone
from margin_loss import practice_answer
from margin_loss.solution import STUDENT_A, STUDENT_B, TEACHER, margin_mse, pairs_in_order, score_mse


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_four_pairs_for_a_teacher_and_two_students(self):
        self.assertEqual((len(TEACHER), len(STUDENT_A), len(STUDENT_B)), (4, 4, 4))
        self.assertEqual([round(pos - neg, 2) for pos, neg in TEACHER], [0.6, 0.3, 0.6, 0.2])
        self.assertEqual([round(pos - neg, 2) for pos, neg in STUDENT_A], [0.6, 0.3, 0.6, 0.2])
        self.assertEqual([round(pos - neg, 2) for pos, neg in STUDENT_B], [0.0, 0.1, 0.2, 0.0])

    def test_the_loss_on_raw_scores(self):
        self.assertAlmostEqual(score_mse(TEACHER, STUDENT_A), 25.0, places=12)
        self.assertAlmostEqual(score_mse(TEACHER, STUDENT_B), 0.0375, places=12)
        for student in (STUDENT_A, STUDENT_B, TEACHER):
            self.assertAlmostEqual(score_mse(TEACHER, student), float(exact_score_mse(TEACHER, student)), places=12)
        self.assertEqual(score_mse(TEACHER, TEACHER), 0.0)
        self.assertAlmostEqual(score_mse([(1.0, 0.0)], [(0.0, 0.0)]), 0.5, places=12, msg="one score off by one, averaged over two scores")

    def test_the_loss_on_margins(self):
        self.assertLess(margin_mse(TEACHER, STUDENT_A), 1e-12)
        self.assertAlmostEqual(margin_mse(TEACHER, STUDENT_B), 0.15, places=12)
        for student in (STUDENT_A, STUDENT_B, TEACHER):
            self.assertAlmostEqual(margin_mse(TEACHER, student), float(exact_margin_mse(TEACHER, student)), places=12)
        self.assertEqual(margin_mse(TEACHER, TEACHER), 0.0)
        self.assertAlmostEqual(margin_mse([(1.0, 0.0)], [(0.0, 0.0)]), 1.0, places=12, msg="a margin of 0 against a margin of 1")

    def test_pairs_in_order_counts_strictly_higher_relevant_scores(self):
        self.assertEqual((pairs_in_order(TEACHER), pairs_in_order(STUDENT_A), pairs_in_order(STUDENT_B)), (4, 4, 2))
        self.assertEqual(pairs_in_order([(0.5, 0.5), (0.4, 0.6), (0.6, 0.4)]), 1, "a tie and a reversed pair do not count")
        self.assertEqual(pairs_in_order([]), 0)

    def test_invalid_inputs_are_rejected(self):
        for loss in (score_mse, margin_mse):
            with self.assertRaises(ValueError) as caught:
                loss([], [])
            self.assertEqual(str(caught.exception), "no pairs to score")
            with self.assertRaises(ValueError) as caught:
                loss(TEACHER, STUDENT_A[:3])
            self.assertIn("zip() argument 2 is shorter than argument 1", str(caught.exception))
            with self.assertRaises(ValueError):
                loss(TEACHER[:3], STUDENT_A)

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy((TEACHER, STUDENT_A, STUDENT_B))
        score_mse(TEACHER, STUDENT_A)
        margin_mse(TEACHER, STUDENT_B)
        pairs_in_order(STUDENT_B)
        self.assertEqual((TEACHER, STUDENT_A, STUDENT_B), before)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its worst_pair replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def worst_pair(teacher, student):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: for student b expected pair 1 with a squared difference of 0.36; got pair 1 with 0.0"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_always_names_the_first_pair(self):
        first = '''def worst_pair(teacher, student):
    largest = 0.0
    for (t_pos, t_neg), (s_pos, s_neg) in zip(teacher, student, strict=True):
        largest = max(largest, ((s_pos - s_neg) - (t_pos - t_neg)) ** 2)
    return 1, largest'''
        result = run_source_alone(self.edited_starter(first))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: with the pairs in reverse order the worst pair is the last one, pair 4; got pair 1")
        self.assertEqual(result.stderr, "")

    def test_a_version_with_a_list_and_max_also_prints_the_expected_output(self):
        listed = '''def worst_pair(teacher, student):
    errors = []
    for (t_pos, t_neg), (s_pos, s_neg) in zip(teacher, student, strict=True):
        errors.append(((s_pos - s_neg) - (t_pos - t_neg)) ** 2)
    index = errors.index(max(errors))
    return index + 1, errors[index]'''
        result = run_source_alone(self.edited_starter(listed))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_names_the_pair_with_the_largest_margin_error(self):
        number, error = practice_answer.worst_pair(TEACHER, STUDENT_B)
        self.assertEqual(number, 1)
        self.assertAlmostEqual(error, 0.36, places=12)
        self.assertEqual(practice_answer.worst_pair(TEACHER[::-1], STUDENT_B[::-1])[0], 4)
        self.assertEqual(practice_answer.worst_pair(TEACHER, TEACHER), (1, 0.0), "all equal: the earliest pair")
        self.assertEqual(practice_answer.worst_pair([(1.0, 0.0), (1.0, 0.0)], [(0.0, 0.0), (0.0, 0.0)]), (1, 1.0), "a tie keeps the earlier pair")
        errors = [float(error) for error in exact_margin_errors(TEACHER, STUDENT_B)]
        self.assertEqual([round(value, 4) for value in errors], [0.36, 0.04, 0.16, 0.04])
        with self.assertRaises(ValueError):
            practice_answer.worst_pair([], [])
        with self.assertRaises(ValueError):
            practice_answer.worst_pair(TEACHER, STUDENT_B[:2])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        self.assertEqual(segment(answer, "# One pair per query", "# --- answer begins ---"), segment(starter, "# One pair per query", "def worst_pair"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "# One pair per query", "def worst_pair"), segment(solution, "# One pair per query", "def pairs_in_order"),
                         "the practice runs on the same pairs with the same two losses")


def six(value):
    return round(float(value), 6)


def derive_trace():
    """Everything the animation needs, from the real functions: the four
    pairs of the teacher and of each student with their margins, both losses
    and the pairs in order for each student, and the practice answer's per-pair
    errors and worst pair for student b. Floats carry six decimals. The
    animation's JavaScript port must reproduce this exactly."""
    def side(scores):
        return {"pairs": [list(pair) for pair in scores], "margins": [six(pos - neg) for pos, neg in scores], "inOrder": pairs_in_order(scores)}

    number, error = practice_answer.worst_pair(TEACHER, STUDENT_B)
    return {
        "teacher": side(TEACHER),
        "a": {**side(STUDENT_A), "scoreMse": six(score_mse(TEACHER, STUDENT_A)), "marginMse": six(margin_mse(TEACHER, STUDENT_A))},
        "b": {**side(STUDENT_B), "scoreMse": six(score_mse(TEACHER, STUDENT_B)), "marginMse": six(margin_mse(TEACHER, STUDENT_B))},
        "practice": {"errors": [six(value) for value in exact_margin_errors(TEACHER, STUDENT_B)], "worst": number, "worstError": six(error)},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on pairs.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift."""

    def test_pairs_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "pairs.json").read_text(encoding="utf-8"))
        as_lists = lambda scores: [list(pair) for pair in scores]
        self.assertEqual(fixture, {"teacher": as_lists(TEACHER), "a": as_lists(STUDENT_A), "b": as_lists(STUDENT_B)})

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual(trace["teacher"]["margins"], [0.6, 0.3, 0.6, 0.2])
        self.assertEqual((trace["a"]["margins"], trace["a"]["scoreMse"], trace["a"]["marginMse"], trace["a"]["inOrder"]), ([0.6, 0.3, 0.6, 0.2], 25.0, 0.0, 4))
        self.assertEqual((trace["b"]["margins"], trace["b"]["scoreMse"], trace["b"]["marginMse"], trace["b"]["inOrder"]), ([0.0, 0.1, 0.2, 0.0], 0.0375, 0.15, 2))
        self.assertEqual(trace["practice"], {"errors": [0.36, 0.04, 0.16, 0.04], "worst": 1, "worstError": 0.36})


if __name__ == "__main__":
    unittest.main()
