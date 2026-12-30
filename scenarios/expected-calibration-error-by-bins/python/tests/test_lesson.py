"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the bins, the table, and the
error are compared with the same arithmetic over exact fractions
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import math
import unittest
from fractions import Fraction

from lesson_support import FIXTURES, PACKAGE, exact, exact_bin, exact_equal_count_error, exact_error, exact_table, expected, run_alone, run_source_alone
from calibration_error import practice_answer
from calibration_error.solution import BINS, PREDICTIONS, bin_index, calibration_table, expected_calibration_error


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_predictions_whose_averages_agree(self):
        self.assertEqual((len(PREDICTIONS), BINS), (12, 5))
        right = sum(1 for _, was_right in PREDICTIONS if was_right)
        self.assertEqual(right, 8)
        self.assertEqual(sum(exact(confidence) for confidence, _ in PREDICTIONS), 8, "the confidences add up to the number right, exactly")
        self.assertEqual(len({confidence for confidence, _ in PREDICTIONS}), 12, "no two confidences are equal")
        for confidence, _ in PREDICTIONS:
            self.assertTrue(confidence == 1.0 or (exact(confidence) * BINS).denominator != 1, "no confidence sits on an inner edge of a bin")
        self.assertIn(1.0, [confidence for confidence, _ in PREDICTIONS], "one confidence is exactly 1.0, the case the last bin has to take")

    def test_bin_index_maps_a_confidence_to_its_bin(self):
        cases = [(0.0, 0), (0.19, 0), (0.2, 1), (0.42, 2), (0.6, 3), (0.799, 3), (0.8, 4), (0.999, 4), (1.0, 4)]
        self.assertEqual([bin_index(confidence, 5) for confidence, _ in cases], [index for _, index in cases])
        self.assertEqual([bin_index(confidence, 1) for confidence, _ in cases], [0] * len(cases))
        self.assertEqual([bin_index(value, 10) for value in (0.3, 0.7, 0.95, 1.0)], [3, 7, 9, 9])

    def test_bin_index_survives_products_that_land_a_hair_under_a_whole_number(self):
        self.assertEqual(int(0.29 * 100), 28, "the float product is 28.999999999999996, and int cuts it down")
        self.assertEqual(bin_index(0.29, 100), 29)
        self.assertEqual(bin_index(0.58, 50), 29)
        for bins in range(1, 101):
            for hundredth in range(0, 101):
                self.assertEqual(bin_index(hundredth / 100, bins), exact_bin(hundredth / 100, bins), f"{hundredth / 100} with {bins} bins")

    def test_the_calibration_table_of_the_lesson(self):
        table = calibration_table(PREDICTIONS, BINS)
        self.assertEqual([row["count"] for row in table], [0, 0, 4, 4, 4])
        self.assertEqual(table[0], {"count": 0, "confidence": None, "accuracy": None})
        for row, (confidence, accuracy) in zip(table[2:], [(0.45, 0.75), (0.675, 0.75), (0.875, 0.5)], strict=True):
            self.assertAlmostEqual(row["confidence"], confidence, places=12)
            self.assertAlmostEqual(row["accuracy"], accuracy, places=12)
        for row, wanted in zip(table, exact_table(PREDICTIONS, BINS), strict=True):
            if wanted is None:
                self.assertEqual(row["count"], 0)
            else:
                self.assertEqual(row["count"], wanted[0])
                self.assertAlmostEqual(row["confidence"], float(wanted[1]), places=12)
                self.assertAlmostEqual(row["accuracy"], float(wanted[2]), places=12)

    def test_the_expected_calibration_error_of_the_lesson(self):
        self.assertAlmostEqual(expected_calibration_error(PREDICTIONS, BINS), 0.25, places=12)
        self.assertEqual(exact_error(PREDICTIONS, BINS), Fraction(1, 4))
        self.assertLess(expected_calibration_error(PREDICTIONS, 1), 1e-12)
        self.assertEqual(exact_error(PREDICTIONS, 1), 0, "with one bin the two errors cancel exactly")
        for bins in range(1, 21):
            self.assertAlmostEqual(expected_calibration_error(PREDICTIONS, bins), float(exact_error(PREDICTIONS, bins)), places=12)

    def test_one_bin_is_the_gap_between_two_averages(self):
        for predictions in (PREDICTIONS, [(0.9, True), (0.9, False)], [(0.2, True)], [(0.6, False), (0.7, True), (0.95, True)]):
            mean = sum(confidence for confidence, _ in predictions) / len(predictions)
            accuracy = sum(1 for _, right in predictions if right) / len(predictions)
            self.assertAlmostEqual(expected_calibration_error(predictions, 1), abs(mean - accuracy), places=12)
        self.assertAlmostEqual(expected_calibration_error([(0.9, True), (0.9, False)], 5), 0.4, places=12)
        self.assertAlmostEqual(expected_calibration_error([(1.0, True), (0.0, False)], 10), 0.0, places=12, msg="sure and right, sure and wrong the other way: no error")

    def test_invalid_inputs_are_rejected(self):
        for confidence in (1.2, -0.1):
            with self.assertRaises(ValueError) as caught:
                bin_index(confidence, BINS)
            self.assertEqual(str(caught.exception), f"confidence {confidence} is not between 0 and 1")
            with self.assertRaises(ValueError):
                expected_calibration_error([(0.5, True), (confidence, False)], BINS)
        with self.assertRaises(ValueError) as caught:
            expected_calibration_error([], BINS)
        self.assertEqual(str(caught.exception), "no predictions")
        for bins in (0, -3):
            with self.assertRaises(ValueError) as caught:
                calibration_table(PREDICTIONS, bins)
            self.assertEqual(str(caught.exception), "bins must be at least 1")
            with self.assertRaises(ValueError):
                expected_calibration_error(PREDICTIONS, bins)

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(PREDICTIONS)
        calibration_table(PREDICTIONS, BINS)
        expected_calibration_error(PREDICTIONS, BINS)
        practice_answer.equal_count_ece(PREDICTIONS, 4)
        self.assertEqual(PREDICTIONS, before, "sorted returns a new list, so the ticket order is kept")
        self.assertEqual(calibration_table([], 3), [{"count": 0, "confidence": None, "accuracy": None}] * 3)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its equal_count_ece replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def equal_count_ece(predictions, bins):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: with 4 bins of 3 predictions expected 0.153; got 0.250\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_does_not_sort(self):
        unsorted = '''def equal_count_ece(predictions, bins):
    size = len(predictions) // bins
    error = 0.0
    for start in range(0, len(predictions), size):
        group = predictions[start:start + size]
        error += len(group) / len(predictions) * expected_calibration_error(group, 1)
    return error'''
        result = run_source_alone(self.edited_starter(unsorted))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: with 4 bins of 3 predictions expected 0.153; got 0.035")
        self.assertEqual(result.stderr, "")

    def test_starter_check_catches_a_version_that_accepts_an_uneven_split(self):
        uneven = '''def equal_count_ece(predictions, bins):
    ordered = sorted(predictions)
    size = max(1, len(ordered) // bins)
    error = 0.0
    for start in range(0, len(ordered), size):
        group = ordered[start:start + size]
        error += len(group) / len(ordered) * expected_calibration_error(group, 1)
    return error'''
        result = run_source_alone(self.edited_starter(uneven))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: 12 predictions do not split into 5 equal bins, so that call has to raise ValueError")
        self.assertEqual(result.stderr, "")

    def test_a_version_with_its_own_sums_also_prints_the_expected_output(self):
        summed = '''def equal_count_ece(predictions, bins):
    if not predictions or bins < 1 or len(predictions) % bins != 0:
        raise ValueError("the predictions do not split into equal bins")
    ordered = sorted(predictions)
    size = len(ordered) // bins
    error = 0.0
    for start in range(0, len(ordered), size):
        confidence = 0.0
        right_count = 0
        for value, right in ordered[start:start + size]:
            confidence += value
            right_count += right
        error += size / len(ordered) * abs(confidence / size - right_count / size)
    return error'''
        result = run_source_alone(self.edited_starter(summed))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_measures_over_bins_of_equal_count(self):
        wanted = {1: 0.0, 2: 0.153333, 3: 0.25, 4: 0.153333, 6: 0.296667, 12: 0.465}
        for bins, value in wanted.items():
            self.assertAlmostEqual(practice_answer.equal_count_ece(PREDICTIONS, bins), value, places=6)
            self.assertAlmostEqual(practice_answer.equal_count_ece(PREDICTIONS, bins), float(exact_equal_count_error(PREDICTIONS, bins)), places=12)
        self.assertEqual(exact_equal_count_error(PREDICTIONS, 4), Fraction(23, 150))
        self.assertAlmostEqual(practice_answer.equal_count_ece(PREDICTIONS[::-1], 4), practice_answer.equal_count_ece(PREDICTIONS, 4), places=12, msg="the order of the tickets does not matter")
        for bins in (5, 7, 0, -1, 24):
            with self.assertRaises(ValueError):
                practice_answer.equal_count_ece(PREDICTIONS, bins)
        with self.assertRaises(ValueError) as caught:
            practice_answer.equal_count_ece(PREDICTIONS, 5)
        self.assertEqual(str(caught.exception), "12 predictions do not split into 5 equal bins")
        with self.assertRaises(ValueError) as caught:
            practice_answer.equal_count_ece([], 3)
        self.assertEqual(str(caught.exception), "no predictions")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "# One prediction per ticket"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def equal_count_ece"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, first, "def equal_count_ece"), segment(solution, first, 'if __name__ == "__main__":'),
                         "the practice runs on the same predictions with the same three functions")


