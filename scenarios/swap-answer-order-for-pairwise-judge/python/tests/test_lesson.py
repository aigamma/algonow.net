"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every tally is compared with
an independent count that sorts the questions into four kinds by their two
verdicts (lesson_support.py). The seeded property checks and the measurement
of what shipped live beside this file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, counted, expected, kinds, run_alone, run_source_alone
from judge_orders import practice_answer
from judge_orders.solution import VERDICTS, both_orders, first_picks, one_order, pick

STEADY = [("s1", "first", "second"), ("s2", "second", "first"), ("s3", "first", "second")]       # a judge that never changes its mind
POSITION = [("p1", "first", "first"), ("p2", "first", "first")]                                 # a judge that only reads the first answer


def tally(counter):
    return (counter["A"], counter["B"], counter["tie"])


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_questions_judged_in_both_orders(self):
        self.assertEqual([question for question, _, _ in VERDICTS], [f"q{number:02d}" for number in range(1, 13)])
        self.assertTrue(all(verdict in ("first", "second") for _, a_first, b_first in VERDICTS for verdict in (a_first, b_first)))
        self.assertEqual(kinds(VERDICTS), {"A twice": 4, "B twice": 3, "first twice": 5})

    def test_pick_turns_a_position_into_the_prompt_shown_there(self):
        self.assertEqual([pick("AB", "first"), pick("AB", "second"), pick("BA", "first"), pick("BA", "second")], ["A", "B", "B", "A"])

    def test_a_verdict_that_is_neither_first_nor_second_is_refused(self):
        for verdict in ("tie", "First", "", "A", None, 1):
            with self.assertRaises(ValueError) as caught:
                pick("AB", verdict)
            self.assertEqual(str(caught.exception), f"a verdict is first or second, not {verdict!r}")
        bad = VERDICTS[:3] + [("q99", "first", "neither")]
        for count in (both_orders, first_picks, lambda verdicts: one_order(verdicts, "BA"), practice_answer.half_points):
            with self.assertRaises(ValueError):
                count(bad)

    def test_what_shipped_counts_one_pass_and_gives_a_nine_to_three(self):
        shipped = one_order(VERDICTS, "AB")
        self.assertEqual(tally(shipped), (9, 3, 0))
        self.assertEqual((shipped["A"], shipped["B"]), counted(VERDICTS)["a_first_pass"])

    def test_both_orders_give_four_to_three_and_five_ties(self):
        fair = both_orders(VERDICTS)
        self.assertEqual(tally(fair), (4, 3, 5))
        self.assertEqual(tally(fair), counted(VERDICTS)["both"])
        self.assertEqual(sum(fair.values()), len(VERDICTS), "every question is a win for one prompt or a tie")

    def test_the_other_order_alone_gives_the_other_winner(self):
        turned = one_order(VERDICTS, "BA")
        self.assertEqual(tally(turned), (4, 8, 0))
        self.assertEqual((turned["A"], turned["B"]), counted(VERDICTS)["b_first_pass"])

    def test_the_judge_chose_the_first_answer_in_seventeen_of_twenty_four_judgments(self):
        self.assertEqual(first_picks(VERDICTS), 17)
        self.assertEqual(first_picks(VERDICTS), counted(VERDICTS)["first"])
        self.assertEqual(f"{17 / 24:.1%}", "70.8%")
        self.assertEqual((first_picks(STEADY), first_picks(POSITION), first_picks([("x", "second", "second")]), first_picks([])), (3, 4, 0, 0))

    def test_a_judge_that_never_changes_its_mind_gives_the_same_count_either_way(self):
        self.assertEqual(tally(both_orders(STEADY)), (2, 1, 0))
        self.assertEqual(tally(one_order(STEADY, "AB")), (2, 1, 0))
        self.assertEqual(tally(one_order(STEADY, "BA")), (2, 1, 0))

    def test_a_judge_that_only_reads_the_first_answer_decides_nothing(self):
        self.assertEqual(tally(one_order(POSITION, "AB")), (2, 0, 0), "one pass calls it a clean sweep for A")
        self.assertEqual(tally(one_order(POSITION, "BA")), (0, 2, 0), "and the other pass a clean sweep for B")
        self.assertEqual(tally(both_orders(POSITION)), (0, 0, 2))

    def test_a_counter_reads_zero_for_an_outcome_that_never_happened(self):
        fair = both_orders([("x", "first", "second")])
        self.assertEqual((fair["A"], fair["B"], fair["tie"]), (1, 0, 0))
        self.assertEqual(list(fair), ["A"], "reading a missing key does not add it")
        self.assertEqual(tally(both_orders([])), (0, 0, 0))

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(VERDICTS)
        one_order(VERDICTS, "AB")
        both_orders(VERDICTS)
        first_picks(VERDICTS)
        practice_answer.half_points(VERDICTS)
        self.assertEqual(VERDICTS, before)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its half_points replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def half_points(verdicts):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: every question is worth one point in all, so 12 questions give 12 points; got 24.0\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_reads_both_passes_as_if_a_came_first(self):
        same_order = '''def half_points(verdicts):
    points = {"A": 0.0, "B": 0.0}
    for question, a_first, b_first in verdicts:
        points[pick("AB", a_first)] += 0.5
        points[pick("AB", b_first)] += 0.5
    return points'''
        result = run_source_alone(self.edited_starter(same_order))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: A has 6.5 points and B has 5.5; got {'A': 8.5, 'B': 3.5}")
        self.assertEqual(result.stderr, "")

    def test_starter_check_catches_a_version_that_scores_one_pass_only(self):
        one_pass = '''def half_points(verdicts):
    points = {"A": 0.0, "B": 0.0}
    for question, a_first, b_first in verdicts:
        points[pick("AB", a_first)] += 0.5
    return points'''
        result = run_source_alone(self.edited_starter(one_pass))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: every question is worth one point in all, so 12 questions give 12 points; got 6.0")
        self.assertEqual(result.stderr, "")

    def test_a_version_built_from_the_two_passes_also_prints_the_expected_output(self):
        passes = '''def half_points(verdicts):
    with_a_first = one_order(verdicts, "AB")
    with_b_first = one_order(verdicts, "BA")
    points = {}
    for prompt in ("A", "B"):
        points[prompt] = (with_a_first[prompt] + with_b_first[prompt]) / 2
    return points'''
        result = run_source_alone(self.edited_starter(passes))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_half_a_point_for_each_judgment(self):
        points = practice_answer.half_points
        self.assertEqual(points(VERDICTS), {"A": 6.5, "B": 5.5})
        self.assertEqual(points([("x", "first", "first")]), {"A": 0.5, "B": 0.5}, "the judge picked the first answer twice")
        self.assertEqual(points([("x", "second", "second")]), {"A": 0.5, "B": 0.5})
        self.assertEqual(points([("x", "first", "second")]), {"A": 1.0, "B": 0.0}, "a question decided the same way twice is a whole point")
        self.assertEqual(points([]), {"A": 0.0, "B": 0.0})
        self.assertEqual(points(STEADY), {"A": 2.0, "B": 1.0})
        fair = both_orders(VERDICTS)
        self.assertEqual(points(VERDICTS), {"A": fair["A"] + fair["tie"] / 2, "B": fair["B"] + fair["tie"] / 2}, "the wins, and half of every tie")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "from collections import Counter"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def half_points"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        verdicts = "# Each question was judged twice:"
        self.assertEqual(segment(starter, verdicts, "def half_points"), segment(text, verdicts, "def first_picks"), "the practice runs on the same verdicts, pick, and counts")


