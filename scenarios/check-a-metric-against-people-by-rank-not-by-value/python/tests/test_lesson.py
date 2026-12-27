"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every rank is compared with
one made from its definition, and every correlation with the one of Python's
statistics module (lesson_support.py). The measurement on seeded sets of
summaries, with and without a broken one among them, lives beside this file in
test_measurements.py."""
import json
import random
import statistics
import sys
import unittest

from lesson_support import FIXTURES, PACKAGE, by_rank_another_way, correlation_another_way, expected, ranks_another_way, run_alone, run_source_alone
from rank_agreement import practice_answer, starter
from rank_agreement.solution import SCORES, by_rank, correlation, mean, ranks

NAMES = list(SCORES)
METRIC = [score for score, points in SCORES.values()]
PEOPLE = [points for score, points in SCORES.values()]


def seeded_lists(rng):
    """Two made-up lists of the same length, with values that often repeat."""
    size = rng.randint(2, 14)
    return [rng.choice([1, 2, 2, 3, 5, 8, rng.randint(0, 100)]) for _ in range(size)], [rng.choice([3, 4, 4, 5, rng.randint(1, 15)]) for _ in range(size)]


def lowest_another_way(xs, ys, measure):
    results = [(measure(xs[:place] + xs[place + 1:], ys[:place] + ys[place + 1:]), place) for place in range(len(xs))]
    results = [(result, place) for result, place in results if result is not None]
    return min(results) if results else (None, None)


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_summaries_with_a_score_and_the_points_of_three_raters(self):
        self.assertEqual([len(SCORES), NAMES[0], NAMES[-1], SCORES["s12"], min(METRIC[:11]), max(METRIC[:11]), min(PEOPLE[:11]), max(PEOPLE[:11]), len(set(METRIC))], [12, "s01", "s12", (4, 3), 58, 90, 10, 14, 12],
                         "eleven summaries with scores from 58 to 90 and 10 to 14 points, and an empty one with a score of 4 and 3 points")
        self.assertTrue(all(type(score) is int and 0 <= score <= 100 and type(points) is int and 3 <= points <= 15 for score, points in SCORES.values()))
        self.assertEqual(sorted((points, PEOPLE.count(points)) for points in set(PEOPLE) if PEOPLE.count(points) > 1), [(12, 5), (13, 3)], "five summaries have 12 points and three have 13: people give few different marks")

    def test_the_python_constructs_do_what_the_page_says(self):
        order = [(20, 0), (10, 1), (20, 2), (5, 3)]
        order.sort()
        unpacked = []
        for name, (score, points) in {"a": (1, 2), "b": (3, 4)}.items():
            unpacked.append((name, score, points))
        self.assertEqual([order, [0.0] * 3, unpacked, list(enumerate(["x", "y"])), list(zip([1, 2, 3], [4, 5])), 2 ** 2, (3 + 1 + 5) / 2, sum([1, 2, 3]) / len([1, 2, 3])],
                         [[(5, 3), (10, 1), (20, 0), (20, 2)], [0.0, 0.0, 0.0], [("a", 1, 2), ("b", 3, 4)], [(0, "x"), (1, "y")], [(1, 4), (2, 5)], 4, 4.5, 2.0],
                         "tuples sort by their first part and then by their second; a list times a number repeats it; a tuple inside a tuple is taken apart in the line of the loop")

    def test_what_shipped_is_the_correlation_of_the_values(self):
        self.assertEqual([round(correlation(METRIC, PEOPLE), 4), round(correlation(METRIC[:11], PEOPLE[:11]), 4), round(correlation(PEOPLE, METRIC), 4)], [0.8207, -0.0961, 0.8207], "0.82 with the empty summary, and -0.10 without it: one summary carries the number")
        self.assertAlmostEqual(correlation(METRIC, PEOPLE), statistics.correlation(METRIC, PEOPLE), places=12)

    def test_ranks_gives_equal_values_the_mean_of_the_ranks_they_take_up(self):
        self.assertEqual([ranks([10, 30, 20]), ranks([10, 20, 20, 30]), ranks([7, 7, 7]), ranks([5]), ranks([]), ranks([3, 1, 3, 1, 3]), ranks([2.5, -1, 2.5])], [[1.0, 3.0, 2.0], [1.0, 2.5, 2.5, 4.0], [2.0, 2.0, 2.0], [1.0], [], [4.0, 1.5, 4.0, 1.5, 4.0], [2.5, 1.0, 2.5]])
        self.assertEqual([ranks(METRIC), ranks(PEOPLE)], [[6.0, 10.0, 3.0, 12.0, 8.0, 2.0, 9.0, 4.0, 11.0, 7.0, 5.0, 1.0], [3.0, 6.0, 10.0, 6.0, 12.0, 10.0, 10.0, 6.0, 6.0, 2.0, 6.0, 1.0]],
                         "the five summaries with 12 points take up the ranks 4 to 8 and get 6 each; the three with 13 points take up 9 to 11 and get 10")
        rng = random.Random(10900)
        for _ in range(400):
            values, unused = seeded_lists(rng)
            self.assertEqual(ranks(values), ranks_another_way(values), str(values))
            self.assertEqual(sum(ranks(values)), len(values) * (len(values) + 1) / 2, "the ranks add up to the same sum, ties or not")

    def test_correlation_is_the_one_of_the_statistics_module(self):
        self.assertEqual([round(correlation([1, 2, 3], [10, 20, 30]), 9), round(correlation([1, 2, 3], [30, 20, 10]), 9), round(correlation([1, 2, 3, 4], [1, 2, 4, 50]), 4), correlation([5, 5, 5], [1, 2, 3]), correlation([1, 2, 3], [4, 4, 4]), round(correlation([1, 2, 3, 4], [3, 1, 4, 2]), 9)],
                         [1.0, -1.0, 0.806, None, None, 0.0], "1 for a rising line, -1 for a falling one, less than 1 for a rising curve, and None for a list that does not vary")
        rng = random.Random(10901)
        for _ in range(400):
            xs, ys = seeded_lists(rng)
            ours, theirs = correlation(xs, ys), correlation_another_way(xs, ys)
            self.assertEqual(ours is None, theirs is None, f"{xs} {ys}")
            if ours is not None:
                self.assertAlmostEqual(ours, theirs, places=9, msg=f"{xs} {ys}")
                self.assertAlmostEqual(ours, correlation([10 * x + 3 for x in xs], [y / 7 for y in ys]), places=9, msg="another unit or another zero changes nothing")
                self.assertTrue(-1 - 1e-9 <= ours <= 1 + 1e-9)

    def test_by_rank_is_the_correlation_of_the_ranks(self):
        self.assertEqual([round(by_rank(METRIC, PEOPLE), 4), round(by_rank(METRIC[:11], PEOPLE[:11]), 4), round(by_rank([1, 2, 3, 4], [1, 2, 4, 50]), 9), by_rank([5, 5], [1, 2])], [0.1023, -0.183, 1.0, None], "0.10 with the empty summary and -0.18 without it")
        rng = random.Random(10902)
        for _ in range(400):
            xs, ys = seeded_lists(rng)
            ours, theirs = by_rank(xs, ys), by_rank_another_way(xs, ys)
            self.assertEqual(ours is None, theirs is None, f"{xs} {ys}")
            if ours is not None:
                self.assertAlmostEqual(ours, theirs, places=9, msg=f"{xs} {ys}")
                self.assertAlmostEqual(ours, by_rank([x ** 3 for x in xs], [2 ** y for y in ys]), places=9, msg="a change of scale that keeps the order changes nothing")
                if sys.version_info >= (3, 12):
                    self.assertAlmostEqual(ours, statistics.correlation(xs, ys, method="ranked"), places=9, msg="the ranked correlation of the statistics module")

    def test_one_summary_far_out_moves_the_values_and_not_the_ranks(self):
        nearer = METRIC[:11] + [54]
        further = METRIC[:11] + [-1000]
        self.assertEqual([round(correlation(nearer, PEOPLE), 4), round(correlation(METRIC, PEOPLE), 4), round(correlation(further, PEOPLE), 4)], [0.443, 0.8207, 0.9307], "the further out the empty summary lies, the higher the correlation of the values")
        self.assertEqual([by_rank(nearer, PEOPLE), by_rank(further, PEOPLE)], [by_rank(METRIC, PEOPLE)] * 2, "its rank is 1 wherever it lies under the others, so the correlation of the ranks does not move")

    def test_on_the_lesson_summaries_the_two_numbers_differ(self):
        shipped, ruled = correlation(METRIC, PEOPLE), by_rank(METRIC, PEOPLE)
        self.assertEqual([round(shipped, 2), round(ruled, 2), shipped > 0.8, ruled < 0.2], [0.82, 0.1, True, True], "as shipped the metric looks as if it agrees with people, and by rank it says next to nothing")
        for value in (shipped, ruled):
            self.assertGreater(abs(abs(value) * 100 % 1 - 0.5), 0.1, "no printed number sits on a rounding edge")

    def test_the_table_in_the_output_is_the_one_made_another_way(self):
        lines = expected("expected-output.txt").splitlines()
        self.assertEqual([lines[0], lines[2].split(), len(lines), lines[-1]], ["12 summaries: the score of the metric, and the points of three raters", ["summary", "metric", "people", "rank", "by", "metric", "rank", "by", "people"], 20, "OK"])
        for row, name, metric_rank, people_rank in zip(lines[3:15], NAMES, ranks_another_way(METRIC), ranks_another_way(PEOPLE)):
            self.assertEqual(row.split(), [name, str(SCORES[name][0]), str(SCORES[name][1]), str(metric_rank), str(people_rank)])
        self.assertEqual(lines[16:18], [f"as shipped: the correlation of the values: {statistics.correlation(METRIC, PEOPLE):.2f}", f"by the rule: the correlation of the ranks: {by_rank_another_way(METRIC, PEOPLE):.2f}"])

    def test_the_rule_has_its_limits(self):
        self.assertEqual([round(by_rank([1, 2, 3], [1, 2, 1000]), 9), round(by_rank([1, 2, 3], [1, 2, 2.001]), 9), sorted({round(by_rank([1, 2, 3], list(ys)), 9) for ys in ([1, 2, 3], [1, 3, 2], [2, 1, 3], [2, 3, 1], [3, 1, 2], [3, 2, 1])})],
                         [1.0, 1.0, [-1.0, -0.5, 0.5, 1.0]], "a rank does not say how far apart two values lie; and with three summaries the result can take four values only")
        self.assertEqual([by_rank([1, 2, 3], [4, 4, 4]), round(by_rank([1, 2, 3, 4], [9, 7, 5, 3]), 9)], [None, -1.0], "people who give every summary the same mark leave nothing to compare")

    def test_inputs_are_not_modified(self):
        metric, people, scores = list(METRIC), list(PEOPLE), dict(SCORES)
        ranks(METRIC)
        correlation(METRIC, PEOPLE)
        by_rank(METRIC, PEOPLE)
        self.assertEqual([METRIC, PEOPLE, SCORES, round(mean(METRIC), 4)], [metric, people, scores, 68.5833])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its lowest replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def lowest(xs, ys, measure):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: without the last pair no agreement is left: (0.0, 4); got (0.98, None)\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.lowest(METRIC, PEOPLE, starter.correlation), starter.SCORES == SCORES, starter.ranks(PEOPLE) == ranks(PEOPLE)], [(correlation(METRIC, PEOPLE), None), True, True], "as shipped the result is measured once, with every summary in")

    def test_starter_check_catches_a_version_that_leaves_out_the_last_pair_only(self):
        body = '''def lowest(xs, ys, measure):
    return measure(xs[:-1], ys[:-1]), len(xs) - 1'''
        self.assertTrue(self.first_line_of(body).startswith("NOT OK: every pair is left out in turn, not only the last: (0.0, 0); got (0.98"))

    def test_starter_check_catches_a_version_that_leaves_a_pair_out_of_one_list_only(self):
        body = '''def lowest(xs, ys, measure):
    least = None
    where = None
    for place in range(len(xs)):
        result = measure(xs[:place] + xs[place + 1:], ys)
        if result is not None and (least is None or result < least):
            least = result
            where = place
    return least, where'''
        self.assertTrue(self.first_line_of(body).startswith("NOT OK: without the last pair no agreement is left: (0.0, 4); got (-0.0717"), "the pairs no longer belong together, and the first check sees it")

    def test_starter_check_catches_a_version_that_does_not_pass_over_none(self):
        body = '''def lowest(xs, ys, measure):
    least = None
    where = None
    for place in range(len(xs)):
        result = measure(xs[:place] + xs[place + 1:], ys[:place] + ys[place + 1:])
        if least is None or result < least:
            least = result
            where = place
    return least, where'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a result of None is passed over; the lowest is at place 0; got ('an error', None)")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def lowest(xs, ys, measure):
    results = []
    for place in range(len(xs)):
        shorter_xs = list(xs)
        shorter_ys = list(ys)
        del shorter_xs[place]
        del shorter_ys[place]
        result = measure(shorter_xs, shorter_ys)
        if result is not None:
            results.append((result, place))
    if not results:
        return None, None
    return min(results)'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_the_lowest_result_and_the_place_that_was_left_out(self):
        lowest = practice_answer.lowest
        values, by_ranks = lowest(METRIC, PEOPLE, practice_answer.correlation), lowest(METRIC, PEOPLE, practice_answer.by_rank)
        self.assertEqual([round(values[0], 4), values[1], round(by_ranks[0], 4), by_ranks[1], NAMES[values[1]]], [-0.0961, 11, -0.183, 11, "s12"], "without s12 the correlation of the values falls from 0.82 to -0.10, and that of the ranks from 0.10 to -0.18")
        self.assertEqual([lowest([1, 1], [1, 2], correlation), lowest([1, 2], [1, 2], correlation), lowest([], [], correlation), lowest([1, 2, 3], [1, 2, 3], correlation)[1]], [(None, None), (None, None), (None, None), 0],
                         "when no result is left, None for both; of equal results the first place")
        rng = random.Random(10903)
        for _ in range(300):
            xs, ys = seeded_lists(rng)
            for measure in (correlation, by_rank):
                ours, theirs = lowest(xs, ys, measure), lowest_another_way(xs, ys, measure)
                self.assertEqual(ours[1], theirs[1], f"{xs} {ys}")
                self.assertEqual(ours[0], theirs[0])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import math"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def lowest(xs, ys, measure):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertEqual(segment(source, "def mean(values):", "def lowest(xs, ys, measure):"), segment(solution, "def mean(values):", 'if __name__ == "__main__":'), "the practice file has the functions of the worked example")
        self.assertIn("    return measure(xs, ys), None\n", source)


def derive_trace():
    """Everything the animation shows, from the real functions: each summary
    with its score, its points, and its two ranks; both correlations; and
    the practice variation."""
    metric_ranks, people_ranks = ranks(METRIC), ranks(PEOPLE)
    practice = {}
    for name, measure in (("values", practice_answer.correlation), ("ranks", practice_answer.by_rank)):
        least, where = practice_answer.lowest(METRIC, PEOPLE, measure)
        practice[name] = [measure(METRIC, PEOPLE), least, NAMES[where]]
    return {"rows": [{"name": name, "metric": METRIC[place], "people": PEOPLE[place], "metricRank": metric_ranks[place], "peopleRank": people_ranks[place]} for place, name in enumerate(NAMES)],
            "shipped": correlation(METRIC, PEOPLE), "ruled": by_rank(METRIC, PEOPLE), "practice": practice}


class AnimationFixtures(unittest.TestCase):
    def test_scores_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "scores.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"scores": [[name, score, points] for name, (score, points) in SCORES.items()]})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([[row["metricRank"] for row in trace["rows"]], [row["peopleRank"] for row in trace["rows"]], round(trace["shipped"], 4), round(trace["ruled"], 4), [round(value, 4) if type(value) is float else value for value in trace["practice"]["values"]], [round(value, 4) if type(value) is float else value for value in trace["practice"]["ranks"]]],
                         [[6.0, 10.0, 3.0, 12.0, 8.0, 2.0, 9.0, 4.0, 11.0, 7.0, 5.0, 1.0], [3.0, 6.0, 10.0, 6.0, 12.0, 10.0, 10.0, 6.0, 6.0, 2.0, 6.0, 1.0], 0.8207, 0.1023, [0.8207, -0.0961, "s12"], [0.1023, -0.183, "s12"]])


if __name__ == "__main__":
    unittest.main()