def six(value):
    return round(float(value), 6)


PRACTICE_BINS = 4


def derive_trace(predictions=PREDICTIONS, bins=BINS, practice_bins=PRACTICE_BINS):
    """Everything the animation needs, from the real functions: every
    prediction with its bin, a row per bin with its range, count, mean
    confidence, accuracy, and gap, the error with five bins, the one-bin
    check that shipped with its two averages, and the practice answer's
    groups of equal count with its error. Floats carry six decimals. The
    animation's JavaScript port must reproduce this exactly. The defaults are
    the lesson's own predictions; the figure's further inputs pass their own."""
    rows = []
    for index, row in enumerate(calibration_table(predictions, bins)):
        entry = {"low": six(index / bins), "high": six((index + 1) / bins), "count": row["count"]}
        if row["count"] > 0:
            entry["confidence"] = six(row["confidence"])
            entry["accuracy"] = six(row["accuracy"])
            entry["gap"] = six(abs(row["confidence"] - row["accuracy"]))
        rows.append(entry)
    everything = calibration_table(predictions, 1)[0]
    ordered = sorted(predictions)
    size = len(ordered) // practice_bins
    groups = []
    for start in range(0, len(ordered), size):
        group = ordered[start:start + size]
        whole = calibration_table(group, 1)[0]
        groups.append({"confidence": six(whole["confidence"]), "accuracy": six(whole["accuracy"]), "gap": six(expected_calibration_error(group, 1))})
    return {
        "bins": bins,
        "predictions": [{"confidence": confidence, "right": right, "bin": bin_index(confidence, bins)} for confidence, right in predictions],
        "rows": rows,
        "error": six(expected_calibration_error(predictions, bins)),
        "shipped": {"error": six(expected_calibration_error(predictions, 1)), "confidence": six(everything["confidence"]), "accuracy": six(everything["accuracy"])},
        "practice": {"bins": practice_bins, "groups": groups, "error": six(practice_answer.equal_count_ece(predictions, practice_bins))},
    }


