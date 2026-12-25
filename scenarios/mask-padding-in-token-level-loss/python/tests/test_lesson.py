"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: both means are compared to
twelve decimal places with the same arithmetic over exact fractions, computed
from the rows before any padding (lesson_support.py). The seeded property
checks and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, exact_mean_of_row_means, exact_token_mean, expected, run_alone, run_source_alone
from masked_loss import practice_answer
from masked_loss.solution import JUNK, SEQUENCES, diluted_mean, masked_mean, pad_batch


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_three_sequences_of_five_three_and_two_tokens(self):
        self.assertEqual([len(row) for row in SEQUENCES], [5, 3, 2])
        self.assertEqual([round(sum(row), 6) for row in SEQUENCES], [2.0, 2.4, 2.6])
        self.assertEqual(exact_token_mean(SEQUENCES) * 10, 7)
        self.assertNotIn(JUNK, [value for row in SEQUENCES for value in row], "the fill cannot be mistaken for a real loss")

    def test_pad_batch_pads_every_row_and_builds_the_mask(self):
        losses, mask = pad_batch(SEQUENCES, 5, JUNK)
        self.assertEqual(losses, [[0.2, 0.4, 0.6, 0.4, 0.4], [0.9, 0.7, 0.8, JUNK, JUNK], [1.5, 1.1, JUNK, JUNK, JUNK]])
        self.assertEqual(mask, [[1, 1, 1, 1, 1], [1, 1, 1, 0, 0], [1, 1, 0, 0, 0]])
        wide_losses, wide_mask = pad_batch(SEQUENCES, 8, 0.0)
        self.assertEqual([len(row) for row in wide_losses], [8, 8, 8])
        self.assertEqual([sum(row) for row in wide_mask], [5, 3, 2])
        self.assertEqual(wide_losses[2], [1.5, 1.1, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0])
        self.assertEqual(pad_batch([], 3, JUNK), ([], []))
        self.assertEqual(pad_batch([[]], 2, JUNK), ([[JUNK, JUNK]], [[0, 0]]))

    def test_the_masked_mean_of_the_lesson(self):
        narrow = masked_mean(*pad_batch(SEQUENCES, 5, JUNK))
        wide = masked_mean(*pad_batch(SEQUENCES, 8, JUNK))
        self.assertEqual(narrow[1], 10)
        self.assertAlmostEqual(narrow[0], 0.7, places=12)
        self.assertAlmostEqual(narrow[0], float(exact_token_mean(SEQUENCES)), places=12)
        self.assertEqual(wide, narrow, "the same additions in the same order: not one bit differs")

    def test_what_shipped_divides_by_every_position(self):
        narrow = diluted_mean(*pad_batch(SEQUENCES, 5, JUNK))
        wide = diluted_mean(*pad_batch(SEQUENCES, 8, JUNK))
        self.assertEqual((narrow[1], wide[1]), (15, 24))
        self.assertAlmostEqual(narrow[0], 7 / 15, places=12)
        self.assertAlmostEqual(wide[0], 7 / 24, places=12)
        self.assertEqual((round(narrow[0], 4), round(wide[0], 4)), (0.4667, 0.2917))

    def test_the_mask_decides_and_the_value_does_not(self):
        self.assertEqual(masked_mean([[0.0, 1.0]], [[1, 1]]), (0.5, 2), "a real token with a loss of zero still counts")
        self.assertEqual(masked_mean([[0.0, 1.0]], [[0, 1]]), (1.0, 1))
        self.assertEqual(masked_mean([[5.0, 1.0]], [[True, False]]), (5.0, 1), "a mask of booleans works the same way")
        for fill in (0.0, -3.0, 1e9):
            self.assertEqual(masked_mean(*pad_batch(SEQUENCES, 6, fill)), masked_mean(*pad_batch(SEQUENCES, 5, JUNK)))

    def test_invalid_inputs_are_rejected(self):
        for losses, mask in (([[JUNK, JUNK]], [[0, 0]]), ([], []), ([[]], [[]])):
            with self.assertRaises(ValueError) as caught:
                masked_mean(losses, mask)
            self.assertEqual(str(caught.exception), "no real tokens in the batch")
        losses, mask = pad_batch(SEQUENCES, 5, JUNK)
        for function in (masked_mean, diluted_mean):
            with self.assertRaises(ValueError) as caught:
                function(losses, mask[:2])
            self.assertIn("zip() argument 2 is shorter than argument 1", str(caught.exception))
            with self.assertRaises(ValueError) as caught:
                function(losses, [row[:4] for row in mask])
            self.assertIn("zip() argument 2 is shorter than argument 1", str(caught.exception))
        with self.assertRaises(ValueError) as caught:
            pad_batch(SEQUENCES, 4, JUNK)
        self.assertEqual(str(caught.exception), "a row of 5 tokens does not fit in a width of 4")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(SEQUENCES)
        losses, mask = pad_batch(SEQUENCES, 8, JUNK)
        kept = copy.deepcopy((losses, mask))
        masked_mean(losses, mask)
        diluted_mean(losses, mask)
        practice_answer.mean_of_row_means(losses, mask)
        self.assertEqual(SEQUENCES, before)
        self.assertEqual((losses, mask), kept)
        losses[0][0] = 99.0
        self.assertEqual(SEQUENCES, before, "a padded row is a new list, even when nothing was added to it")


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its mean_of_row_means replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def mean_of_row_means(losses, mask):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: expected 0.8333 over 3 sequences; got 0.7000 over 10"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_counts_a_row_of_padding(self):
        counted = '''def mean_of_row_means(losses, mask):
    total = 0.0
    for loss_row, mask_row in zip(losses, mask, strict=True):
        row_total = 0.0
        row_tokens = 0
        for loss, keep in zip(loss_row, mask_row, strict=True):
            if keep:
                row_total += loss
                row_tokens += 1
        if row_tokens:
            total += row_total / row_tokens
    return total / len(losses), len(losses)'''
        result = run_source_alone(self.edited_starter(counted))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: a row of padding only has no mean and is skipped; got 0.6250 over 4")
        self.assertEqual(result.stderr, "")

    def test_a_version_with_its_own_inner_loop_also_prints_the_expected_output(self):
        looped = '''def mean_of_row_means(losses, mask):
    total = 0.0
    rows = 0
    for loss_row, mask_row in zip(losses, mask, strict=True):
        row_total = 0.0
        row_tokens = 0
        for loss, keep in zip(loss_row, mask_row, strict=True):
            if keep:
                row_total += loss
                row_tokens += 1
        if row_tokens > 0:
            total += row_total / row_tokens
            rows += 1
    if rows == 0:
        raise ValueError("no real tokens in the batch")
    return total / rows, rows'''
        result = run_source_alone(self.edited_starter(looped))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_counts_every_sequence_the_same(self):
        losses, mask = pad_batch(SEQUENCES, 5, JUNK)
        value, rows = practice_answer.mean_of_row_means(losses, mask)
        self.assertEqual(rows, 3)
        self.assertAlmostEqual(value, 2.5 / 3, places=12)
        self.assertAlmostEqual(value, float(exact_mean_of_row_means(SEQUENCES)), places=12)
        self.assertEqual(practice_answer.mean_of_row_means(*pad_batch(SEQUENCES, 8, 0.0)), (value, rows), "the width and the fill do not matter")
        with_empty = practice_answer.mean_of_row_means(losses + [[JUNK] * 5], mask + [[0] * 5])
        self.assertEqual(with_empty, (value, 3), "a row of padding only is skipped")
        even = pad_batch([[0.2, 0.4], [0.6, 0.8]], 3, JUNK)
        self.assertAlmostEqual(practice_answer.mean_of_row_means(*even)[0], masked_mean(*even)[0], places=12, msg="rows of one length: both means agree")
        self.assertEqual(practice_answer.mean_of_row_means([[4.0, JUNK]], [[1, 0]]), (4.0, 1))
        for losses, mask in (([[JUNK, JUNK]], [[0, 0]]), ([], [])):
            with self.assertRaises(ValueError) as caught:
                practice_answer.mean_of_row_means(losses, mask)
            self.assertEqual(str(caught.exception), "no real tokens in the batch")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "# The loss at each real token"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def mean_of_row_means"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, first, "def mean_of_row_means"), segment(solution, first, "def diluted_mean"),
                         "the practice runs on the same sequences with the same pad_batch and masked_mean")


