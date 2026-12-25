"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the bins, the table, and the
error are compared with the same arithmetic over exact fractions
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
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


def derive_trace():
    """Everything the animation needs, from the real functions: every
    prediction with its bin, a row per bin with its range, count, mean
    confidence, accuracy, and gap, the error with five bins, the one-bin
    check that shipped with its two averages, and the practice answer's
    groups of equal count with its error. Floats carry six decimals. The
    animation's JavaScript port must reproduce this exactly."""
    rows = []
    for index, row in enumerate(calibration_table(PREDICTIONS, BINS)):
        entry = {"low": six(index / BINS), "high": six((index + 1) / BINS), "count": row["count"]}
        if row["count"] > 0:
            entry["confidence"] = six(row["confidence"])
            entry["accuracy"] = six(row["accuracy"])
            entry["gap"] = six(abs(row["confidence"] - row["accuracy"]))
        rows.append(entry)
    everything = calibration_table(PREDICTIONS, 1)[0]
    ordered = sorted(PREDICTIONS)
    size = len(ordered) // PRACTICE_BINS
    groups = []
    for start in range(0, len(ordered), size):
        group = ordered[start:start + size]
        whole = calibration_table(group, 1)[0]
        groups.append({"confidence": six(whole["confidence"]), "accuracy": six(whole["accuracy"]), "gap": six(expected_calibration_error(group, 1))})
    return {
        "bins": BINS,
        "predictions": [{"confidence": confidence, "right": right, "bin": bin_index(confidence, BINS)} for confidence, right in PREDICTIONS],
        "rows": rows,
        "error": six(expected_calibration_error(PREDICTIONS, BINS)),
        "shipped": {"error": six(expected_calibration_error(PREDICTIONS, 1)), "confidence": six(everything["confidence"]), "accuracy": six(everything["accuracy"])},
        "practice": {"bins": PRACTICE_BINS, "groups": groups, "error": six(practice_answer.equal_count_ece(PREDICTIONS, PRACTICE_BINS))},
    }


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


if __name__ == "__main__":
    unittest.main()