# The figure's room and timing, from calibrationModel.js: the canvas width, the
# plot, the panel, the error's bar, the first step, the gaps step, and a
# character's width in ems for the room checks.
W, PLOT_X, PLOT_Y, PLOT_W, PLOT_H, PANEL_X, EM, ECE_SCALE = 900, 64, 72, 300, 250, 410, 0.62, 800
DOT_AT, DOT_STEP, INTRO = 0.3, 0.24, 3.8


def x_of(confidence):
    return PLOT_X + confidence * PLOT_W


def y_of(share):
    return PLOT_Y + (1 - share) * PLOT_H


def f3(value):
    """A value as the figure prints it, with three decimals."""
    return f"{value:.3f}"


def gap_label_box(row):
    """Where the figure writes a bin's gap: beside it, half way up, at 10.5 px."""
    x = x_of(row["confidence"]) + 7
    base = (y_of(row["confidence"]) + y_of(row["accuracy"])) / 2 + 4
    return (x, base - 0.78 * 10.5, x + len(f3(row["gap"])) * EM * 10.5, base + 0.22 * 10.5)


def practice_cuts(predictions, bins):
    """The practice's cuts: half way between the last confidence of one group
    of the sorted predictions and the first of the next."""
    ordered = sorted((prediction["confidence"], prediction["right"]) for prediction in predictions)
    size = len(ordered) // bins
    return [six((ordered[start - 1][0] + ordered[start][0]) / 2) for start in range(size, len(ordered), size)]


