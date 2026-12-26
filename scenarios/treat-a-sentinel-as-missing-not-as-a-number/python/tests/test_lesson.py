"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every mean is compared with
one made another way, as an exact fraction over a filtered list
(lesson_support.py). The measurement of what shipped on seeded ratings lives
beside this file in test_measurements.py."""
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, mean_another_way, run_alone, run_source_alone, shipped_another_way
from sentinel_missing import practice_answer, starter
from sentinel_missing.solution import KEEP, MISSING, RATINGS, clean, kept, mean_as_shipped, mean_of

ANSWERS = list(RATINGS)
LISTS = list(RATINGS.values())


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_six_answers_with_five_exported_ratings_each(self):
        self.assertEqual([ANSWERS, [len(ratings) for ratings in LISTS], MISSING, KEEP, sum(ratings.count(MISSING) for ratings in LISTS), [ratings.count(MISSING) for ratings in LISTS]],
                         [["refund steps", "reset a password", "change the plan", "export the data", "delete an account", "invoice by mail"], [5, 5, 5, 5, 5, 5], -1, 4.0, 12, [2, 0, 3, 1, 5, 1]])
        self.assertTrue(all(value == MISSING or 1 <= value <= 5 for ratings in LISTS for value in ratings), "every exported value is a rating of 1 to 5 stars, or the sentinel")
        self.assertEqual(max(len(answer) for answer in ANSWERS), 17)

    def test_none_is_tested_with_is_and_is_never_compared_with_a_number(self):
        with self.assertRaises(TypeError):
            None >= 4.0
        nothing = None
        self.assertEqual([nothing is None, nothing is not None and nothing >= 4.0, not [], not [0], sum([5, -1, 4, -1, 5]), sum([5, 4, 5]) / 3, True + True + False, str([5, -1]), 0 in {-1, 0}, 1 in {-1, 0}, 0 == -1],
                         [True, False, True, False, 12, 14 / 3, 2, "[5, -1]", True, False, False], "and stops at the first part that is false, so None is never compared; an empty list counts as false, and a list with a 0 in it does not")
        mean, count = (4.5, 2)
        self.assertEqual([mean, count, (14 / 3, 3) == (sum([5, 4, 5]) / 3, 3), f"{2.4:<6.2f}|", f"{-1.0:<6.2f}|", f"{'drop':<7}|", "no rating" if nothing is None else "a rating"],
                         [4.5, 2, True, "2.40  |", "-1.00 |", "drop   |", "no rating"], "a pair gives two names in one line")

    def test_what_shipped_counts_every_sentinel_as_a_rating(self):
        self.assertEqual([round(mean_as_shipped(ratings), 6) for ratings in LISTS], [2.4, 4.6, 1.2, 1.4, -1.0, 2.8])
        for ratings in LISTS + [[5, 5, 5, 5, -1], [-1], [1, 2]]:
            self.assertAlmostEqual(mean_as_shipped(ratings), float(shipped_another_way(ratings)), places=12)
        self.assertEqual([mean_as_shipped([5, 5, 5, 5, -1]), mean_as_shipped([-1, -1]), mean_as_shipped([3]), min(mean_as_shipped(ratings) for ratings in LISTS)], [3.8, -1.0, 3.0, -1.0],
                         "four ratings of 5 stars and one gap give 3.8, and a mean below 1 star is a mean that no rating could give")

    def test_clean_gives_none_for_the_sentinel_and_the_rating_as_it_is(self):
        self.assertEqual([clean(-1), clean(5), clean(1), clean(0), clean(-2), clean(4.5)], [None, 5, 1, 0, -2, 4.5], "only the sentinel becomes None: a 0 or a -2 is not known here and stays a number")
        self.assertTrue(clean(MISSING) is None)
        self.assertEqual([type(clean(5)), type(clean(4.5))], [int, float], "a rating comes back as it is: a whole number stays a whole number")

    def test_mean_of_is_the_mean_of_the_ratings_that_are_present_with_their_count(self):
        self.assertEqual([mean_of(ratings) for ratings in LISTS], [(14 / 3, 3), (4.6, 5), (4.5, 2), (2.0, 4), (None, 0), (3.75, 4)])
        self.assertEqual([mean_of([]), mean_of([-1]), mean_of([3]), mean_of([-1, 5, -1]), mean_of([5, -1, 4]) == mean_of([-1, 4, 5])], [(None, 0), (None, 0), (3.0, 1), (5.0, 1), True])
        for ratings in LISTS + [[], [-1], [3], [1, -1, 5, -1, -1, 2]]:
            mean, count = mean_of(ratings)
            other, other_count = mean_another_way(ratings)
            self.assertEqual([count, mean is None], [other_count, other is None], ratings)
            if mean is not None:
                self.assertAlmostEqual(mean, float(other), places=12)
                present = [value for value in ratings if value != MISSING]
                self.assertTrue(min(present) <= mean <= max(present), "a mean lies between the lowest and the highest rating that is present")

    def test_kept_is_false_for_no_mean_and_never_compares_none(self):
        self.assertEqual([kept(None), kept(4.0), kept(3.999), kept(5), kept(-1.0), kept(4.000001)], [False, True, False, True, False, True])
        self.assertTrue(kept(None) is False and kept(4.6) is True, "the result is True or False, and never None")

    def test_as_shipped_one_answer_is_kept_and_by_the_rule_three(self):
        shipped = [kept(mean_as_shipped(ratings)) for ratings in LISTS]
        ruled = [kept(mean_of(ratings)[0]) for ratings in LISTS]
        self.assertEqual([shipped, ruled, sum(shipped), sum(ruled), [mean_of(ratings)[0] is None for ratings in LISTS].count(True)],
                         [[False, True, False, False, False, False], [True, True, True, False, False, False], 1, 3, 1])
        self.assertEqual([answer for answer, was, now in zip(ANSWERS, shipped, ruled) if was != now], ["refund steps", "change the plan"], "two answers that every rater liked were dropped as shipped")

    def test_the_rule_changes_only_answers_with_a_gap_and_never_lowers_a_mean(self):
        for answer, ratings in RATINGS.items():
            shipped = mean_as_shipped(ratings)
            mean, count = mean_of(ratings)
            if MISSING not in ratings:
                self.assertEqual([mean, count], [shipped, 5], answer)
            elif mean is not None:
                self.assertTrue(mean > shipped and count == 5 - ratings.count(MISSING), answer)
            self.assertTrue(kept(mean) or not kept(shipped), "no answer that shipped kept is dropped by the rule")
        self.assertEqual([round(mean_of(ratings)[0] - mean_as_shipped(ratings), 6) for ratings in LISTS if mean_of(ratings)[0] is not None], [2.266667, 0.0, 3.3, 0.6, 0.95], "the more gaps, the further the mean as shipped is off")

    def test_the_table_in_the_output_is_the_one_made_another_way(self):
        lines = expected("expected-output.txt").splitlines()
        self.assertEqual([lines[0], lines[2].split(), len(lines), lines[-1]], ["6 answers with 5 exported ratings each; -1 stands for no rating; an answer is kept from a mean of 4.0", ["answer", "exported", "as", "shipped", "by", "the", "rule"], 14, "OK"])
        for row, (answer, ratings) in zip(lines[3:9], RATINGS.items()):
            shipped = shipped_another_way(ratings)
            mean, count = mean_another_way(ratings)
            ruled = "no rating" if mean is None else f"{float(mean):.2f} from {count}"
            self.assertEqual(row, f"{answer:<19}{str(ratings):<22}{float(shipped):<6.2f}{'keep' if shipped >= 4 else 'drop':<7}{ruled:<13}{'keep' if mean is not None and mean >= 4 else 'drop'}")
        self.assertEqual(lines[10:12], ["as shipped: 1 of 6 answers kept", "by the rule: 3 of 6 answers kept; answers with no rating at all: 1"])

    def test_the_rule_has_its_limits(self):
        self.assertEqual([mean_of(RATINGS["change the plan"]), mean_of([-1, -1, 5, -1, -1]), kept(mean_of([-1, -1, 5, -1, -1])[0])], [(4.5, 2), (5.0, 1), True], "a mean of two ratings, or of one, counts as much as a mean of five: the count is returned so that the caller can see it")
        self.assertEqual([mean_of([5, 0, 4]), mean_of([5, 99, 4]), mean_of([5, -2, 4])], [(3.0, 3), (36.0, 3), (7 / 3, 3)], "a sentinel that is not known passes as a number: a 0 from another source, a 99, or a -2")

    def test_inputs_are_not_modified(self):
        before = {answer: list(ratings) for answer, ratings in RATINGS.items()}
        for ratings in RATINGS.values():
            mean_as_shipped(ratings)
            mean_of(ratings)
        kept(4.2)
        self.assertEqual([RATINGS, len(before)], [before, 6])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its clean replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def clean(value):")
        end = source.index("def mean_of(ratings):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a 0 from the mobile app is no rating: None; got 0\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([[starter.mean_of(ratings) for ratings in starter.RATINGS.values()], [starter.kept(starter.mean_of(ratings)[0]) for ratings in starter.RATINGS.values()]],
                         [[(3.5, 4), (2.25, 4), (4.6, 5), (1.6, 5)], [False, False, True, False]], "as shipped every 0 counts as a rating of zero stars, and 1 of 4 answers is kept")

    def test_starter_check_catches_a_version_that_turns_a_sentinel_into_a_zero(self):
        body = '''def clean(value):
    if value in SENTINELS:
        return 0
    return value'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a 0 from the mobile app is no rating: None; got 0")

    def test_starter_check_catches_a_version_that_knows_the_0_and_forgets_the_minus_1(self):
        body = '''def clean(value):
    if value == 0:
        return None
    return value'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a -1 from the web app is still no rating: None; got -1")

    def test_starter_check_catches_a_version_that_takes_one_star_for_no_rating(self):
        body = '''def clean(value):
    if abs(value) <= 1:
        return None
    return value'''
        self.assertEqual(self.first_line_of(body), "NOT OK: one star is a rating, and it stays: 1; got None")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def clean(value):
    if value == -1 or value == 0:
        return None
    return value'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_takes_every_value_of_the_set_for_no_rating(self):
        lists = list(practice_answer.RATINGS.values())
        self.assertEqual([[practice_answer.clean(value) for value in (0, -1, 1, 5, -2)], practice_answer.SENTINELS, practice_answer.RATINGS == starter.RATINGS, practice_answer.KEEP, list(practice_answer.RATINGS)],
                         [[None, None, 1, 5, -2], {-1, 0}, True, 4.0, ["refund steps", "change the plan", "reset a password", "export the data"]])
        self.assertEqual([[practice_answer.mean_of(ratings) for ratings in lists], [practice_answer.kept(practice_answer.mean_of(ratings)[0]) for ratings in lists]],
                         [[(14 / 3, 3), (4.5, 2), (4.6, 5), (2.0, 4)], [True, True, True, False]], "3 of 4 answers are kept")
        for ratings in lists + [[0, 0], [-1, 0, 3], [0], []]:
            mean, count = practice_answer.mean_of(ratings)
            other, other_count = mean_another_way(ratings, sentinels=(-1, 0))
            self.assertEqual([count, None if mean is None else round(mean, 9)], [other_count, None if other is None else round(float(other), 9)], ratings)
        self.assertEqual([sum(ratings.count(0) for ratings in lists), sum(ratings.count(-1) for ratings in lists), any(1 in ratings for ratings in lists)], [4, 2, True], "the practice lists hold both sentinels, and a rating of one star")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def clean(value):"))
        self.assertEqual(segment(answer, "def mean_of(ratings):"), segment(source, "def mean_of(ratings):"))
        self.assertIn("    if value == -1:\n        return None\n    return value\n", source)
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        for name in ("def mean_of(ratings):", "def kept(mean):"):
            self.assertEqual(segment(source, name, "\n\n\n" if name == "def mean_of(ratings):" else 'if __name__ == "__main__":').strip(),
                             segment(solution, name, "\n\n\n" if name == "def mean_of(ratings):" else 'if __name__ == "__main__":').strip(), "the practice file carries the mean and the decision of the worked example")


def derive_trace():
    """Everything the animation shows, from the real functions: each answer
    with its exported ratings, its mean as shipped, its mean and its count by
    the rule, and both decisions; the totals; and the practice variation."""
    rows = []
    for answer, ratings in RATINGS.items():
        shipped = mean_as_shipped(ratings)
        mean, count = mean_of(ratings)
        rows.append({"answer": answer, "ratings": ratings, "shipped": round(shipped, 6), "mean": None if mean is None else round(mean, 6), "count": count,
                     "keptShipped": kept(shipped), "kept": kept(mean)})
    lists = list(practice_answer.RATINGS.values())
    return {"missing": MISSING, "keep": KEEP, "rows": rows,
            "gaps": sum(ratings.count(MISSING) for ratings in RATINGS.values()), "cells": sum(len(ratings) for ratings in RATINGS.values()),
            "keptShipped": sum(row["keptShipped"] for row in rows), "kept": sum(row["kept"] for row in rows), "unrated": sum(row["mean"] is None for row in rows),
            "practice": {"answers": len(lists), "kept": sum(practice_answer.kept(practice_answer.mean_of(ratings)[0]) for ratings in lists),
                         "keptShipped": sum(starter.kept(starter.mean_of(ratings)[0]) for ratings in lists)}}


class AnimationFixtures(unittest.TestCase):
    def test_ratings_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "ratings.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"ratings": RATINGS, "missing": MISSING, "keep": KEEP, "practice": {"ratings": practice_answer.RATINGS, "sentinels": sorted(practice_answer.SENTINELS)}})
        self.assertEqual(list(data["ratings"]), ANSWERS, "the answers keep their order")

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        rows = trace["rows"]
        self.assertEqual([[row["answer"] for row in rows], [row["shipped"] for row in rows], [row["mean"] for row in rows], [row["count"] for row in rows], [row["keptShipped"] for row in rows], [row["kept"] for row in rows]],
                         [ANSWERS, [2.4, 4.6, 1.2, 1.4, -1.0, 2.8], [4.666667, 4.6, 4.5, 2.0, None, 3.75], [3, 5, 2, 4, 0, 4], [False, True, False, False, False, False], [True, True, True, False, False, False]])
        self.assertEqual([trace["gaps"], trace["cells"], trace["keptShipped"], trace["kept"], trace["unrated"], trace["practice"]], [12, 30, 1, 3, 1, {"answers": 4, "kept": 3, "keptShipped": 1}])


if __name__ == "__main__":
    unittest.main()
