"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every gain is compared with
one made another way, in exact fractions. That the runs of the lesson are real
runs of a student, and how far each way of reading them lies from the truth,
is measured beside this file in test_measurements.py."""
import json
import random
import unittest
from fractions import Fraction

from label_curve import practice_answer, starter
from label_curve.solution import GOLD, LEAST, RUNS, TICKETS, gained_once, gains, mean, parts, percent
from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone


def gains_another_way(runs, gold=GOLD):
    """The gain of each doubling in exact fractions: the mean of each size
    as a fraction of whole numbers, and the difference as a percentage."""
    sizes = sorted(runs)
    exact = [Fraction(sum(runs[size]), len(runs[size])) for size in sizes]
    return [(sizes[place], sizes[place + 1], (exact[place + 1] - exact[place]) * 100 / gold) for place in range(len(sizes) - 1)]


def seeded_runs(rng):
    """A made-up curve: a few sizes, each the double of the one before,
    with 8, 4, 2, and so on down to 1 runs of whole right answers."""
    count = rng.randint(2, 5)
    first = rng.choice([50, 100, 400])
    return {first * 2 ** place: [rng.randint(300, 950) for _ in range(2 ** (count - 1 - place))] for place in range(count)}


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_the_runs_of_four_sizes_each_the_double_of_the_one_before(self):
        sizes = sorted(RUNS)
        self.assertEqual([sizes, [len(RUNS[size]) for size in sizes], [size * len(RUNS[size]) for size in sizes], GOLD, LEAST, len(TICKETS)], [[400, 800, 1600, 3200], [8, 4, 2, 1], [3200] * 4, 1000, 1.0, 8],
                         "every size uses each of the 3,200 labels exactly once")
        self.assertTrue(all(type(score) is int and 0 <= score <= GOLD for scores in RUNS.values() for score in scores), "a run is a whole number of right answers")
        self.assertEqual([[min(RUNS[size]), max(RUNS[size])] for size in sizes], [[734, 788], [778, 804], [809, 829], [835, 835]], "students of one size lie up to 5.4 points apart")
        self.assertTrue(max(RUNS[400]) > min(RUNS[800]) and max(RUNS[800]) < min(RUNS[1600]), "one run with 400 labels beats one run with 800")

    def test_the_python_constructs_do_what_the_page_says(self):
        sizes = [400, 800, 1600, 3200]
        self.assertEqual([list(zip(sizes, sizes[1:])), list(zip([7], [7][1:])), sorted({3200: 1, 400: 2, 1600: 3}), list(range(0, 8, 2)), list(range(0, 6, 3))],
                         [[(400, 800), (800, 1600), (1600, 3200)], [], [400, 1600, 3200], [0, 2, 4, 6], [0, 3]], "a list zipped with its own tail gives each item with the next one; sorted on a dictionary gives its keys in order")
        self.assertEqual([TICKETS[2:4], TICKETS[6:99], sizes[-1], sizes[-2], sum([829, 809]) / len([829, 809]), min([829, 809]), max([829, 809])], [["t3", "t4"], ["t7", "t8"], 3200, 1600, 819.0, 809, 829])
        self.assertEqual([f"{1.6:+.1f}", f"{-0.4:+.1f}", f"{1000:,}", f"{'ab':<4}|", f"{81.9:<6.1f}|", "buy" if 1.0 >= LEAST else "stop"], ["+1.6", "-0.4", "1,000", "ab  |", "81.9  |", "buy"],
                         "a plus sign in a format shows the sign of a gain, and a comma groups thousands")

    def test_parts_cuts_a_list_into_equal_parts_in_order(self):
        self.assertEqual([parts(TICKETS, 2), parts(TICKETS, 4), parts(TICKETS, 8), parts(TICKETS, 1)],
                         [[["t1", "t2", "t3", "t4"], ["t5", "t6", "t7", "t8"]], [["t1", "t2"], ["t3", "t4"], ["t5", "t6"], ["t7", "t8"]], [[ticket] for ticket in TICKETS], [TICKETS]])
        self.assertEqual([parts(TICKETS, 3), parts(TICKETS, 5), parts(["t1"], 1)], [[["t1", "t2"], ["t3", "t4"], ["t5", "t6"]], [["t1"], ["t2"], ["t3"], ["t4"], ["t5"]], [["t1"]]],
                         "what is left over at the end is not used, so that all parts have the same size")
        for items, count in ((TICKETS, 9), (TICKETS, 0), (TICKETS, -2), ([], 1)):
            with self.assertRaisesRegex(ValueError, f"{len(items)} items cannot be cut into {count} parts"):
                parts(items, count)
        labels = list(range(3200))
        for count in (1, 2, 4, 8):
            cut = parts(labels, count)
            self.assertEqual([len(cut), [len(part) for part in cut] == [3200 // count] * count, [label for part in cut for label in part] == labels], [count, True, True], "every label is in exactly one part")
        self.assertEqual([[part[0] for part in parts(labels, 8)][::2], [part[0] for part in parts(labels, 4)]], [[0, 800, 1600, 2400]] * 2, "every quarter is two eighths, so the parts of one size lie inside the parts of the next")

    def test_what_shipped_is_one_run_of_the_whole_after_the_first_run_of_the_half(self):
        self.assertAlmostEqual(gained_once(RUNS), 0.6, places=9)
        self.assertEqual([round(gained_once({400: [700, 100], 800: [750]}), 9), round(gained_once({400: [700, 999], 800: [750]}), 9), round(gained_once({800: [750, 0], 400: [700], 200: [1, 2, 3, 4]}), 9)], [5.0, 5.0, 5.0],
                         "only the first run of each of the two largest sizes is looked at")
        swapped = dict(RUNS)
        swapped[1600] = [809, 829]
        self.assertAlmostEqual(gained_once(swapped), 2.6, places=9, msg="with the other half first, the same labels say 2.6 points and not 0.6")

    def test_gains_takes_the_mean_of_every_run_of_each_size(self):
        self.assertEqual([(small, large, round(gain, 9)) for small, large, gain in gains(RUNS)], [(400, 800, 3.1125), (800, 1600, 2.525), (1600, 3200, 1.6)])
        self.assertEqual([mean(RUNS[400]), mean(RUNS[800]), mean(RUNS[1600]), mean(RUNS[3200]), percent(819), percent(835), percent(0), percent(GOLD)], [762.625, 793.75, 819.0, 835.0, 81.9, 83.5, 0.0, 100.0])
        rng = random.Random(10700)
        for _ in range(300):
            runs = seeded_runs(rng)
            ours, theirs = gains(runs), gains_another_way(runs)
            self.assertEqual([(small, large) for small, large, gain in ours], [(small, large) for small, large, gain in theirs])
            for (small, large, gain), (_, _, exact) in zip(ours, theirs):
                self.assertAlmostEqual(gain, float(exact), places=9, msg=str(runs))
            self.assertAlmostEqual(sum(gain for small, large, gain in ours), percent(mean(runs[max(runs)]) - mean(runs[min(runs)])), places=9, msg="the gains of all doublings add up to the way from the first size to the last")

    def test_the_order_of_the_runs_changes_what_shipped_and_not_the_rule(self):
        rng = random.Random(10701)
        once = set()
        for _ in range(50):
            shuffled = {size: rng.sample(scores, len(scores)) for size, scores in RUNS.items()}
            for (small, large, gain), (_, _, exact) in zip(gains(shuffled), gains_another_way(RUNS)):
                self.assertAlmostEqual(gain, float(exact), places=9)
            once.add(round(gained_once(shuffled), 9))
        self.assertEqual(sorted(once), [0.6, 2.6], "which half was trained first decides what shipped says: 0.6 points or 2.6")

    def test_on_the_lesson_runs_the_two_answers_differ(self):
        once = gained_once(RUNS)
        small, large, gain = gains(RUNS)[-1]
        self.assertEqual([round(once, 9), (small, large), round(gain, 9), once >= LEAST, gain >= LEAST], [0.6, (1600, 3200), 1.6, False, True], "as shipped the plan is dropped, and by the rule the next 3,200 labels are bought")
        self.assertEqual([RUNS[1600][0], RUNS[1600][1], RUNS[3200][0]], [829, 809, 835], "the first half was the lucky one: 82.9 where the other half has 80.9")

    def test_the_table_in_the_output_is_the_one_made_another_way(self):
        lines = expected("expected-output.txt").splitlines()
        self.assertEqual([lines[0], lines[1], lines[2], lines[4], lines[6].split(), len(lines), lines[-1]],
                         ["the cut, shown on 8 tickets:", "  2 parts: [['t1', 't2', 't3', 't4'], ['t5', 't6', 't7', 't8']]", "  4 parts: [['t1', 't2'], ['t3', 't4'], ['t5', 't6'], ['t7', 't8']]",
                          "accuracy on 1,000 gold tickets, in percent, for a student trained on each part", ["labels", "runs", "lowest", "mean", "highest"], 21, "OK"])
        for row, size in zip(lines[7:11], sorted(RUNS)):
            scores = RUNS[size]
            exact = [Fraction(min(scores) * 100, GOLD), Fraction(sum(scores) * 100, len(scores) * GOLD), Fraction(max(scores) * 100, GOLD)]
            self.assertEqual(row.split(), [str(size), str(len(scores))] + [f"{float(value):.1f}" for value in exact])
            self.assertTrue(all(abs(value * 100 % 10 - 5) > Fraction(1, 100) for value in exact), "no number of the table sits on a rounding edge")
        self.assertEqual(lines[12].split(), ["doubling", "gained"])
        for row, (small, large, exact) in zip(lines[13:16], gains_another_way(RUNS)):
            self.assertEqual(row, f"{f'{small} to {large}':<16}{float(exact):+.1f} points")
            self.assertGreater(abs(exact * 100 % 10 - 5), Fraction(1, 100), "no gain sits on a rounding edge")
        self.assertEqual(lines[17:19], ["as shipped: one run of 3200 after one run of 1600: +0.6 points: stop", "by the rule: the mean of each size: +1.6 points: buy the next 3200 labels"])

    def test_sizes_are_read_in_order_and_a_size_with_one_run_is_its_own_mean(self):
        mixed = {3200: [835], 400: RUNS[400], 1600: [829, 809], 800: RUNS[800]}
        self.assertEqual([gains(mixed), gained_once(mixed)], [gains(RUNS), gained_once(RUNS)], "the order in which the sizes were written down does not matter")
        self.assertEqual([(small, large, round(gain, 9)) for small, large, gain in gains({100: [500], 200: [600]})], [(100, 200, 10.0)])

    def test_the_rule_has_its_limits(self):
        self.assertEqual([gains({3200: [835]}), [round(gain, 9) for small, large, gain in gains({100: [600], 200: [590]})], [round(gain, 9) for small, large, gain in gains({100: [600, 500], 200: [550]})]], [[], [-1.0], [0.0]],
                         "with one size there is no doubling; and the largest size has one run, so its luck is in the last gain, which can come out under zero")
        with self.assertRaises(IndexError):
            gained_once({3200: [835]})
        self.assertEqual(round(gains({100: [500], 300: [600]})[0][2], 9), 10.0, "the sizes are taken as they are: nothing checks that one is the double of the other")

    def test_inputs_are_not_modified(self):
        before = {size: list(scores) for size, scores in RUNS.items()}
        tickets = list(TICKETS)
        gains(RUNS)
        gained_once(RUNS)
        cut = parts(TICKETS, 4)
        cut[0].append("t9")
        self.assertEqual([RUNS, TICKETS, list(RUNS)], [before, tickets, [400, 800, 1600, 3200]])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its enough replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def enough(runs, least):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: from 200 to 400 the gain is half a point, so 200 were enough; got 400\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.enough(starter.RUNS, starter.LEAST), starter.LEAST, starter.RUNS == RUNS, starter.gains(RUNS) == gains(RUNS)], [3200, 2.0, True, True], "as shipped every label was needed")

    def test_starter_check_catches_a_version_that_gives_the_largest_size_when_no_doubling_is_under_the_bar(self):
        body = '''def enough(runs, least):
    for small, large, gain in gains(runs):
        if gain < least:
            return small
    return sorted(runs)[-1]'''
        self.assertEqual(self.first_line_of(body), "NOT OK: every doubling gained 10 points, so None; got 400")

    def test_starter_check_catches_a_version_that_gives_the_last_doubling_under_the_bar(self):
        body = '''def enough(runs, least):
    found = None
    for small, large, gain in gains(runs):
        if gain < least:
            found = small
    return found'''
        self.assertEqual(self.first_line_of(body), "NOT OK: two doublings gained too little, and the first one counts: 100; got 400")

    def test_starter_check_catches_a_version_that_counts_a_gain_at_the_bar_as_too_little(self):
        body = '''def enough(runs, least):
    for small, large, gain in gains(runs):
        if gain <= least:
            return small
    return None'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a doubling that gained exactly the bar was worth it, so None; got 100")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def enough(runs, least):
    sizes = sorted(runs)
    for place in range(1, len(sizes)):
        before = sum(runs[sizes[place - 1]]) / len(runs[sizes[place - 1]])
        after = sum(runs[sizes[place]]) / len(runs[sizes[place]])
        if 100 * (after - before) / GOLD < least:
            return sizes[place - 1]
    return None'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_the_size_before_the_first_doubling_under_the_bar(self):
        enough = practice_answer.enough
        self.assertEqual([enough(RUNS, least) for least in (0.5, 1.0, 1.6, 1.7, 2.0, 2.525, 2.6, 3.2, 99.0)], [None, None, None, 1600, 1600, 1600, 800, 400, 400],
                         "the higher the bar, the fewer labels were enough; a gain that is exactly the bar was worth it")
        self.assertEqual([enough({3200: [835]}, 1.0), enough({100: [600], 200: [590]}, 0.0), enough({100: [600], 200: [600]}, 0.0), practice_answer.LEAST, practice_answer.RUNS == RUNS], [None, 100, None, 2.0, True],
                         "with one size there is no doubling to judge; a doubling that lost points is under a bar of zero")
        rng = random.Random(10702)
        for _ in range(300):
            runs = seeded_runs(rng)
            least = rng.choice([0.0, 1.0, 2.5, 5.0, 20.0])
            under = [small for small, large, exact in gains_another_way(runs) if exact < Fraction(least)]
            self.assertEqual(enough(runs, least), under[0] if under else None, str(runs))

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def enough(runs, least):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertEqual(segment(source, "def gains(runs):", "def enough(runs, least):"), segment(solution, "def gains(runs):", 'if __name__ == "__main__":'), "the practice file has the gains of the worked example")
        self.assertIn("    return sorted(runs)[-1]\n", source)


def derive_trace():
    """Everything the animation shows, from the real functions: the runs of
    each size with their lowest, mean, and highest, the gain of each
    doubling, what shipped, both answers, the cut, and the practice
    variation."""
    sizes = sorted(RUNS)
    once = gained_once(RUNS)
    steps = [[small, large, gain] for small, large, gain in gains(RUNS)]
    return {"gold": GOLD, "least": LEAST,
            "rows": [{"size": size, "runs": RUNS[size], "low": percent(min(RUNS[size])), "mean": percent(mean(RUNS[size])), "high": percent(max(RUNS[size]))} for size in sizes],
            "steps": steps, "once": once, "onceFrom": percent(RUNS[sizes[-2]][0]), "onceTo": percent(RUNS[sizes[-1]][0]), "shippedBuys": once >= LEAST, "ruleBuys": steps[-1][2] >= LEAST,
            "cut": [[count, parts(TICKETS, count)] for count in (2, 4)],
            "practice": {"least": practice_answer.LEAST, "enough": practice_answer.enough(RUNS, practice_answer.LEAST), "atTheBar": practice_answer.enough(RUNS, LEAST), "shipped": starter.enough(RUNS, starter.LEAST)}}


class AnimationFixtures(unittest.TestCase):
    def test_runs_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "runs.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"runs": [[size, RUNS[size]] for size in sorted(RUNS)], "gold": GOLD, "least": LEAST, "tickets": TICKETS, "practice": {"least": practice_answer.LEAST}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([[row["size"] for row in trace["rows"]], [round(row["mean"], 4) for row in trace["rows"]], [round(step[2], 4) for step in trace["steps"]], round(trace["once"], 9), trace["onceFrom"], trace["onceTo"], trace["shippedBuys"], trace["ruleBuys"], trace["practice"]],
                         [[400, 800, 1600, 3200], [76.2625, 79.375, 81.9, 83.5], [3.1125, 2.525, 1.6], 0.6, 82.9, 83.5, False, True, {"least": 2.0, "enough": 1600, "atTheBar": None, "shipped": 3200}])


if __name__ == "__main__":
    unittest.main()