def limits_broken(trace):
    """The limits refuse() in calibrationModel.js holds an input to, named in
    its order: 2 to 5 bins that divide 10; at most 13 predictions; no
    confidence on an edge between two bins; the dots of one outcome at least
    0.02 apart; one bin giving a gap of 0.000, with its two means printed
    alike; some bin empty; at most 3 bins
    that hold predictions; each gap long enough to hold its value; some bins
    too modest and some too sure, every one of the first below every one of
    the second; a practice of 2 to as many bins as there are, with an error
    other than the bins'; its cuts between different confidences, and its
    bins at least 8 px wide; gap values apart; the error's bar inside the
    canvas; and no printed value half way between two values of three
    decimals."""
    bins, predictions, rows, practice = trace["bins"], trace["predictions"], trace["rows"], trace["practice"]
    total = len(predictions)
    full = [row for row in rows if row["count"] > 0]
    sure = [row for row in full if row["confidence"] > row["accuracy"]]
    modest = [row for row in full if row["confidence"] < row["accuracy"]]

    def crowded(outcome):
        at = sorted(prediction["confidence"] for prediction in predictions if prediction["right"] == outcome)
        return any(later - earlier < 0.02 - 1e-9 for earlier, later in zip(at, at[1:]))

    def cramped(row):
        _, top, _, bottom = gap_label_box(row)
        bar = y_of(row["accuracy"])
        return top < bar + 1 if bar < y_of(row["confidence"]) else bottom > bar - 1

    def meet(one, other):
        return min(one[2], other[2]) > max(one[0], other[0]) and min(one[3], other[3]) > max(one[1], other[1])

    ordered = sorted((prediction["confidence"], prediction["right"]) for prediction in predictions)
    size = total // practice["bins"]
    edges = [0] + practice_cuts(predictions, practice["bins"]) + [1]
    boxes = [gap_label_box(row) for row in full]
    printed = [trace["shipped"]["confidence"], trace["shipped"]["accuracy"], trace["shipped"]["error"], trace["error"], practice["error"]]
    printed += [value for row in full for value in (row["confidence"], row["accuracy"], row["gap"])]
    checks = [
        ("bins", not (2 <= bins <= 5 and 10 % bins == 0)),
        ("predictions", DOT_AT + (total - 1) * DOT_STEP + 0.6 > INTRO),
        ("edge", any(0 < p["confidence"] < 1 and abs(p["confidence"] * bins - round(p["confidence"] * bins)) < 1e-9 for p in predictions)),
        ("crowded", crowded(True) or crowded(False)),
        ("calibrated", f3(trace["shipped"]["error"]) != "0.000"),
        ("means", f3(trace["shipped"]["confidence"]) != f3(trace["shipped"]["accuracy"])),
        ("none empty", len(full) == len(rows)),
        ("full", len(full) > 3),
        ("cramped", any(cramped(row) for row in full)),
        ("one way", not modest or not sure),
        ("order", bool(modest and sure) and modest[-1]["high"] > sure[0]["low"]),
        ("practice bins", not 2 <= practice["bins"] <= bins),
        ("same error", f3(practice["error"]) == f3(trace["error"])),
        ("cut on a dot", any(ordered[start - 1][0] == ordered[start][0] for start in range(size, total, size))),
        ("narrow", any(x_of(later) - x_of(earlier) - 6 < 8 for earlier, later in zip(edges, edges[1:]))),
        ("values meet", any(meet(one, other) for index, one in enumerate(boxes) for other in boxes[index + 1:])),
        ("bar", PANEL_X + 130 + trace["error"] * ECE_SCALE + 4 > W),
        ("tie", any(abs(value * 1000 - math.floor(value * 1000) - 0.5) < 1e-6 for value in printed)),
    ]
    return [name for name, broken in checks if broken]


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on predictions.json and replays
    expected-trace.json; both are pinned to the lesson files here, so the
    picture cannot drift."""

    def test_predictions_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "predictions.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"predictions": [list(pair) for pair in PREDICTIONS], "bins": BINS, "practiceBins": PRACTICE_BINS})

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual([row["count"] for row in trace["rows"]], [0, 0, 4, 4, 4])
        self.assertEqual([(row["confidence"], row["accuracy"], row["gap"]) for row in trace["rows"][2:]], [(0.45, 0.75, 0.3), (0.675, 0.75, 0.075), (0.875, 0.5, 0.375)])
        self.assertEqual((trace["error"], trace["shipped"]), (0.25, {"error": 0.0, "confidence": 0.666667, "accuracy": 0.666667}))
        self.assertEqual([prediction["bin"] for prediction in trace["predictions"]], [4, 2, 3, 4, 2, 3, 4, 2, 3, 4, 2, 3])
        self.assertEqual((trace["practice"]["error"], [group["gap"] for group in trace["practice"]["groups"]]), (0.153333, [0.226667, 0.08, 0.08, 0.226667]))

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further sets of predictions.
        Their traces are what the real functions give, checked again over exact
        fractions, and each limit refuse() holds an input to is tested at its
        edge."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))

        def derive(data):
            return derive_trace(data["predictions"], data["bins"], data["practiceBins"])

        derived = [derive(data) for data in inputs]
        self.assertEqual(traces, derived)
        own = {"predictions": [list(pair) for pair in PREDICTIONS], "bins": BINS, "practiceBins": PRACTICE_BINS}
        runs = [(own, derive_trace())] + list(zip(inputs, derived))
        for data, trace in runs:
            predictions, bins = data["predictions"], data["bins"]
            self.assertEqual(limits_broken(trace), [])
            for row, wanted in zip(trace["rows"], exact_table(predictions, bins), strict=True):
                if wanted is None:
                    self.assertEqual(row["count"], 0)
                else:
                    self.assertEqual((row["count"], row["confidence"], row["accuracy"], row["gap"]),
                                     (wanted[0], six(wanted[1]), six(wanted[2]), six(abs(wanted[1] - wanted[2]))))
            self.assertEqual(trace["error"], six(exact_error(predictions, bins)))
            self.assertEqual(trace["practice"]["error"], six(exact_equal_count_error(predictions, data["practiceBins"])))
            right = sum(1 for _, was_right in predictions if was_right)
            self.assertEqual(sum(exact(confidence) for confidence, _ in predictions), right, "the confidences add up to the number right, exactly")
            self.assertEqual(exact_error(predictions, 1), 0, "so one bin finds no gap at all")
            self.assertEqual(len({confidence for confidence, _ in predictions}), len(predictions), "no two confidences are equal")
        low, spread = derived
        self.assertEqual([(row["low"], row["count"], row["confidence"], row["accuracy"], row["gap"]) for row in low["rows"] if row["count"]],
                         [(0.2, 3, 0.233333, 0.666667, 0.433333), (0.6, 5, 0.66, 0.4, 0.26)])
        self.assertEqual((exact_error(inputs[0]["predictions"], 5), exact_equal_count_error(inputs[0]["predictions"], 2)), (Fraction(13, 40), Fraction(21, 50)))
        self.assertEqual([(row["low"], row["count"], row["confidence"], row["accuracy"], row["gap"]) for row in spread["rows"] if row["count"]],
                         [(0.2, 3, 0.243333, 0.666667, 0.423333), (0.4, 4, 0.455, 0.25, 0.205), (0.8, 5, 0.89, 0.8, 0.09)])
        self.assertEqual((exact_error(inputs[1]["predictions"], 5), exact_equal_count_error(inputs[1]["predictions"], 3)), (Fraction(127, 600), Fraction(43, 300)))
        # What tells the three apart: predictions, right ones, bins that hold some, the practice's bins and its cuts;
        # and the practice comes out under the bins' error, then over it, then under it again.
        self.assertEqual([(len(trace["predictions"]), sum(p["right"] for p in trace["predictions"]), sum(1 for row in trace["rows"] if row["count"]),
                           trace["practice"]["bins"], practice_cuts(trace["predictions"], trace["practice"]["bins"])) for _, trace in runs],
                         [(12, 8, 3, 4, [0.47, 0.68, 0.825]), (8, 4, 2, 2, [0.63]), (12, 7, 3, 3, [0.425, 0.835])])
        self.assertEqual([trace["practice"]["error"] > trace["error"] for _, trace in runs], [False, True, False])

        def changed(base, moves=(), flips=(), added=(), **fields):
            data = copy.deepcopy(base)
            for old, new in moves:
                (hit,) = [prediction for prediction in data["predictions"] if prediction[0] == old]
                hit[0] = new
            for value in flips:
                (hit,) = [prediction for prediction in data["predictions"] if prediction[0] == value]
                hit[1] = not hit[1]
            data["predictions"] += [list(prediction) for prediction in added]
            data.update(fields)
            return data

        def broken_after(base, **change):
            return limits_broken(derive(changed(base, **change)))

        eight, twelve = inputs
        self.assertEqual(broken_after(eight), [])
        self.assertEqual(broken_after(eight, bins=4), ["bins"])
        self.assertEqual(broken_after(eight, bins=10), ["bins", "edge"], "0.7 is an edge of ten bins")
        # 13 predictions have room, but split into no practice of 2 to 5 bins, so 12 is the most a figure holds: with a
        # 13th, at 1.0 and right, input 3 is refused for a practice of 13 bins, not for its predictions; 14 are too many.
        self.assertEqual(broken_after(twelve, added=[(1.0, True)], practiceBins=13), ["practice bins", "narrow"])
        self.assertEqual(broken_after(twelve, added=[(0.41, True), (0.59, False)], practiceBins=2), ["predictions"])
        self.assertEqual(broken_after(eight, moves=[(0.7, 0.6), (0.66, 0.76)]), ["edge"])
        # 0.21 and 0.23, both right, are as close as two dots of one outcome may be.
        self.assertEqual(broken_after(eight, moves=[(0.23, 0.22), (0.26, 0.27)]), ["crowded"])
        # A right and a wrong prediction may share a confidence, one dot at the top and one at the bottom: 0.68 here,
        # and 0.23 and 0.24 a hundredth apart.
        self.assertEqual(broken_after(eight, moves=[(0.26, 0.24), (0.66, 0.68)]), [])
        self.assertEqual(broken_after(eight, moves=[(0.7, 0.71)]), ["calibrated", "means"], "the confidences add up to 4.01: one bin says 0.001, and 0.501 against 0.500")
        self.assertEqual(broken_after(twelve, moves=[(0.21, 0.2132)]), ["means"], "a mean confidence of 0.5836, printed 0.584, beside 0.583")
        self.assertEqual(broken_after(eight, bins=2), ["none empty"])
        self.assertEqual(broken_after(eight, moves=[(0.7, 0.9), (0.23, 0.03)]), ["full"])
        # Over a bar below its mean: with 0.64 right and 0.21 wrong, 0.6 to 0.8 says 0.660 and is right 0.600, a gap of
        # 0.060, which just holds its value; with 0.7 and 0.21 moved to 0.23 and 0.68 it says 0.656, a gap of 0.056,
        # which does not. Under a bar above it, where a value needs less: with 0.89 wrong and 0.44 right, 0.4 to 0.6
        # says 0.455 and is right 0.500, a gap of 0.045, which holds it; with 0.89 and 0.5 moved to 0.52 and 0.87 it
        # says 0.460, a gap of 0.040, which does not.
        self.assertEqual(broken_after(eight, flips=[0.64, 0.21]), [])
        self.assertEqual(broken_after(eight, moves=[(0.7, 0.23), (0.21, 0.68)]), ["cramped"])
        self.assertEqual(broken_after(twelve, flips=[0.89, 0.44]), [])
        self.assertEqual(broken_after(twelve, moves=[(0.89, 0.52), (0.5, 0.87)]), ["cramped"])
        self.assertEqual(broken_after(eight, moves=[(0.66, 0.76), (0.26, 0.16)]), ["order"], "0.16, wrong, is a too sure bin below the too modest one")
        self.assertEqual(broken_after(eight, practiceBins=1), ["practice bins"])
        self.assertEqual(broken_after(twelve, practiceBins=2), [])
        self.assertEqual(broken_after(twelve, practiceBins=4), [])
        self.assertEqual(broken_after(twelve, practiceBins=6), ["practice bins"])
        self.assertEqual(broken_after(twelve, moves=[(0.24, 0.26), (0.41, 0.39)]), ["same error"], "five bins and three bins of four both give 0.143")
        self.assertEqual(broken_after(eight, moves=[(0.7, 0.76), (0.68, 0.62)]), ["cut on a dot"], "0.62 wrong and 0.62 right on either side of the cut")
        self.assertEqual(broken_after(eight, practiceBins=4), ["narrow"], "the practice bin from 0.63 to 0.67 is 12 px wide")
        self.assertEqual(broken_after(eight, moves=[(0.21, 0.27), (0.62, 0.56), (0.23, 0.35), (0.7, 0.58)]), ["values meet"])
        self.assertEqual(broken_after(eight, flips=[0.26, 0.66]), ["bar"], "an error of 0.575")
        self.assertEqual(broken_after(eight, moves=[(0.23, 0.24), (0.62, 0.61)]), ["tie"], "an error of 0.3225")
        self.assertEqual(broken_after(eight, moves=[(0.62, 0.61), (0.66, 0.67)]), ["tie"], "a practice error of 0.4225")
        self.assertEqual(broken_after(twelve, moves=[(0.47, 0.48), (0.97, 0.96)]), ["tie"], "a mean of 0.4575 from 0.4 to 0.6, and its gap of 0.2075")
        # No predictions make every bin too sure (the one-bin gap would not be 0.000); a trace is held to it all the same.
        one_way = copy.deepcopy(low)
        one_way["rows"][1]["accuracy"] = 0.1
        self.assertEqual(limits_broken(one_way), ["one way"])


if __name__ == "__main__":
    unittest.main()
