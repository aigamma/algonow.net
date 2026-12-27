"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the count of the marks, the
range, and the number of questions are compared with ones worked out another
way (lesson_support.py), on the numbers of the lesson and on seeded ones.
Thousands of seeded comparisons are measured beside this file, in
test_measurements.py."""
import json
import math
import random
import statistics
import unittest

from lesson_support import APART, FIXTURES, PACKAGE, SIZES, expected, interval_another_way, run_alone, run_source_alone, smallest, tally_another_way
from comparison_size import practice_answer, starter
from comparison_size.solution import COMPARISONS, FAR, MATTERS, PILOT, as_shipped, interval, needed, tally, verdict, visible

NEW, OLD, UNSURE = "the new prompt is better", "the old prompt is better", "cannot tell"


def rounded(values, places=6):
    return [round(value, places) for value in values]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_a_pilot_of_forty_questions_and_two_comparisons(self):
        marks = PILOT.split()
        self.assertEqual([len(marks), sorted(set(marks)), [marks.count(pair) for pair in ("11", "00", "01", "10")], MATTERS, FAR, COMPARISONS],
                         [40, ["00", "01", "10", "11"], [26, 6, 5, 3], 0.03, 2.8, [("shipped", 21, 18, 200), ("run again", 207, 151, 1735)]], "in the pilot the old prompt is right on 29 questions and the new one on 31")
        normal = statistics.NormalDist()
        self.assertEqual([round(normal.inv_cdf(0.975), 2), round(normal.inv_cdf(0.8), 2), round(1.96 + 0.84, 2)], [1.96, 0.84, FAR], "1.96 leaves 5 chances in 100 outside the range, and 0.84 more makes 4 comparisons in 5 clear zero")

    def test_the_python_constructs_do_what_the_page_says(self):
        won, lost, questions = (5, 3, 40)
        names = []
        for name, first, second, third in [("shipped", 21, 18, 200)]:
            names.append((name, first - second, third))
        self.assertEqual([" 11 01\n10  00 \n".split(), "".split(), math.ceil(1734.2), math.ceil(1735.0), type(math.ceil(0.5)), round(2.8 ** 2, 10), 3 ** 2, math.sqrt(0.0001), f"{1735:,}", f"{200:,}", f"{100 * 0.2:.0f}", f"{100 * -0.04617:.1f}", f"{100 * 0.0152:.1f}",
                          -1 < 0 < 1, 1 < 0 < 2, won + lost, questions, names],
                         [["11", "01", "10", "00"], [], 1735, 1735, int, 7.84, 9, 0.01, "1,735", "200", "20", "-4.6", "1.5", True, False, 8, 40, [("shipped", 3, 200)]],
                         "split with nothing in its brackets cuts at every run of spaces and line ends; ceil gives the next whole number up, as an int")

    def test_tally_counts_the_questions_that_only_one_prompt_got_right(self):
        self.assertEqual([tally(PILOT), tally(""), tally("01"), tally("10 10\n01"), tally("11 00 11"), tally(PILOT.replace("\n", " ")), tally_another_way(PILOT)],
                         [(5, 3, 40), (0, 0, 0), (1, 0, 1), (1, 2, 3), (0, 0, 3), (5, 3, 40), (5, 3, 40)], "the old prompt comes first in a pair, so 01 is a question that the new prompt won")
        rng = random.Random(1211)
        for case in range(60):
            text = " ".join(("11", "00", "01", "10")[int(rng.random() * 4)] + ("\n" if rng.random() < 0.2 else "") for _ in range(int(rng.random() * 60)))
            self.assertEqual(tally(text), tally_another_way(text), f"case {case}")

    def test_interval_is_the_difference_and_1_96_standard_errors_to_either_side(self):
        self.assertEqual([rounded(interval(21, 18, 200)), rounded(interval(207, 151, 1735)), rounded(interval(18, 21, 200)), interval(0, 0, 50), interval(10, 0, 10), rounded(interval(1, 0, 4))],
                         [[0.015, -0.046166, 0.076166], [0.032277, 0.010956, 0.053597], [-0.015, -0.076166, 0.046166], (0.0, 0.0, 0.0), (1.0, 1.0, 1.0), [0.25, -0.174352, 0.674352]],
                         "with the two prompts changed over, the range is its own mirror; where they never disagree it has no width")
        self.assertEqual([round(math.sqrt((0.195 - 0.015 ** 2) / 200), 4), round(0.015 - 1.96 * 0.0312, 3), round(0.015 + 1.96 * 0.0312, 3), round(2.8 ** 2 * (0.20 - 0.03 ** 2) / 0.03 ** 2, 1)], [0.0312, -0.046, 0.076, 1734.4], "the trace on the page")
        rng = random.Random(1212)
        for case in range(200):
            questions = 1 + int(rng.random() * 400)
            won = int(rng.random() * (questions + 1))
            lost = int(rng.random() * (questions - won + 1))
            for mine, other in zip(interval(won, lost, questions), interval_another_way(won, lost, questions)):
                self.assertAlmostEqual(mine, other, places=9, msg=f"case {case}: {won} won, {lost} lost, of {questions}")

    def test_as_shipped_names_whoever_is_ahead(self):
        self.assertEqual([as_shipped(21, 18), as_shipped(18, 21), as_shipped(7, 7), as_shipped(1, 0), as_shipped(0, 1), as_shipped(0, 0)], [NEW, OLD, "a tie", NEW, OLD, "a tie"], "one question is enough for a winner")

    def test_verdict_names_a_prompt_only_when_the_whole_range_is_on_its_side(self):
        self.assertEqual([verdict(21, 18, 200), verdict(207, 151, 1735), verdict(151, 207, 1735), verdict(26, 14, 200), verdict(27, 13, 200), verdict(14, 26, 200), verdict(13, 27, 200), verdict(0, 0, 50), verdict(1, 0, 1), verdict(0, 3, 3)],
                         [UNSURE, NEW, OLD, UNSURE, NEW, UNSURE, OLD, UNSURE, NEW, OLD], "of 200 questions with 40 disagreements, 26 to 14 cannot tell and 27 to 13 can; a range that ends at zero cannot tell")
        rng = random.Random(1213)
        for case in range(200):
            questions = 1 + int(rng.random() * 400)
            won = int(rng.random() * (questions + 1))
            lost = int(rng.random() * (questions - won + 1))
            difference, low, high = interval_another_way(won, lost, questions)
            if min(abs(low), abs(high)) > 1e-9:
                self.assertEqual(verdict(won, lost, questions), NEW if low > 0 else (OLD if high < 0 else UNSURE), f"case {case}: {won} won, {lost} lost, of {questions}")

    def test_as_shipped_two_hundred_questions_name_a_winner_that_their_range_cannot_tell(self):
        name, won, lost, questions = COMPARISONS[0]
        difference, low, high = interval(won, lost, questions)
        self.assertEqual([as_shipped(won, lost), verdict(won, lost, questions), won - lost, round(100 * difference, 1), low < 0 < high, round(100 * (high - low), 1), round(100 * visible(0.2, questions), 1)],
                         [NEW, UNSURE, 3, 1.5, True, 12.2, 8.7], "ahead by 3 questions, 1.5 points, with a range that is 12.2 points wide: 200 questions show 8.7 points or more")
        self.assertEqual([as_shipped(17, 21), verdict(17, 21, 200), round(100 * interval(17, 21, 200)[0], 1)], [OLD, UNSURE, -2.0], "on the next 200 questions the new prompt is 2 points behind: as shipped the winner changes, and the rule says the same both times")

    def test_needed_is_the_smallest_number_of_questions_that_puts_the_difference_far_from_zero(self):
        self.assertEqual([needed(0.2, 0.03), needed(0.2, 0.05), needed(0.2, 0.02), needed(0.2, 0.01), needed(0.2, 0.1), needed(0.2, 0.2), needed(0.2, -0.03), type(needed(0.2, 0.03))], [1735, 620, 3913, 15673, 149, 32, 1735, int],
                         "1,735 questions for 3 points, and 15,673 for 1 point")
        self.assertRaises(ZeroDivisionError, needed, 0.2, 0.0)
        rng = random.Random(1214)
        for case in range(200):
            disagree = round(0.02 + 0.48 * rng.random(), 3)
            difference = round(0.005 + (disagree - 0.005) * rng.random(), 3)
            self.assertEqual(needed(disagree, difference), smallest(disagree - difference ** 2, difference, FAR), f"case {case}: disagree {disagree}, difference {difference}")

    def test_half_the_difference_takes_four_times_the_questions_and_the_size_is_only_as_good_as_the_pilot(self):
        sizes = [needed(0.2, difference) for difference in (0.06, 0.03, 0.015)]
        self.assertEqual([sizes, [round(later / earlier, 2) for earlier, later in zip(sizes, sizes[1:])]], [[428, 1735, 6962], [4.05, 4.01]])
        self.assertEqual([needed(disagree, 0.03) for disagree in (0.1, 0.2, 0.302, 0.4)], [864, 1735, 2623, 3477], "the more the two prompts agree, the fewer questions a comparison needs")
        self.assertEqual([needed(count / 40, MATTERS) for count in (6, 7, 8, 9, 10)], [1299, 1517, 1735, 1953, 2170], "one disagreement more or fewer among the 40 questions of the pilot moves the size by about 218 questions")

    def test_visible_is_the_smallest_difference_that_so_many_questions_can_show(self):
        self.assertEqual([round(100 * visible(0.2, questions), 2) for questions in (40, 200, 400, 800, 1600, 1735, 3200, 6400)], [18.1, 8.69, 6.2, 4.41, 3.12, 3.0, 2.21, 1.56], "four times the questions show half the difference")
        rng = random.Random(1215)
        for case in range(200):
            disagree = round(0.02 + 0.48 * rng.random(), 3)
            difference = round(0.005 + (disagree - 0.005) * rng.random(), 3)
            size = needed(disagree, difference)
            self.assertTrue(visible(disagree, size) <= difference < visible(disagree, size - 1), f"case {case}: with the needed questions the difference can be shown, and with one fewer it cannot")
            questions = 10 + int(rng.random() * 5000)
            self.assertIn(needed(disagree, visible(disagree, questions)) - questions, (0, 1), f"case {case}: needed undoes visible")

    def test_the_range_narrows_with_the_square_root_of_the_questions(self):
        widths = []
        for won, lost, questions in ((23, 17, 200), (92, 68, 800), (368, 272, 3200)):
            difference, low, high = interval(won, lost, questions)
            widths.append(high - low)
        self.assertEqual([rounded([100 * width for width in widths], 2), rounded([earlier / later for earlier, later in zip(widths, widths[1:])], 9)], [[12.37, 6.18, 3.09], [2.0, 2.0]], "four times the questions, half the width")


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its needed_apart replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def needed_apart(share_old, share_new):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: shares of 0.45 and 0.55 on different questions need 389 questions each; got 149\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.MATTERS, starter.FAR, starter.needed(0.2, 0.03), starter.needed_apart(0.8, 0.83), starter.needed_apart(0.45, 0.55)], [MATTERS, FAR, 1735, 1735, needed(0.2, 0.1)],
                         "as shipped the practice file gives the number for prompts that answer the same questions and disagree on a fifth of them")

    def test_starter_check_catches_a_version_that_counts_the_spread_of_one_prompt_twice(self):
        body = '''def needed_apart(share_old, share_new):
    difference = share_new - share_old
    if difference == 0:
        return None
    spread = 2 * share_old * (1 - share_old)
    return math.ceil(FAR ** 2 * spread / difference ** 2)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: shares of 0.80 and 0.83 need 2,623 questions each; got 2788")

    def test_starter_check_catches_a_version_that_gives_nothing_when_the_new_prompt_is_the_worse_one(self):
        body = '''def needed_apart(share_old, share_new):
    difference = share_new - share_old
    if difference <= 0:
        return None
    spread = share_old * (1 - share_old) + share_new * (1 - share_new)
    return math.ceil(FAR ** 2 * spread / difference ** 2)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the number is the same whichever prompt is the better one: 2,623; got None")

    def test_starter_check_catches_a_version_without_none_for_equal_shares(self):
        body = '''def needed_apart(share_old, share_new):
    difference = share_new - share_old
    spread = share_old * (1 - share_old) + share_new * (1 - share_new)
    return math.ceil(FAR ** 2 * spread / difference ** 2)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: two prompts with the same share have no difference to see: None; got an error")
        zero = body.replace("    spread = ", "    if difference == 0:\n        return 0\n    spread = ")
        self.assertEqual(self.first_line_of(zero), "NOT OK: two prompts with the same share have no difference to see: None; got 0")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def needed_apart(share_old, share_new):
    if share_old == share_new:
        return None
    wrong_old = 1 - share_old
    wrong_new = 1 - share_new
    gap = abs(share_old - share_new)
    count = FAR * FAR * (share_old * wrong_old + share_new * wrong_new) / (gap * gap)
    return math.ceil(count)'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_the_questions_for_each_of_two_prompts_on_different_questions(self):
        apart = practice_answer.needed_apart
        self.assertEqual([apart(0.45, 0.55), apart(0.8, 0.83), apart(0.83, 0.8), apart(0.5, 0.53), apart(0.9, 0.93), apart(0.95, 0.98), apart(0.8, 0.9), apart(0.8, 0.8), apart(0.5, 0.5), type(apart(0.8, 0.83))],
                         [389, 2623, 2623, 4348, 1352, 585, 197, None, None, int], "shares near a half need the most questions; two equal shares have no difference to see")
        rng = random.Random(1216)
        for case in range(200):
            old = round(0.05 + 0.9 * rng.random(), 3)
            new = round(0.05 + 0.9 * rng.random(), 3)
            if abs(new - old) > 0.004:
                self.assertEqual(apart(old, new), smallest(old * (1 - old) + new * (1 - new), new - old, FAR), f"case {case}: shares {old} and {new}")
        for old, new in ((0.8, 0.83), (0.5, 0.6), (0.9, 0.95), (0.3, 0.7)):
            by_chance = old * (1 - new) + new * (1 - old)
            self.assertEqual(needed(by_chance, new - old), apart(old, new), f"two prompts whose answers have nothing to do with each other disagree on {by_chance:.3f} of the questions, and then the same questions save nothing")
        self.assertEqual([apart(0.8, 0.83), practice_answer.needed(0.2, 0.03), round(2 * apart(0.8, 0.83) / needed(0.2, 0.03), 2)], [2623, 1735, 3.02], "on different questions the two prompts answer three times as many questions in all")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import math", "# --- answer begins ---"), segment(source, "import math", "def needed_apart(share_old, share_new):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertEqual(segment(source, "MATTERS = 0.03", "\ndef needed(disagree, difference):"), segment(solution, "MATTERS = 0.03", "# A pilot of 40 questions."), "the practice file has the two numbers of the worked example")
        self.assertEqual(segment(source, "def needed(disagree, difference):", "def needed_apart(share_old, share_new):"), segment(solution, "def needed(disagree, difference):", "def visible(disagree, questions):"), "and its needed")
        self.assertIn("    return needed(0.20, share_new - share_old)\n\n\nif __name__", source)


def derive_trace():
    """Everything the animation shows, from the real functions: the pilot
    and its count, the number of questions that the rule gives, each
    comparison with its range and both of its verdicts, the smallest
    difference that each number of questions can show, and the practice
    variation with its own curve."""
    won, lost, questions = tally(PILOT)
    disagree = (won + lost) / questions
    rows = []
    for name, c_won, c_lost, c_questions in COMPARISONS:
        difference, low, high = interval(c_won, c_lost, c_questions)
        rows.append({"name": name, "won": c_won, "lost": c_lost, "questions": c_questions, "difference": round(difference, 6), "low": round(low, 6), "high": round(high, 6),
                     "visible": round(visible(disagree, c_questions), 6), "asShipped": as_shipped(c_won, c_lost), "verdict": verdict(c_won, c_lost, c_questions)})
    return {"matters": MATTERS, "far": FAR, "pilot": {"marks": PILOT.split(), "won": won, "lost": lost, "questions": questions, "disagree": disagree}, "needed": needed(disagree, MATTERS), "comparisons": rows,
            "curve": [[size, round(visible(disagree, size), 6)] for size in SIZES],
            "practice": {"shareOld": 0.8, "shareNew": 0.83, "each": practice_answer.needed_apart(0.8, 0.83), "curve": [[practice_answer.needed_apart(0.8, round(0.8 + difference, 4)), difference] for difference in APART]}}


class AnimationFixtures(unittest.TestCase):
    def test_comparison_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "comparison.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"matters": MATTERS, "far": FAR, "pilot": PILOT.split(), "comparisons": [list(row) for row in COMPARISONS], "sizes": SIZES, "practice": {"shareOld": 0.8, "shareNew": 0.83, "differences": APART}})
        self.assertEqual([SIZES[0], SIZES[-1], len(SIZES), APART[0], APART[-1], len(APART), 0.03 in APART], [200, 3200, 31, 0.1, 0.0275, 30, True])

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([{key: value for key, value in trace["pilot"].items() if key != "marks"}, trace["needed"], trace["comparisons"], trace["curve"][0], trace["curve"][-1], trace["practice"]["each"], trace["practice"]["curve"][0], trace["practice"]["curve"][-2:]],
                         [{"won": 5, "lost": 3, "questions": 40, "disagree": 0.2}, 1735,
                          [{"name": "shipped", "won": 21, "lost": 18, "questions": 200, "difference": 0.015, "low": -0.046166, "high": 0.076166, "visible": 0.086858, "asShipped": NEW, "verdict": UNSURE},
                           {"name": "run again", "won": 207, "lost": 151, "questions": 1735, "difference": 0.032277, "low": 0.010956, "high": 0.053597, "visible": 0.029995, "asShipped": NEW, "verdict": NEW}],
                          [200, 0.086858], [3200, 0.022109], 2623, [197, 0.1], [[2623, 0.03], [3139, 0.0275]]])


if __name__ == "__main__":
    unittest.main()
