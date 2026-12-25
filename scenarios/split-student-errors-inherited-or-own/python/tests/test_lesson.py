"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every outcome is compared
with an independent table that names it from three yes-or-no facts
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import itertools
import json
import random
import unittest
from collections import Counter

from lesson_support import FIXTURES, LABELS, PACKAGE, expected, named, run_alone, run_source_alone
from error_breakdown import practice_answer
from error_breakdown.solution import NOTES, ROWS, STUDENT, TEACHER, breakdown, outcome, share_right

LESSON = {"right": 13, "inherited": 3, "own": 2, "both wrong": 1, "fixed": 1}
BY_LABEL = {"access": {"inherited": 3, "right": 1, "both wrong": 1}, "billing": {"right": 6, "fixed": 1, "own": 1}, "bug": {"right": 6, "own": 1}}


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twenty_tickets_with_a_label_and_two_answers(self):
        self.assertEqual(len(ROWS), 20)
        self.assertTrue(all(len(row) == 3 and set(row) <= set(LABELS) for row in ROWS))
        self.assertEqual(Counter(label for label, _, _ in ROWS), {"billing": 8, "bug": 7, "access": 5})
        self.assertEqual((TEACHER, STUDENT), (1, 2))
        self.assertEqual(list(NOTES), ["right", "inherited", "own", "both wrong", "fixed"])

    def test_the_five_outcomes_of_a_ticket(self):
        self.assertEqual(outcome("access", "access", "access"), "right")
        self.assertEqual(outcome("access", "bug", "access"), "fixed")
        self.assertEqual(outcome("access", "access", "bug"), "own")
        self.assertEqual(outcome("access", "bug", "bug"), "inherited")
        self.assertEqual(outcome("access", "bug", "billing"), "both wrong")

    def test_every_combination_of_three_answers_gets_the_outcome_of_the_table(self):
        seen = set()
        for label, teacher, student in itertools.product(LABELS, repeat=3):
            self.assertEqual(outcome(label, teacher, student), named(label, teacher, student))
            seen.add(outcome(label, teacher, student))
        self.assertEqual(seen, set(NOTES), "all five outcomes can happen, and no sixth")

    def test_the_breakdown_of_the_lesson(self):
        counts = breakdown(ROWS)
        self.assertEqual(dict(counts), LESSON)
        self.assertEqual(sum(counts.values()), 20, "every ticket has exactly one outcome")
        self.assertEqual(counts, Counter(named(*row) for row in ROWS))

    def test_what_shipped_is_two_shares(self):
        self.assertEqual((share_right(ROWS, TEACHER), share_right(ROWS, STUDENT)), (0.75, 0.7))
        self.assertEqual(share_right(ROWS, 0), 1.0, "a label agrees with itself")
        self.assertEqual(share_right([("bug", "bug", "access")], TEACHER), 1.0)
        self.assertEqual(share_right([("bug", "bug", "access")], STUDENT), 0.0)

    def test_the_shares_follow_from_the_breakdown(self):
        counts, total = breakdown(ROWS), len(ROWS)
        self.assertEqual((counts["right"] + counts["own"]) / total, share_right(ROWS, TEACHER), "the teacher is right on the tickets that are right or the student's own error")
        self.assertEqual((counts["right"] + counts["fixed"]) / total, share_right(ROWS, STUDENT))
        agree = sum(1 for _, teacher, student in ROWS if teacher == student)
        self.assertEqual((counts["right"] + counts["inherited"], agree), (16, 16), "the two agree when both are right, or on an inherited error")
        self.assertEqual(counts["inherited"] + counts["own"] + counts["both wrong"], 6, "the student's errors")

    def test_no_tickets_cannot_be_scored_and_have_an_empty_breakdown(self):
        with self.assertRaises(ValueError) as caught:
            share_right([], TEACHER)
        self.assertEqual(str(caught.exception), "there are no tickets to score")
        self.assertEqual(breakdown([]), Counter())

    def test_an_outcome_that_never_happened_counts_as_zero(self):
        counts = breakdown([("bug", "bug", "bug")] * 4)
        self.assertEqual((counts["right"], counts["own"], counts["inherited"]), (4, 0, 0))
        self.assertEqual(list(counts), ["right"], "reading a missing outcome does not add it")

    def test_the_order_of_the_tickets_changes_nothing(self):
        rows = list(ROWS)
        random.Random(3).shuffle(rows)
        self.assertEqual(breakdown(rows), breakdown(ROWS))
        self.assertEqual(share_right(rows, STUDENT), share_right(ROWS, STUDENT))

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(ROWS)
        breakdown(ROWS)
        share_right(ROWS, TEACHER)
        practice_answer.breakdown_by_label(ROWS)
        self.assertEqual(ROWS, before)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its breakdown_by_label replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def breakdown_by_label(rows):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: every label needs a breakdown of its own, access, billing, bug; got all\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_sorts_by_the_answer_of_the_teacher(self):
        by_teacher = '''def breakdown_by_label(rows):
    by_label = {}
    for label, teacher, student in rows:
        by_label.setdefault(teacher, Counter())[outcome(label, teacher, student)] += 1
    return by_label'''
        result = run_source_alone(self.edited_starter(by_teacher))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: the five access tickets are 3 inherited, 1 right, and 1 both wrong; got {'right': 1}")
        self.assertEqual(result.stderr, "")

    def test_starter_check_catches_a_version_that_counts_only_the_errors(self):
        errors_only = '''def breakdown_by_label(rows):
    by_label = {}
    for label, teacher, student in rows:
        counts = by_label.setdefault(label, Counter())
        if student != label:
            counts[outcome(label, teacher, student)] += 1
    return by_label'''
        result = run_source_alone(self.edited_starter(errors_only))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: the five access tickets are 3 inherited, 1 right, and 1 both wrong; got {'inherited': 3, 'both wrong': 1}")
        self.assertEqual(result.stderr, "")

    def test_a_version_with_an_explicit_test_for_a_new_label_also_prints_the_expected_output(self):
        explicit = '''def breakdown_by_label(rows):
    by_label = {}
    for row in rows:
        if row[0] not in by_label:
            by_label[row[0]] = Counter()
        by_label[row[0]][outcome(row[0], row[1], row[2])] += 1
    return by_label'''
        result = run_source_alone(self.edited_starter(explicit))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_keeps_a_breakdown_for_each_label(self):
        by_label = practice_answer.breakdown_by_label(ROWS)
        self.assertEqual({label: dict(counts) for label, counts in by_label.items()}, BY_LABEL)
        self.assertEqual({label: sum(counts.values()) for label, counts in by_label.items()}, {"billing": 8, "bug": 7, "access": 5})
        together = Counter()
        for counts in by_label.values():
            together.update(counts)
        self.assertEqual(together, breakdown(ROWS), "the labels together are the breakdown of all the tickets")
        self.assertEqual(practice_answer.breakdown_by_label([]), {})
        self.assertEqual(practice_answer.breakdown_by_label([("bug", "bug", "access")]), {"bug": Counter({"own": 1})})

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "from collections import Counter"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def breakdown_by_label"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        rows = "# One row for each test ticket"
        self.assertEqual(segment(starter, rows, "def breakdown_by_label"), segment(text, rows, "def share_right"), "the practice runs on the same rows, with the same outcome and breakdown")


