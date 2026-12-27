"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the average is compared with
one made another way, and the inline checkpoints with the seeded run that they
come from (lesson_support.py). A hundred seeded runs are averaged beside this
file, in test_measurements.py."""
import json
import math
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, RUN, average_another_way, draw, expected, flat, loss_of, run, run_alone, run_source_alone, true_of
from settled_average import practice_answer, starter
from settled_average.solution import CHECKPOINTS, ROWS, WITHIN, as_shipped, average, loss, settled, since_settled

LOSSES = [loss(weights, ROWS) for weights in CHECKPOINTS]


def near(values, places=4):
    return [round(value, places) for value in values]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_checkpoints_of_one_seeded_run_and_sixteen_rows(self):
        true = true_of(2)
        saved = run(RUN["seed"] + RUN["page_run"], true, RUN["rate"], RUN["steps"], RUN["every"], RUN["far"])
        self.assertEqual([[round(first, 2), round(second, 2)] for first, second in saved], CHECKPOINTS, "the checkpoints on the page are run 85 of the hundred of the measurement, to two decimals")
        self.assertEqual(flat(draw(random.Random(RUN["page_rows"]), 16, true)), ROWS, "and the rows are sixteen seeded rows of the same world")
        self.assertEqual([len(CHECKPOINTS), {len(weights) for weights in CHECKPOINTS}, len(ROWS), sum(row[2] for row in ROWS), WITHIN, near(LOSSES, 3)],
                         [12, {2}, 16, 9, 0.1, [6.585, 2.244, 0.518, 0.445, 0.332, 0.327, 0.349, 0.344, 0.328, 0.329, 0.334, 0.343]], "the loss falls over four checkpoints and then wanders")

    def test_the_python_constructs_do_what_the_page_says(self):
        table = [[1, 2, 3], [4, 5, 6]]
        self.assertEqual([list(zip(*table)), list(zip(table[0], table[1])), list(zip([1, 2], [3])), table[1:], table[5:], min([3, 1, 2]), [3, 1, 2].index(1)],
                         [[(1, 4), (2, 5), (3, 6)], [(1, 4), (2, 5), (3, 6)], [(1, 3)], [[4, 5, 6]], [], 1, 1], "the star hands each list to zip on its own; a plain zip stops at the shortest one without a word")
        with self.assertRaises(ValueError):
            list(zip([1, 2], [3], strict=True))
        seen = []
        for number, (weights, value) in enumerate(zip(table, [0.5, 0.25]), start=1):
            seen.append((number, weights[0], value))
        self.assertEqual([seen, f"{2.07:5.2f}|{-7.21:5.2f}|{0.3432:6.3f}|{24.86:.0f}|{100 * 0.10:.0f}", 0.2 < 0.3 < 0.4], [[(1, 1, 0.5), (2, 4, 0.25)], " 2.07|-7.21| 0.343|25|10", True])

    def test_loss_is_the_mean_of_minus_the_log_of_the_chance_of_each_right_answer(self):
        self.assertEqual([loss([0.0, 0.0], ROWS), round(loss([1.0, 0.0], [(2.0, 9.0, 1)]), 6), round(loss([1.0, 0.0], [(2.0, 9.0, 0)]), 6), round(loss([0.0, 3.0], [(5.0, 1.0, 1), (5.0, -1.0, 1)]), 6)],
                         [math.log(2), round(math.log(1 + math.exp(-2.0)), 6), round(math.log(1 + math.exp(2.0)), 6), round((math.log(1 + math.exp(-3.0)) + math.log(1 + math.exp(3.0))) / 2, 6)], "weights of zero give every answer a half")
        boxed = [([first, second], answer) for first, second, answer in ROWS]
        for weights in CHECKPOINTS + [[0.3, -4.0]]:
            self.assertAlmostEqual(loss(weights, ROWS), loss_of(weights, boxed), places=12)

    def test_average_is_the_mean_number_by_number(self):
        one = [4.0, -2.0]
        self.assertEqual([average([[1.0, 2.0, 3.0], [3.0, 4.0, 8.0]]), average([[5.0]]), average([one]), average([one]) is one, average([[1.0, 5.0], [2.0, 5.0], [6.0, 8.0]])], [[2.0, 3.0, 5.5], [5.0], [4.0, -2.0], False, [3.0, 6.0]],
                         "the average of one checkpoint is a new list with the same numbers")
        for bad in ([[1.0, 2.0], [3.0]], [[1.0], [2.0, 3.0]], [[1.0, 2.0], [3.0, 4.0], []]):
            with self.assertRaises(ValueError):
                average(bad)
        three = CHECKPOINTS[4:7]
        self.assertEqual([list(zip(*three)), [round(sum(column), 2) for column in zip(*three)], near(average(three), 3)], [[(1.81, 2.19, 2.58), (-1.39, -1.31, -1.14)], [6.58, -3.84], [2.193, -1.28]], "the trace on the page")

    def test_as_shipped_the_average_of_all_is_worse_than_the_last_checkpoint(self):
        everything = as_shipped(CHECKPOINTS)
        self.assertEqual([near(everything), round(loss(everything, ROWS), 4), round(LOSSES[-1], 4), loss(everything, ROWS) > LOSSES[-1], round(100 * (loss(everything, ROWS) - LOSSES[-1]) / LOSSES[-1], 1), as_shipped(CHECKPOINTS[:1])],
                         [[0.8167, -0.9125], 0.4286, 0.3432, True, 24.9, [-7.21, 3.01]], "the four checkpoints of the fall pull the average far from the others: 25 percent higher than the last")

    def test_settled_is_the_first_place_within_the_share_of_the_lowest(self):
        self.assertEqual([settled(LOSSES, WITHIN), settled([3.0, 2.0, 1.0, 1.05, 1.2], 0.1), settled([1.0, 1.25, 1.0], 0.0), settled([1.5, 1.0], 0.5), settled([1.5000001, 1.0], 0.5), settled([2.0], 0.5), settled([4.0, 1.0, 1.5], 0.5)],
                         [4, 2, 0, 0, 1, 0, 1], "a loss of exactly the limit counts as settled, and a later loss that is higher does not move the place")
        self.assertEqual([round(min(LOSSES) * (1 + WITHIN), 3), [value > min(LOSSES) * (1 + WITHIN) for value in LOSSES[:5]]], [0.359, [True, True, True, True, False]], "the trace on the page: the limit is 0.359")
        self.assertEqual([settled(LOSSES, share) for share in (0.0, 0.01, 0.05, 0.3, 0.36, 0.4, 0.6, 5.9, 19.2)], [5, 5, 4, 4, 4, 3, 2, 1, 0], "from 5 to 36 percent the place is the fifth checkpoint")

    def test_since_settled_averages_from_the_fifth_checkpoint(self):
        mean, first = since_settled(CHECKPOINTS, LOSSES, WITHIN)
        self.assertEqual([first, near(mean, 5), round(loss(mean, ROWS), 4), mean == average(CHECKPOINTS[4:]), since_settled(CHECKPOINTS, LOSSES, 19.2) == (as_shipped(CHECKPOINTS), 0), near(since_settled(CHECKPOINTS, LOSSES, 5.9)[0])],
                         [4, [2.23625, -1.63375], 0.3227, True, True, [1.5464, -1.2691]], "the average of the eight checkpoints since the loss settled")

    def test_the_average_since_settled_is_lower_than_every_single_checkpoint(self):
        mean, first = since_settled(CHECKPOINTS, LOSSES, WITHIN)
        best = LOSSES.index(min(LOSSES))
        self.assertEqual([loss(mean, ROWS) < min(LOSSES), best + 1, round(min(LOSSES), 4), round(100 * (LOSSES[-1] - loss(mean, ROWS)) / LOSSES[-1], 1)], [True, 6, 0.3268, 6.0], "the best single checkpoint is the sixth, with 0.327; the average has 0.323, 6 percent under the last")
        self.assertEqual([[round(loss(since_settled(CHECKPOINTS, LOSSES, share)[0], ROWS), 4), loss(since_settled(CHECKPOINTS, LOSSES, share)[0], ROWS) < min(LOSSES)] for share in (0.0, 0.05, 0.3, 0.4, 0.6)],
                         [[0.3223, True], [0.3227, True], [0.3227, True], [0.3253, True], [0.329, False]], "with the third checkpoint in the average it is no longer better than the best single one")

    def test_average_agrees_with_one_made_another_way(self):
        rng = random.Random(1171)
        for case in range(200):
            many, wide = 1 + int(rng.random() * 9), 1 + int(rng.random() * 6)
            checkpoints = [[round(8 * rng.random() - 4, 3) for _ in range(wide)] for _ in range(many)]
            got, want = average(checkpoints), average_another_way(checkpoints)
            self.assertEqual(len(got), wide)
            for mine, other in zip(got, want):
                self.assertAlmostEqual(mine, other, places=12, msg=f"case {case}")

    def test_inputs_are_not_modified(self):
        checkpoints, rows, losses = [list(weights) for weights in CHECKPOINTS], list(ROWS), list(LOSSES)
        average(CHECKPOINTS)
        as_shipped(CHECKPOINTS)
        since_settled(CHECKPOINTS, LOSSES, WITHIN)
        settled(LOSSES, WITHIN)
        loss(CHECKPOINTS[0], ROWS)
        self.assertEqual([CHECKPOINTS, ROWS, LOSSES], [checkpoints, rows, losses])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its update replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def update(mean, count, checkpoint):")
        end = source.index("def kept_up_to_date(checkpoints, step):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: the mean of three checkpoints is [2.0, 1.0]; got [1.5, 2.0]\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.CHECKPOINTS, starter.ROWS, starter.FIRST, near(starter.kept_up_to_date(CHECKPOINTS[4:], starter.update)), starter.update([], 0, [4.0]), starter.update([4.0], 1, [2.0])],
                         [CHECKPOINTS, ROWS, 4, [2.2944, -1.8511], [4.0], [3.0]], "as shipped the first two checks pass: by halves the mean of one and of two checkpoints is right")

    def test_starter_check_catches_a_version_that_has_no_first_checkpoint(self):
        body = '''def update(mean, count, checkpoint):
    new = []
    for old, value in zip(mean, checkpoint):
        new.append(old + (value - old) / (count + 1))
    return new'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the mean of one checkpoint is that checkpoint; got []")

    def test_starter_check_catches_a_version_that_takes_the_newest_checkpoint_for_the_mean_of_two(self):
        body = '''def update(mean, count, checkpoint):
    if count == 0:
        return list(checkpoint)
    new = []
    for old, value in zip(mean, checkpoint):
        new.append(old + (value - old) / count)
    return new'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the mean of two checkpoints lies halfway between them; got [2.0, 0.0]")

    def test_starter_check_catches_a_version_that_changes_the_mean_it_was_given(self):
        body = '''def update(mean, count, checkpoint):
    if count == 0:
        return list(checkpoint)
    for place, value in enumerate(checkpoint):
        mean[place] += (value - mean[place]) / (count + 1)
    return mean'''
        self.assertEqual(self.first_line_of(body), "NOT OK: update leaves the mean it was given alone; it is now [2.0, 1.0]")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def update(mean, count, checkpoint):
    new = list(checkpoint)
    for place in range(len(mean)):
        new[place] = (mean[place] * count + new[place]) / (count + 1)
    return new'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_keeps_the_mean_up_to_date_so_that_every_checkpoint_counts_the_same(self):
        update, kept = practice_answer.update, practice_answer.kept_up_to_date
        given = [3.0, -1.0]
        first = [4.0, -2.0]
        self.assertEqual([update([], 0, first), update([], 0, first) is first, update([4.0, -2.0], 1, [2.0, 0.0]), update(given, 2, [0.0, 5.0]), given, kept([[1.0], [2.0], [4.0], [8.0]], update), kept([[7.0, 1.0]], update)],
                         [[4.0, -2.0], False, [3.0, -1.0], [2.0, 1.0], [3.0, -1.0], [3.75], [7.0, 1.0]], "the first mean is a copy of the first checkpoint, and not the checkpoint itself")
        mean = kept(CHECKPOINTS[4:], update)
        self.assertEqual([near(mean, 5), round(loss(mean, ROWS), 4), practice_answer.near(mean, average(CHECKPOINTS[4:])), practice_answer.near(kept(CHECKPOINTS, update), as_shipped(CHECKPOINTS))], [[2.23625, -1.63375], 0.3227, True, True],
                         "one mean and a count give the average of the worked example")
        rng = random.Random(1172)
        for case in range(100):
            checkpoints = [[round(8 * rng.random() - 4, 3) for _ in range(3)] for _ in range(1 + int(rng.random() * 12))]
            self.assertTrue(practice_answer.near(kept(checkpoints, update), average(checkpoints)), f"case {case}")

    def test_by_halves_the_newest_checkpoint_counts_for_a_half(self):
        halves, kept = practice_answer.by_halves, practice_answer.kept_up_to_date
        first = [4.0, -2.0]
        self.assertEqual([halves([], 0, first), halves([], 0, first) is first, halves([3.0, -1.0], 2, [0.0, 5.0]), kept([[1.0], [2.0], [4.0], [8.0]], halves), kept([[0.0], [0.0], [0.0], [8.0]], halves), kept([[8.0], [0.0], [0.0], [0.0]], halves)],
                         [[4.0, -2.0], False, [1.5, 2.0], [5.375], [4.0], [1.0]], "of four checkpoints the newest counts for a half and the oldest for an eighth")
        point = kept(CHECKPOINTS[4:], halves)
        self.assertEqual([near(point), round(loss(point, ROWS), 4), loss(point, ROWS) > loss(average(CHECKPOINTS[4:]), ROWS), loss(point, ROWS) < LOSSES[-1]], [[2.2944, -1.8511], 0.3257, True, True], "by halves the point lies between the last checkpoint and the average")
        self.assertEqual([practice_answer.near([1.0, 2.0], [1.0, 2.0 + 1e-12]), practice_answer.near([1.0], [1.0, 2.0]), practice_answer.near([1.0, 2.0], [1.0, 2.001]), practice_answer.near([2.0, 1.0], [1.0, 2.0]), practice_answer.near([], [])], [True, False, False, False, True])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import math", "# --- answer begins ---"), segment(source, "import math", "def update(mean, count, checkpoint):"))
        self.assertEqual(segment(answer, "def kept_up_to_date(checkpoints, step):"), segment(source, "def kept_up_to_date(checkpoints, step):"))
        self.assertEqual(segment(source, "# The two weights of the classifier", "def by_halves(mean, count, checkpoint):"), segment(solution, "# The two weights of the classifier", "def as_shipped(checkpoints):"), "the practice file has the checkpoints, the rows, the loss, and the average of the worked example")
        self.assertIn("        new.append((old + value) / 2)\n    return new\n\n\ndef kept_up_to_date", source)


def derive_trace():
    """Everything the animation shows, from the real functions: every
    checkpoint with its loss, the last one, the average of all, the place
    at which the loss settled, the average since then, the best single
    checkpoint, and the two ways of the practice variation. Numbers are
    rounded to six decimals."""
    def point(weights):
        return {"weights": [round(value, 6) for value in weights], "loss": round(loss(weights, ROWS), 6)}
    everything = as_shipped(CHECKPOINTS)
    mean, first = since_settled(CHECKPOINTS, LOSSES, WITHIN)
    tail = CHECKPOINTS[practice_answer.FIRST:]
    return {"within": WITHIN, "count": len(CHECKPOINTS), "rows": len(ROWS), "checkpoints": [point(weights) for weights in CHECKPOINTS], "last": point(CHECKPOINTS[-1]), "shipped": point(everything),
            "lowest": round(min(LOSSES), 6), "limit": round(min(LOSSES) * (1 + WITHIN), 6), "first": first, "rule": point(mean), "best": LOSSES.index(min(LOSSES)),
            "practice": {"first": practice_answer.FIRST, "running": point(practice_answer.kept_up_to_date(tail, practice_answer.update)), "halves": point(practice_answer.kept_up_to_date(tail, practice_answer.by_halves))}}


class AnimationFixtures(unittest.TestCase):
    def test_run_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "run.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"within": WITHIN, "checkpoints": CHECKPOINTS, "rows": [list(row) for row in ROWS], "practice": {"first": practice_answer.FIRST}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([trace["first"], trace["best"], trace["last"]["loss"], trace["shipped"], trace["rule"], trace["lowest"], trace["limit"], trace["practice"]["running"] == trace["rule"], trace["practice"]["halves"]],
                         [4, 5, 0.343242, {"weights": [0.816667, -0.9125], "loss": 0.428575}, {"weights": [2.23625, -1.63375], "loss": 0.322668}, 0.326787, 0.359466, True, {"weights": [2.294375, -1.851094], "loss": 0.325665}])


if __name__ == "__main__":
    unittest.main()
