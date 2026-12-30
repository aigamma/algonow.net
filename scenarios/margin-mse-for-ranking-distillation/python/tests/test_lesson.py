"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: both losses are compared to
twelve decimal places with the same arithmetic over exact fractions
(lesson_support.py). The seeded property checks and the comparison of what
each loss prefers live beside this file in test_measurements.py."""
import copy
import json
import math
import unittest
from decimal import ROUND_HALF_UP, Decimal
from fractions import Fraction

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


def derive_trace(teacher=TEACHER, student_a=STUDENT_A, student_b=STUDENT_B):
    """Everything the animation needs, from the real functions: the pairs of
    the teacher and of each student with their margins, both losses and the
    pairs in order for each student, and the practice answer's per-pair errors
    and worst pair for student b. Floats carry six decimals. The animation's
    JavaScript port must reproduce this exactly. The lesson's own pairs are the
    defaults; the further inputs pass their own."""
    def side(scores):
        return {"pairs": [list(pair) for pair in scores], "margins": [six(pos - neg) for pos, neg in scores], "inOrder": pairs_in_order(scores)}

    number, error = practice_answer.worst_pair(teacher, student_b)
    return {
        "teacher": side(teacher),
        "a": {**side(student_a), "scoreMse": six(score_mse(teacher, student_a)), "marginMse": six(margin_mse(teacher, student_a))},
        "b": {**side(student_b), "scoreMse": six(score_mse(teacher, student_b)), "marginMse": six(margin_mse(teacher, student_b))},
        "practice": {"errors": [six(value) for value in exact_margin_errors(teacher, student_b)], "worst": number, "worstError": six(error)},
    }


# Where the figure draws (visuals/marginModel.js): three columns, each one unit of scores wide, on a canvas 900 wide,
# in a monospace whose character is 0.62 em at most.
W = 900
COLUMN_X = [70, 356, 642]
SCALE_W = 170
EM = 0.62


def low_of(side):
    return math.floor(min(score for pair in side["pairs"] for score in pair))


def limits_broken(trace):
    """The Python mirror of refuse() in visuals/marginModel.js: the names of the
    limits a trace breaks, in the order refuse() checks them."""
    teacher, a, b = trace["teacher"], trace["a"], trace["b"]
    sides = [teacher, a, b]
    scores = [score for side in sides for pair in side["pairs"] for score in pair]
    checks = [
        ("pairs", not 3 <= len(teacher["pairs"]) <= 4),
        ("tenths", any(abs(score * 10 - round(score * 10)) > 1e-9 for score in scores)),
        ("scale", any(max(score for pair in side["pairs"] for score in pair) > low_of(side) + 1 + 1e-9 for side in sides)),
        ("teacher order", any(margin <= 0 for margin in teacher["margins"])),
        ("a gaps", a["margins"] != teacher["margins"]),
        ("a shift", len({six(pos - t_pos) for (pos, _), (t_pos, _) in zip(a["pairs"], teacher["pairs"])}) > 1),
        ("a scale", low_of(a) == low_of(teacher)),
        ("b scale", low_of(b) != low_of(teacher)),
        ("b gaps", any(3 * abs(round(margin * 10)) > round(t_margin * 10) for margin, t_margin in zip(b["margins"], teacher["margins"]))),
        ("b ranks", b["inOrder"] >= a["inOrder"]),
        ("shipped", b["scoreMse"] >= a["scoreMse"]),
        ("score tie", abs(((b["scoreMse"] * 10000) % 1) - 0.5) < 1e-6),
        ("worst tie", any(number != trace["practice"]["worst"] and error == trace["practice"]["errors"][trace["practice"]["worst"] - 1]
                          for number, error in enumerate(trace["practice"]["errors"], start=1))),
        ("ghost", any(COLUMN_X[2] + (pos - low_of(b)) * SCALE_W - t_margin * SCALE_W < COLUMN_X[1] + SCALE_W + 46 + 4
                      for (pos, _), t_margin in zip(b["pairs"], teacher["margins"]))),
        ("box", any(number == trace["practice"]["worst"] and COLUMN_X[2] + (pos - low_of(b)) * SCALE_W - t_margin * SCALE_W < COLUMN_X[2] - 8
                    for number, ((pos, _), t_margin) in enumerate(zip(b["pairs"], teacher["margins"]), start=1))),
        ("readout", SCALE_W + 46 - len(fixed(a["scoreMse"], 4)) * EM * 12 < len("score mse (shipped)") * EM * 10.5 + 4),
        ("label", 78 + len(f"scores from {low_of(teacher)} to {low_of(teacher) + 1}") * EM * 10.5 > W - COLUMN_X[2] - 4),
    ]
    return [name for name, broken in checks if broken]


def fixed(value, places):
    """A number as JavaScript's toFixed prints it: the exact value, half away from zero."""
    exact = Decimal(value.numerator) / Decimal(value.denominator) if isinstance(value, Fraction) else Decimal(value)
    return str(exact.quantize(Decimal(1).scaleb(-places), rounding=ROUND_HALF_UP))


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

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(limits_broken(derive_trace()), [], "the lesson's own pairs")
        self.assertEqual(len(inputs), 2)
        self.assertEqual(len(traces), 2)
        runs = []
        for data, stored in zip(inputs, traces):
            self.assertEqual(set(data), {"teacher", "a", "b"})
            teacher, student_a, student_b = (data[key] for key in ("teacher", "a", "b"))
            trace = derive_trace(teacher, student_a, student_b)
            self.assertEqual(stored, trace)
            self.assertEqual(limits_broken(trace), [])
            fractions = lambda scores: [[Fraction(str(score)) for score in pair] for pair in scores]  # noqa: E731
            t, a, b = fractions(teacher), fractions(student_a), fractions(student_b)
            # Student a is the teacher one shift away: every score off by the same number of tenths, so the loss that
            # shipped is the shift squared and the margin loss is nothing.
            shift = a[0][0] - t[0][0]
            self.assertEqual([[x - y for x, y in zip(pa, pt)] for pa, pt in zip(a, t)], [[shift, shift]] * len(t))
            self.assertEqual((exact_score_mse(teacher, student_a), exact_margin_mse(teacher, student_a)), (shift ** 2, 0))
            # Every number the figure prints, against exact fractions, rounded the way JavaScript's toFixed rounds.
            for key, scores in (("teacher", t), ("a", a), ("b", b)):
                self.assertEqual([fixed(pos - neg, 2) for pos, neg in scores], [fixed(margin, 2) for margin in trace[key]["margins"]])
                self.assertEqual(sum(pos > neg for pos, neg in scores), trace[key]["inOrder"])
            self.assertEqual(fixed(shift ** 2, 4), fixed(trace["a"]["scoreMse"], 4))
            self.assertEqual(fixed(exact_score_mse(teacher, student_b), 4), fixed(trace["b"]["scoreMse"], 4))
            self.assertEqual(fixed(exact_margin_mse(teacher, student_b), 4), fixed(trace["b"]["marginMse"], 4))
            errors = exact_margin_errors(teacher, student_b)
            self.assertEqual([fixed(error, 4) for error in errors], [fixed(error, 4) for error in trace["practice"]["errors"]])
            self.assertEqual(fixed(sum(errors), 4), fixed(sum(trace["practice"]["errors"]), 4), "the practice caption's total")
            worst = max(range(len(errors)), key=lambda index: (errors[index], -index))
            self.assertEqual((worst + 1, errors.count(errors[worst])), (trace["practice"]["worst"], 1), "one pair costs the most")
            largest = max(abs(x - y) for pb, pt in zip(b, t) for x, y in zip(pb, pt))
            self.assertEqual(fixed(largest, 2), fixed(max(abs(x - y) for pb, pt in zip(student_b, teacher) for x, y in zip(pb, pt)), 2))
            runs.append(trace)
        # What the further inputs show that the lesson's own cannot: three queries, a student a below the teacher and one
        # a fractional shift away, a student b that reverses a pair, ranks one pair or none, and costs the most late.
        lesson = derive_trace()
        every = [lesson, *runs]
        self.assertEqual([len(run["teacher"]["pairs"]) for run in every], [4, 3, 4])
        self.assertEqual([six(run["a"]["pairs"][0][0] - run["teacher"]["pairs"][0][0]) for run in every], [5.0, -3.0, 2.5])
        self.assertEqual([low_of(run["a"]) for run in every], [5, -3, 3])
        self.assertEqual([run["teacher"]["margins"] for run in runs], [[0.5, 0.3, 0.6], [0.3, 0.2, 0.3, 0.5]])
        self.assertEqual([(run["a"]["scoreMse"], run["a"]["marginMse"], run["a"]["inOrder"]) for run in runs], [(9.0, 0.0, 3), (6.25, 0.0, 4)])
        self.assertEqual([(run["b"]["margins"], run["b"]["scoreMse"], run["b"]["marginMse"], run["b"]["inOrder"]) for run in runs],
                         [([0.0, 0.1, -0.1], 0.066667, 0.26, 1), ([0.0, 0.0, -0.1, 0.0], 0.0425, 0.135, 0)])
        self.assertEqual([run["practice"] for run in runs], [{"errors": [0.25, 0.04, 0.49], "worst": 3, "worstError": 0.49},
                                                             {"errors": [0.09, 0.04, 0.16, 0.25], "worst": 4, "worstError": 0.25}])
        self.assertEqual([min(run["b"]["margins"]) for run in every], [0.0, -0.1, -0.1])
        # The largest difference the losses caption names: the lesson's 0.30, then 0.40 from an other passage in input 2
        # and from a relevant passage in input 3, so a caption reading either side alone is wrong on one of them.
        side = lambda run, place: max(abs(pb[place] - pt[place]) for pb, pt in zip(run["b"]["pairs"], run["teacher"]["pairs"]))  # noqa: E731
        self.assertEqual([[fixed(side(run, place), 2) for place in (0, 1)] for run in every], [["0.30", "0.30"], ["0.30", "0.40"], ["0.40", "0.20"]])

        # Each limit at its edge: an edit that just fits and one that just breaks it.
        def broken_after(index, change_trace=None, change_data=None):
            data = copy.deepcopy(inputs[index])
            if change_data:
                change_data(data)
            trace = derive_trace(data["teacher"], data["a"], data["b"]) if change_data else copy.deepcopy(runs[index])
            if change_trace:
                change_trace(trace)
            return limits_broken(trace)

        def drop(pair):
            return lambda data: [scores.pop(pair) for scores in data.values()]

        def shifted(by):
            return lambda data: data.update(a=[[round(score + by, 1) for score in pair] for pair in data["teacher"]])

        def gap(pair, value):
            return lambda trace: [trace[key]["margins"].__setitem__(pair, value) for key in ("teacher", "a")]

        self.assertEqual(broken_after(0), [])
        self.assertEqual(broken_after(0, change_data=drop(1)), ["pairs"], "two pairs move for 5.3 seconds")
        self.assertEqual(broken_after(1, change_data=lambda data: [data[key].append(pair) for key, pair in
                                                                   (("teacher", [0.8, 0.5]), ("a", [3.3, 3.0]), ("b", [0.7, 0.7]))]), ["pairs"], "five pairs")
        self.assertEqual(broken_after(0, lambda trace: trace["teacher"]["pairs"][0].__setitem__(1, 0.2)), [])
        self.assertEqual(broken_after(0, lambda trace: trace["teacher"]["pairs"][0].__setitem__(1, 0.15)), ["tenths"])
        self.assertEqual(broken_after(0, lambda trace: trace["b"]["pairs"][2].__setitem__(1, 1.0)), [])
        self.assertEqual(broken_after(0, lambda trace: trace["b"]["pairs"][2].__setitem__(1, 1.1)), ["scale"])
        self.assertEqual(broken_after(0, gap(0, 0.1)), [])
        self.assertEqual(broken_after(0, gap(0, 0.0)), ["teacher order"])
        self.assertEqual(broken_after(0, lambda trace: trace["a"]["margins"].__setitem__(1, 0.4)), ["a gaps"])
        self.assertEqual(broken_after(0, lambda trace: trace["a"]["pairs"][0].__setitem__(0, -2.3)), ["a shift"])
        self.assertEqual(broken_after(1, change_data=shifted(0.5)), [], "0.5 higher is another scale, from 1 to 2")
        self.assertEqual(broken_after(1, lambda trace: trace["a"].update(pairs=copy.deepcopy(trace["teacher"]["pairs"]))), ["a scale"])
        self.assertEqual(broken_after(0, lambda trace: trace["b"].update(pairs=[[round(score - 1, 1) for score in pair] for pair in trace["b"]["pairs"]])), ["b scale"])
        self.assertEqual(broken_after(0, lambda trace: trace["b"]["margins"].__setitem__(2, -0.2)), [], "a third of 0.60")
        self.assertEqual(broken_after(0, lambda trace: trace["b"]["margins"].__setitem__(2, -0.3)), ["b gaps"])
        self.assertEqual(broken_after(0, lambda trace: trace["b"]["margins"].__setitem__(1, 0.2)), ["b gaps"], "0.10 is already a third of 0.30")
        self.assertEqual(broken_after(0, lambda trace: trace["b"].update(inOrder=2)), [])
        self.assertEqual(broken_after(0, lambda trace: trace["b"].update(inOrder=3)), ["b ranks"])
        self.assertEqual(broken_after(0, lambda trace: trace["b"].update(scoreMse=8.9999)), [])
        self.assertEqual(broken_after(0, lambda trace: trace["b"].update(scoreMse=9.0)), ["shipped"])
        self.assertEqual(broken_after(0, lambda trace: trace["b"].update(scoreMse=0.066651)), [])
        self.assertEqual(broken_after(0, lambda trace: trace["b"].update(scoreMse=0.06665)), ["score tie"])
        self.assertEqual(broken_after(0, lambda trace: trace["practice"]["errors"].__setitem__(0, 0.48)), [])
        self.assertEqual(broken_after(0, lambda trace: trace["practice"]["errors"].__setitem__(0, 0.49)), ["worst tie"])
        # The teacher's margin over student b's first pair starts at 576.04, 4 px clear of student a's margins, which end
        # at 572, and at 575.87 it comes closer; over the third pair, the one the practice box rings, it starts inside
        # the box at 634.01 and outside at 633.84. The first pair's outline already starts left of the box's edge, at
        # 625, as the lesson's own third does: only the ringed pair is held inside.
        self.assertEqual(broken_after(0, gap(0, 0.788)), [])
        self.assertEqual(broken_after(0, gap(0, 0.789)), ["ghost"])
        self.assertEqual(broken_after(0, gap(2, 0.747)), [])
        self.assertEqual(broken_after(0, gap(2, 0.748)), ["box"])
        # Student a 999.9 higher than the teacher would read 999800.0100, eleven characters beside its title;
        # 1000 higher reads 1000000.0000, twelve. The teacher's scale from 99999 to 100000 is 27 characters and ends
        # 0.23 px inside its room; from 100000 to 100001 it is 28.
        self.assertEqual(broken_after(0, change_data=shifted(999.9)), [])
        self.assertEqual(broken_after(0, change_data=shifted(1000)), ["readout"])

        def lift(by):
            return lambda trace: [trace[key].update(pairs=[[round(score + by, 1) for score in pair] for pair in trace[key]["pairs"]]) for key in ("teacher", "b")]

        self.assertEqual(broken_after(0, lift(99999)), [])
        self.assertEqual(broken_after(0, lift(100000)), ["label"])


if __name__ == "__main__":
    unittest.main()