def derive_trace():
    """Everything the animation needs, from the real functions: every ticket
    with its three answers and its outcome, the two shares that shipped, the
    breakdown, the agreement, the errors, and the practice answer's
    breakdown for each label. The animation's JavaScript port must reproduce
    this exactly."""
    counts = breakdown(ROWS)
    total = len(ROWS)
    by_label = practice_answer.breakdown_by_label(ROWS)
    return {
        "tickets": [{"label": label, "teacher": teacher, "student": student, "outcome": outcome(label, teacher, student)} for label, teacher, student in ROWS],
        "shipped": {"teacher": f"{100 * share_right(ROWS, TEACHER):.0f}", "student": f"{100 * share_right(ROWS, STUDENT):.0f}",
                    "lost": f"{100 * (share_right(ROWS, TEACHER) - share_right(ROWS, STUDENT)):.0f}"},
        "counts": {name: counts[name] for name in NOTES},
        "notes": NOTES,
        "agree": counts["right"] + counts["inherited"], "agreePercent": f"{100 * (counts['right'] + counts['inherited']) / total:.0f}",
        "errors": counts["inherited"] + counts["own"] + counts["both wrong"],
        "copy": counts["right"] + counts["own"], "studentRight": counts["right"] + counts["fixed"],
        "practice": {label: {name: by_label[label][name] for name in NOTES if by_label[label][name]} for label in sorted(by_label)},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on rows.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift."""

    def test_rows_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "rows.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"rows": [list(row) for row in ROWS], "notes": NOTES})
        self.assertEqual(list(fixture["notes"]), list(NOTES), "the outcomes keep their order in the file")

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual(trace["counts"], LESSON)
        self.assertEqual(trace["shipped"], {"teacher": "75", "student": "70", "lost": "5"})
        self.assertEqual((trace["agree"], trace["agreePercent"], trace["errors"], trace["copy"], trace["studentRight"]), (16, "80", 6, 15, 14))
        self.assertEqual([index + 1 for index, ticket in enumerate(trace["tickets"]) if ticket["outcome"] == "inherited"], [3, 10, 17])
        self.assertEqual(trace["practice"], {"access": {"right": 1, "inherited": 3, "both wrong": 1}, "billing": {"right": 6, "own": 1, "fixed": 1}, "bug": {"right": 6, "own": 1}})


if __name__ == "__main__":
    unittest.main()