def six(value):
    return round(float(value), 6)


WIDTHS = (5, 8)


def derive_trace():
    """Everything the animation needs, from the real functions: each
    sequence's length, sum, and mean; at both widths the mask, the masked mean
    with its token count, and what shipped with its position count; and the
    practice answer's row means and their mean. Floats carry six decimals. The
    animation's JavaScript port must reproduce this exactly."""
    def at(width):
        losses, mask = pad_batch(SEQUENCES, width, JUNK)
        mean, tokens = masked_mean(losses, mask)
        shipped, positions = diluted_mean(losses, mask)
        return {"width": width, "mask": mask, "masked": six(mean), "tokens": tokens, "shipped": six(shipped), "positions": positions}

    losses, mask = pad_batch(SEQUENCES, WIDTHS[0], JUNK)
    value, rows = practice_answer.mean_of_row_means(losses, mask)
    row_means = []
    for loss_row, mask_row in zip(losses, mask, strict=True):
        row_means.append(six(masked_mean([loss_row], [mask_row])[0]))
    return {
        "rows": [{"length": len(row), "sum": six(sum(row)), "mean": six(sum(row) / len(row))} for row in SEQUENCES],
        "total": six(sum(sum(row) for row in SEQUENCES)),
        "narrow": at(WIDTHS[0]),
        "wide": at(WIDTHS[1]),
        "practice": {"rowMeans": row_means, "value": six(value), "rows": rows},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on batch.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift."""

    def test_batch_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "batch.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"sequences": SEQUENCES, "junk": JUNK, "widths": list(WIDTHS)})
        output = expected("expected-output.txt")
        for width in WIDTHS:
            self.assertIn(f"padded to a width of {width} (padding in brackets)", output, "the fixture's widths are the ones the solution prints")

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual([(row["length"], row["sum"], row["mean"]) for row in trace["rows"]], [(5, 2.0, 0.4), (3, 2.4, 0.8), (2, 2.6, 1.3)])
        self.assertEqual(trace["total"], 7.0)
        self.assertEqual((trace["narrow"]["masked"], trace["narrow"]["tokens"], trace["narrow"]["shipped"], trace["narrow"]["positions"]), (0.7, 10, 0.466667, 15))
        self.assertEqual((trace["wide"]["masked"], trace["wide"]["tokens"], trace["wide"]["shipped"], trace["wide"]["positions"]), (0.7, 10, 0.291667, 24))
        self.assertEqual(trace["practice"], {"rowMeans": [0.4, 0.8, 1.3], "value": 0.833333, "rows": 3})


if __name__ == "__main__":
    unittest.main()