def derive_trace():
    """Everything the animation needs, from the real functions: for every
    question the prompt picked in each pass and the outcome, the three
    tallies, the first picks, and the practice answer's points. The
    animation's JavaScript port must reproduce this exactly."""
    questions = []
    for question, a_first, b_first in VERDICTS:
        once, again = pick("AB", a_first), pick("BA", b_first)
        questions.append({"question": question, "aFirst": once, "bFirst": again, "outcome": once if once == again else "tie"})
    shipped, turned, fair = one_order(VERDICTS, "AB"), one_order(VERDICTS, "BA"), both_orders(VERDICTS)
    points = practice_answer.half_points(VERDICTS)
    return {
        "questions": questions,
        "shipped": {"A": shipped["A"], "B": shipped["B"]},
        "turned": {"A": turned["A"], "B": turned["B"]},
        "both": {"A": fair["A"], "B": fair["B"], "tie": fair["tie"]},
        "first": {"picks": first_picks(VERDICTS), "judgments": 2 * len(VERDICTS), "percent": f"{100 * first_picks(VERDICTS) / (2 * len(VERDICTS)):.1f}"},
        "practice": {"A": f"{points['A']:.1f}", "B": f"{points['B']:.1f}"},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on verdicts.json and replays
    expected-trace.json; both are pinned to the lesson files here, so the
    picture cannot drift."""

    def test_verdicts_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "verdicts.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"verdicts": [list(row) for row in VERDICTS]})

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual([entry["outcome"] for entry in trace["questions"]], ["A", "tie", "B", "A", "tie", "tie", "B", "A", "tie", "B", "A", "tie"])
        self.assertEqual((trace["shipped"], trace["turned"], trace["both"]), ({"A": 9, "B": 3}, {"A": 4, "B": 8}, {"A": 4, "B": 3, "tie": 5}))
        self.assertEqual(trace["first"], {"picks": 17, "judgments": 24, "percent": "70.8"})
        self.assertEqual(trace["practice"], {"A": "6.5", "B": "5.5"})


if __name__ == "__main__":
    unittest.main()
