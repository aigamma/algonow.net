"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every ranking is compared with
one made another way, from the definition of the rule with one min for each
place (lesson_support.py). The measurement on seeded questions, with a weight
that halves with age and other rivals beside the rule, lives beside this file
in test_measurements.py."""
import json
import random
import unittest
from datetime import date, timedelta

from lesson_support import FIXTURES, PACKAGE, expected, ranked_another_way, run_alone, run_source_alone
from near_tie import practice_answer, starter
from near_tie.solution import FOUND, MARGIN, RIGHT, by_match, match_of, next_one, pages, ranked

EXPORT = FOUND["how many rows can i export"]
PASSWORD = FOUND["how do i reset my password"]
TEAMMATE = FOUND["how do i invite a teammate"]


def seeded_chunks(rng, reviews=False):
    """A few made-up chunks with matches in whole hundredths, some of them
    equal, and days that sometimes repeat."""
    out = []
    for place in range(rng.randint(1, 7)):
        published = date(2026, 12, 1) - timedelta(days=rng.choice([0, 30, 30, 400, 900, rng.randint(1, 1500)]))
        match = rng.randint(30, 95) / 100
        if reviews:
            reviewed = None if rng.random() < 0.5 else published + timedelta(days=rng.randint(-200, 600))
            out.append((f"page {place}", published, reviewed, match))
        else:
            out.append((f"page {place}", published, match))
    return out


def day_that_counts(chunk):
    page, published, reviewed, match = chunk
    return max(published, reviewed) if reviewed is not None else published


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_four_questions_with_three_chunks_each(self):
        self.assertEqual([len(FOUND), [len(found) for found in FOUND.values()], MARGIN, list(RIGHT) == list(FOUND), all(RIGHT[question] in pages(found) for question, found in FOUND.items())], [4, [3, 3, 3, 3], 0.05, True, True])
        self.assertTrue(all(type(published) is date and type(match) is float and 0 < match < 1 for found in FOUND.values() for page, published, match in found), "a chunk is a page, a day, and a match")
        gaps = [round(by_match(found)[0][2] - by_match(found)[1][2], 2) for found in FOUND.values()]
        newer = [by_match(found)[1][1] > by_match(found)[0][1] for found in FOUND.values()]
        self.assertEqual([gaps, newer], [[0.03, 0.02, 0.24, 0.03], [True, True, True, True]], "in three questions the second best match is a near tie of the best, and in all four it is a newer page")

    def test_the_python_constructs_do_what_the_page_says(self):
        self.assertEqual([date(2026, 9, 14) > date(2024, 3, 4), date(2026, 9, 14).isoformat(), "2026-9-14" > "2026-10-05", date(2026, 9, 14) > date(2026, 10, 5), max(date(2024, 3, 4), date(2026, 9, 14))], [True, "2026-09-14", True, False, date(2026, 9, 14)],
                         "days compare as days; as text, a day written without its zero would sort wrongly")
        self.assertEqual([0.8 - 0.75 <= 0.05, round(0.8 - 0.75, 9) <= 0.05, round(0.82 - 0.79, 9), round(0.8 - 0.75, 9)], [False, True, 0.03, 0.05], "a difference of floats is rounded before it is compared: 0.8 less 0.75 is a hair over 0.05")
        equal = [("a", date(2026, 1, 1), 0.5), ("b", date(2026, 1, 2), 0.7), ("c", date(2026, 1, 3), 0.5)]
        left = [1, 2, 1, 3]
        left.remove(1)
        self.assertEqual([pages(sorted(equal, key=match_of, reverse=True)), left, ", ".join(["x", "y"]), list(equal) is equal, list(equal) == equal], [["b", "a", "c"], [2, 1, 3], "x, y", False, True],
                         "sorted keeps equal items in their order, also in reverse; remove takes the first equal item out; list makes a copy")

    def test_what_shipped_ranks_by_the_match_alone(self):
        self.assertEqual([pages(by_match(found)) for found in FOUND.values()], [["note 2024-03", "note 2026-09", "guide exports"], ["note 2025-01", "note 2026-06", "note 2026-11"], ["guide passwords", "note 2026-10", "note 2025-04"], ["guide teams", "note 2026-08", "note 2024-11"]])
        self.assertEqual([pages(by_match(list(reversed(found)))) for found in FOUND.values()], [pages(by_match(found)) for found in FOUND.values()], "whatever the order in which the chunks were found")
        moved = [(page, date(2020, 1, 1), match) for page, published, match in EXPORT]
        self.assertEqual([pages(by_match(moved)), pages(by_match([("a", date(2026, 1, 1), 0.5), ("b", date(2020, 1, 1), 0.5)])), by_match([])], [pages(by_match(EXPORT)), ["a", "b"], []], "the day of a page plays no part, and equal matches stay in the order in which they were found")

    def test_next_one_takes_the_newest_of_the_near_ties(self):
        self.assertEqual([next_one(EXPORT, MARGIN)[0], next_one(PASSWORD, MARGIN)[0], next_one(TEAMMATE, MARGIN)[0], next_one(EXPORT, 0.02)[0], next_one(EXPORT, 0.03)[0], next_one(EXPORT[:1], MARGIN)[0]],
                         ["note 2026-09", "guide passwords", "note 2026-08", "note 2024-03", "note 2026-09", "note 2024-03"], "a chunk at exactly the margin is a near tie; one past it is not")
        three = [("old", date(2024, 1, 1), 0.80), ("newer", date(2025, 1, 1), 0.78), ("newest", date(2026, 1, 1), 0.76), ("far", date(2026, 6, 1), 0.60)]
        same_day = [("better", date(2026, 1, 1), 0.80), ("worse", date(2026, 1, 1), 0.78), ("older", date(2025, 1, 1), 0.79)]
        edge = [("best", date(2024, 1, 1), 0.80), ("at the margin", date(2026, 1, 1), 0.75), ("past it", date(2026, 6, 1), 0.74)]
        self.assertEqual([next_one(three, MARGIN)[0], next_one(same_day, MARGIN)[0], next_one(list(reversed(same_day)), MARGIN)[0], next_one(edge, MARGIN)[0], next_one(three, 0.02)[0], next_one(three, 0.5)[0]],
                         ["newest", "better", "better", "at the margin", "newer", "far"], "the newest of all near ties; of two that are as new, the better match; the rounding lets 0.80 and 0.75 count as 0.05 apart")

    def test_ranked_does_the_same_again_with_the_chunks_that_are_left(self):
        self.assertEqual([pages(ranked(found, MARGIN)) for found in FOUND.values()], [["note 2026-09", "note 2024-03", "guide exports"], ["note 2026-06", "note 2025-01", "note 2026-11"], ["guide passwords", "note 2026-10", "note 2025-04"], ["note 2026-08", "guide teams", "note 2024-11"]])
        chain = [("a", date(2024, 1, 1), 0.90), ("b", date(2025, 1, 1), 0.86), ("c", date(2026, 1, 1), 0.82)]
        self.assertEqual([pages(ranked(chain, MARGIN)), pages(ranked(chain, 0.08)), ranked([], MARGIN)], [["b", "a", "c"], ["c", "b", "a"], []],
                         "the margin is measured from the best match that is left, and not from the chunk that was taken: c is within 0.05 of b, and still comes after a")
        rng = random.Random(10800)
        for _ in range(400):
            found = seeded_chunks(rng)
            for margin in (0.0, 0.02, 0.05, 0.1, 0.3):
                self.assertEqual(ranked(found, margin), ranked_another_way(found, margin), f"{found} with a margin of {margin}")

    def test_a_page_that_matches_clearly_best_stays_first_however_old_it_is(self):
        self.assertEqual([pages(ranked(PASSWORD, MARGIN))[0], PASSWORD[0][1].year, pages(ranked([("old", date(2010, 1, 1), 0.9), ("new", date(2026, 11, 30), 0.84)], MARGIN))], ["guide passwords", 2022, ["old", "new"]])
        rng = random.Random(10801)
        for _ in range(400):
            found = seeded_chunks(rng)
            order = ranked(found, MARGIN)
            best = max(match for page, published, match in found)
            self.assertEqual(sorted(order), sorted(found), "every chunk comes exactly once")
            self.assertLessEqual(round(best - order[0][2], 9), MARGIN, "the first chunk is never more than the margin under the best match")
            if all(round(best - match, 9) > MARGIN for page, published, match in found if match != best) and [match for page, published, match in found].count(best) == 1:
                self.assertEqual(order[0][2], best, "with no near tie, the best match is first")

    def test_with_no_margin_the_order_is_the_order_by_match(self):
        for found in FOUND.values():
            self.assertEqual(ranked(found, 0), by_match(found))
            self.assertEqual(ranked(found, -1), by_match(found))
        ties = [("a", date(2024, 1, 1), 0.5), ("b", date(2026, 1, 1), 0.5), ("c", date(2025, 1, 1), 0.9)]
        self.assertEqual([pages(by_match(ties)), pages(ranked(ties, 0))], [["c", "a", "b"], ["c", "b", "a"]], "with no margin only equal matches are ties, and of those the newer page comes first")

    def test_on_the_lesson_questions_the_right_page_comes_first_for_two_as_shipped_and_three_by_the_rule(self):
        shipped = [pages(by_match(found))[0] == RIGHT[question] for question, found in FOUND.items()]
        ruled = [pages(ranked(found, MARGIN))[0] == RIGHT[question] for question, found in FOUND.items()]
        self.assertEqual([shipped, ruled, sum(shipped), sum(ruled)], [[False, False, True, True], [True, True, True, False], 2, 3], "the rule puts two outdated notes right, and pays with the guide of the fourth question")

    def test_the_table_in_the_output_is_the_one_made_another_way(self):
        lines = expected("expected-output.txt").splitlines()
        self.assertEqual([len(lines), lines[-1], lines[-4], lines[-3]], [36, "OK", "as shipped: the right page comes first for 2 of 4 questions", "by the rule: the right page comes first for 3 of 4 questions"])
        for number, (question, found) in enumerate(FOUND.items()):
            block = lines[number * 8:number * 8 + 7]
            self.assertEqual([block[0], lines[number * 8 + 7]], [question, ""], "eight lines for each question: its name, three chunks, two orders, the right page, and an empty line")
            for row, (page, published, match) in zip(block[1:4], found):
                self.assertEqual(row.split(), page.split() + [published.isoformat(), f"{match:.2f}"])
            self.assertEqual(block[4:], [f"  by match:    {', '.join(page for page, published, match in sorted(found, key=lambda chunk: -chunk[2]))}", f"  by the rule: {', '.join(chunk[0] for chunk in ranked_another_way(found, MARGIN))}", f"  the answer of today is in {RIGHT[question]}"])

    def test_the_rule_has_its_limits(self):
        self.assertEqual([pages(ranked(TEAMMATE, MARGIN))[0], RIGHT["how do i invite a teammate"], pages(ranked(EXPORT, 1.0)), pages(ranked(PASSWORD, 1.0))[0]], ["note 2026-08", "guide teams", ["note 2026-09", "note 2024-03", "guide exports"], "note 2026-10"],
                         "a newer page that matches about as well and is about something else comes first; and with a wide margin every newer page does")
        scaled = [(page, published, match * 100) for page, published, match in EXPORT]
        self.assertEqual([pages(ranked(scaled, MARGIN))[0], pages(ranked(scaled, MARGIN * 100))[0]], ["note 2024-03", "note 2026-09"], "the margin is in the units of the match: scores of another kind need a margin of their own")

    def test_inputs_are_not_modified(self):
        before = {question: list(found) for question, found in FOUND.items()}
        for found in FOUND.values():
            by_match(found)
            ranked(found, MARGIN)
            next_one(found, MARGIN)
            ranked(found, MARGIN).append(None)
        self.assertEqual([FOUND, len(EXPORT)], [before, 3])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its counted replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def counted(chunk):")
        end = source.index("def next_one(left, margin):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a page that was reviewed counts from its review, 2026-10-20; got 2023-09-12\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        firsts = [starter.ranked(found, starter.MARGIN)[0][0] for found in starter.FOUND.values()]
        self.assertEqual([firsts, [first == starter.RIGHT[question] for first, question in zip(firsts, starter.FOUND)]], [["note 2026-09", "note 2026-06", "guide passwords", "note 2026-08", "note 2026-07"], [True, True, True, False, False]], "as shipped the practice file ranks as the worked example does: 3 of 5")

    def test_starter_check_catches_a_version_that_always_gives_the_day_of_the_review(self):
        body = '''def counted(chunk):
    page, published, reviewed, match = chunk
    return reviewed'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a page that was never reviewed counts from 2026-08-03; got None")

    def test_starter_check_catches_a_version_that_takes_the_later_day_without_asking_for_none(self):
        body = '''def counted(chunk):
    page, published, reviewed, match = chunk
    return max(published, reviewed)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a page that was never reviewed counts from 2026-08-03; got an error")

    def test_starter_check_catches_a_version_that_counts_a_review_from_before_the_page_was_published(self):
        body = '''def counted(chunk):
    page, published, reviewed, match = chunk
    if reviewed is not None:
        return reviewed
    return published'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a review from before the page was published does not count; got 2025-01-01")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def counted(chunk):
    page, published, reviewed, match = chunk
    days = [published]
    if reviewed is not None:
        days.append(reviewed)
    return max(days)'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_counts_a_review_and_ranks_with_it(self):
        counted = practice_answer.counted
        self.assertEqual([counted(("a", date(2023, 9, 12), date(2026, 10, 20), 0.8)), counted(("b", date(2026, 8, 3), None, 0.8)), counted(("c", date(2026, 3, 1), date(2025, 1, 1), 0.5)), counted(("d", date(2026, 3, 1), date(2026, 3, 1), 0.5))],
                         [date(2026, 10, 20), date(2026, 8, 3), date(2026, 3, 1), date(2026, 3, 1)])
        firsts = [practice_answer.ranked(found, practice_answer.MARGIN)[0][0] for found in practice_answer.FOUND.values()]
        self.assertEqual([firsts, [first == practice_answer.RIGHT[question] for first, question in zip(firsts, practice_answer.FOUND)], practice_answer.FOUND == starter.FOUND, list(practice_answer.RIGHT)[:4] == list(RIGHT), list(practice_answer.RIGHT) == list(practice_answer.FOUND)],
                         [["note 2026-09", "note 2026-06", "guide passwords", "guide teams", "note 2026-07"], [True, True, True, True, False], True, True, True],
                         "with the review of October 2026 the guide for teams counts as newer than the note; the guide for accounts was never reviewed and still loses: 4 of 5")
        for question, found in practice_answer.FOUND.items():
            without = [(page, published, match) for page, published, reviewed, match in found]
            self.assertEqual([chunk[0] for chunk in starter.ranked(found, MARGIN)], pages(ranked(without, MARGIN)), "as shipped the practice file ranks as the worked example does")
            if question in FOUND:
                self.assertEqual([without, practice_answer.RIGHT[question]], [FOUND[question], RIGHT[question]], "the practice file has the chunks of the worked example, with the day of a review added")
        rng = random.Random(10802)
        for _ in range(400):
            found = seeded_chunks(rng, reviews=True)
            for margin in (0.0, 0.05, 0.2):
                self.assertEqual(practice_answer.ranked(found, margin), ranked_another_way(found, margin, day=day_that_counts), f"{found} with a margin of {margin}")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def counted(chunk):"))
        self.assertEqual(segment(answer, "def next_one(left, margin):"), segment(source, "def next_one(left, margin):"))
        self.assertIn("    return published\n\n\ndef next_one", source)


def derive_trace():
    """Everything the animation shows, from the real functions: for each
    question its chunks, the order by match and by the rule, the near ties
    of the best match, and the right page; the totals; and the practice
    variation."""
    rows = []
    for question, found in FOUND.items():
        shipped = pages(by_match(found))
        ruled = pages(ranked(found, MARGIN))
        best = by_match(found)[0]
        rows.append({"question": question, "chunks": [[page, published.isoformat(), match] for page, published, match in found], "shipped": shipped, "ruled": ruled,
                     "near": [page for page, published, match in found if round(match_of(best) - match, 9) <= MARGIN], "right": RIGHT[question]})
    practice = []
    for question, found in practice_answer.FOUND.items():
        first = practice_answer.ranked(found, practice_answer.MARGIN)[0]
        practice.append([first[0], practice_answer.counted(first).isoformat()])
    return {"margin": MARGIN, "rows": rows, "shippedRight": sum(1 for row in rows if row["shipped"][0] == row["right"]), "ruledRight": sum(1 for row in rows if row["ruled"][0] == row["right"]),
            "practice": {"firsts": practice, "questions": len(practice_answer.FOUND), "right": sum(1 for first, question in zip(practice, practice_answer.FOUND) if first[0] == practice_answer.RIGHT[question]),
                         "shippedRight": sum(1 for question, found in starter.FOUND.items() if starter.ranked(found, starter.MARGIN)[0][0] == starter.RIGHT[question])}}


class AnimationFixtures(unittest.TestCase):
    def test_found_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "found.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"margin": MARGIN, "found": [[question, [[page, published.isoformat(), match] for page, published, match in found], RIGHT[question]] for question, found in FOUND.items()],
                                "practice": {"reviewed": [[page, reviewed.isoformat()] for found in practice_answer.FOUND.values() for page, published, reviewed, match in found if reviewed is not None],
                                             "more": [[question, [[page, published.isoformat(), match] for page, published, reviewed, match in found], practice_answer.RIGHT[question]] for question, found in practice_answer.FOUND.items() if question not in FOUND]}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([[row["shipped"][0] for row in trace["rows"]], [row["ruled"][0] for row in trace["rows"]], [row["near"] for row in trace["rows"]], trace["shippedRight"], trace["ruledRight"], trace["practice"]],
                         [["note 2024-03", "note 2025-01", "guide passwords", "guide teams"], ["note 2026-09", "note 2026-06", "guide passwords", "note 2026-08"], [["note 2024-03", "note 2026-09"], ["note 2025-01", "note 2026-06"], ["guide passwords"], ["guide teams", "note 2026-08"]], 2, 3,
                          {"firsts": [["note 2026-09", "2026-09-14"], ["note 2026-06", "2026-06-02"], ["guide passwords", "2026-05-11"], ["guide teams", "2026-10-20"], ["note 2026-07", "2026-07-06"]], "questions": 5, "right": 4, "shippedRight": 3}])


if __name__ == "__main__":
    unittest.main()
