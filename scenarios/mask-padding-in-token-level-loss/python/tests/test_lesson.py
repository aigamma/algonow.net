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
from decimal import ROUND_HALF_UP, Decimal
from fractions import Fraction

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


def derive_trace(sequences=SEQUENCES, junk=JUNK, widths=WIDTHS):
    """Everything the animation needs, from the real functions: each
    sequence's length, sum, and mean; at both widths the mask, the masked mean
    with its token count, and what shipped with its position count; and the
    practice answer's row means and their mean. Floats carry six decimals. The
    animation's JavaScript port must reproduce this exactly. The defaults are
    the lesson's own batch; the figure's further inputs pass their own."""
    def at(width):
        losses, mask = pad_batch(sequences, width, junk)
        mean, tokens = masked_mean(losses, mask)
        shipped, positions = diluted_mean(losses, mask)
        return {"width": width, "mask": mask, "masked": six(mean), "tokens": tokens, "shipped": six(shipped), "positions": positions}

    losses, mask = pad_batch(sequences, widths[0], junk)
    value, rows = practice_answer.mean_of_row_means(losses, mask)
    row_means = []
    for loss_row, mask_row in zip(losses, mask, strict=True):
        row_means.append(six(masked_mean([loss_row], [mask_row])[0]))
    return {
        "rows": [{"length": len(row), "sum": six(sum(row)), "mean": six(sum(row) / len(row))} for row in sequences],
        "total": six(sum(sum(row) for row in sequences)),
        "narrow": at(widths[0]),
        "wide": at(widths[1]),
        "practice": {"rowMeans": row_means, "value": six(value), "rows": rows},
    }


# The figure's fixed places (visuals/maskModel.js), which the limits below hold an input to.
GRID_X, PITCH_X, CELL_W = 88, 61, 56
INFO_X = (630, 700, 772)
TABLE_X = (250, 560)
MEAN_BAR_PER = 200
EM = 0.62


def fixed(value, places):
    """A number as JavaScript's toFixed prints it: the exact value, half away from zero (and -0 as 0)."""
    if not value:
        value = 0
    exact = Decimal(value.numerator) / Decimal(value.denominator) if isinstance(value, Fraction) else Decimal(value)
    return str(exact.quantize(Decimal(1).scaleb(-places), rounding=ROUND_HALF_UP))


def limits_broken(trace, data):
    """The limits refuse() in maskModel.js holds an input to, named in its order:
    room for three rows above the readouts (a row of no tokens never gets this
    far: the masked mean of that row alone, taken for the practice's row means,
    raises first); the first width the longest row and some row shorter, so
    only the short rows are padded; a second width that is wider, and leaves
    the counts beside the grid clear; losses and padding in whole tenths that
    fit their cells; a padding value no real loss shares; losses that add to
    more than nothing, so what shipped falls; row means in whole hundredths, so
    the practice line adds the means it shows; no mean on a rounding tie at
    four decimals; and a masked-mean bar that stops 10 px short of the wider
    batch's.
    """
    rows, narrow, wide = trace["rows"], trace["narrow"], trace["wide"]
    longest = max(row["length"] for row in rows)
    values = [value for row in data["sequences"] for value in row] + [data["junk"]]
    checks = [
        ("rows", len(rows) > 3),
        ("first width", narrow["width"] != longest),
        ("a short row", all(row["length"] == longest for row in rows)),
        ("second width", wide["width"] <= narrow["width"]),
        ("columns", GRID_X + (wide["width"] - 1) * PITCH_X + CELL_W + 4 > INFO_X[0] - len("real") * EM * 10.5),
        ("tenths", any(abs(value * 10 - round(value * 10)) > 1e-9 for value in values)),
        ("cell", any(len(fixed(value, 1)) > 3 for value in values)),
        ("padding is real", any(value == data["junk"] for row in data["sequences"] for value in row)),
        ("total", trace["total"] <= 0),
        ("hundredths", any(abs(row["mean"] * 100 - round(row["mean"] * 100)) > 1e-6 for row in rows)),
        ("tie", any(abs((value * 10000) % 1 - 0.5) < 1e-6 for value in (narrow["masked"], wide["shipped"]))),
        ("bar", TABLE_X[0] + narrow["masked"] * MEAN_BAR_PER > TABLE_X[1] - 10),
    ]
    return [name for name, broken in checks if broken]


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

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure pads two further batches. Their traces
        are what the real functions give, every number the figure prints is
        the exact value of the tenths rounded as JavaScript's toFixed rounds,
        and each limit refuse() holds a batch to is tested at its edge."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        derived = [derive_trace(data["sequences"], data["junk"], tuple(data["widths"])) for data in inputs]
        self.assertEqual(traces, derived)
        own = {"sequences": SEQUENCES, "junk": JUNK, "widths": list(WIDTHS)}
        runs = [(own, derive_trace())] + list(zip(inputs, derived))
        for data, trace in runs:
            self.assertEqual(limits_broken(trace, data), [])
            rows = [[Fraction(str(value)) for value in row] for row in data["sequences"]]
            n, (first, second) = len(rows), data["widths"]
            total = sum(sum(row) for row in rows)
            tokens = sum(len(row) for row in rows)
            means = [sum(row) / len(row) for row in rows]
            self.assertEqual([fixed(sum(row), 2) for row in rows], [fixed(row["sum"], 2) for row in trace["rows"]])
            self.assertEqual([fixed(mean, 2) for mean in means], [fixed(mean, 2) for mean in trace["practice"]["rowMeans"]])
            self.assertEqual(fixed(total, 2), fixed(trace["total"], 2))
            self.assertEqual([trace[key]["positions"] for key in ("narrow", "wide")], [n * first, n * second])
            self.assertEqual([trace[key]["tokens"] for key in ("narrow", "wide")], [tokens, tokens])
            self.assertEqual(trace["narrow"]["masked"], trace["wide"]["masked"], "the same additions in the same order")
            self.assertEqual(fixed(total / tokens, 4), fixed(trace["narrow"]["masked"], 4))
            self.assertEqual([fixed(total / (n * width), 4) for width in (first, second)], [fixed(trace[key]["shipped"], 4) for key in ("narrow", "wide")])
            self.assertEqual(fixed(sum(means) / n, 4), fixed(trace["practice"]["value"], 4))
            for key, width in (("narrow", first), ("wide", second)):
                self.assertEqual(trace[key]["mask"], [[1] * len(row) + [0] * (width - len(row)) for row in rows])
        f4 = lambda value: fixed(value, 4)  # noqa: E731
        self.assertEqual([[row["length"] for row in trace["rows"]] for _, trace in runs], [[5, 3, 2], [6, 2], [4, 1, 2]], "two rows, and a row of one token")
        self.assertEqual([(data["junk"], data["widths"]) for data, _ in runs], [(9.9, [5, 8]), (0.0, [6, 8]), (1.0, [4, 7])])
        self.assertEqual([(f4(trace["narrow"]["shipped"]), f4(trace["wide"]["shipped"]), f4(trace["narrow"]["masked"])) for _, trace in runs],
                         [("0.4667", "0.2917", "0.7000"), ("0.5500", "0.4125", "0.8250"), ("0.4583", "0.2619", "0.7857")])
        self.assertEqual([f4(trace["practice"]["value"]) for _, trace in runs], ["0.8333", "0.6500", "1.1167"])
        self.assertEqual([trace["practice"]["value"] > trace["narrow"]["masked"] for _, trace in runs], [True, False, True],
                         "counting every sequence the same lands below the masked mean only in input 2, where the long row is the heavy one")

        def broken_after(index, change_trace=None, change_data=None):
            data = copy.deepcopy(inputs[index])
            if change_data:
                change_data(data)
            trace = derive_trace(data["sequences"], data["junk"], tuple(data["widths"])) if change_data else copy.deepcopy(derived[index])
            if change_trace:
                change_trace(trace)
            return limits_broken(trace, data)

        def put(*path_and_value):
            *path, last, value = path_and_value

            def change(target):
                for key in path:
                    target = target[key]
                target[last] = value
            return change

        self.assertEqual(broken_after(0), [])
        self.assertEqual(broken_after(0, change_data=lambda data: data["sequences"].append([0.5])), [], "three rows fit")
        self.assertEqual(broken_after(1, change_data=lambda data: data["sequences"].append([0.5])), ["rows"])
        self.assertEqual(broken_after(0, change_data=put("widths", [7, 8])), ["first width"])
        self.assertEqual(broken_after(0, put("rows", 1, "length", 5)), [])
        self.assertEqual(broken_after(0, put("rows", 1, "length", 6)), ["a short row"])
        self.assertEqual(broken_after(0, put("wide", "width", 7)), [])
        self.assertEqual(broken_after(0, put("wide", "width", 6)), ["second width"])
        # Eight columns end at 571, 33 px before the heading "real" at 604; nine end at 632, past it.
        self.assertEqual(broken_after(1, put("wide", "width", 8)), [])
        self.assertEqual(broken_after(1, put("wide", "width", 9)), ["columns"])
        self.assertEqual(broken_after(0, change_data=put("junk", 0.1)), [])
        self.assertEqual(broken_after(0, change_data=put("junk", 0.05)), ["tenths"])
        self.assertEqual(broken_after(0, change_data=put("sequences", 0, [0.95, 1.15, 0.6, 1.1, 0.8, 1.4])), ["tenths"], "the same sum, in hundredths")
        self.assertEqual(broken_after(0, change_data=put("junk", 9.9)), [])
        self.assertEqual(broken_after(0, change_data=put("junk", 10.0)), ["cell"])
        self.assertEqual(broken_after(0, change_data=put("junk", -0.1)), ["cell"])
        self.assertEqual(broken_after(1, change_data=put("junk", 2.0)), [])
        self.assertEqual(broken_after(1, change_data=put("junk", 2.1)), ["padding is real"])
        self.assertEqual(broken_after(1, change_data=put("sequences", [[0.0] * 4, [0.1], [0.0] * 2])), [])
        self.assertEqual(broken_after(1, change_data=put("sequences", [[0.0] * 4, [0.0], [0.0] * 2])), ["total"])
        self.assertEqual(broken_after(1, change_data=put("sequences", 0, [0.4, 0.6, 0.5, 0.5])), [])
        self.assertEqual(broken_after(1, change_data=put("sequences", 0, [0.4, 0.6, 0.5, 0.4])), ["hundredths"], "a mean of 0.475")
        # Padded to 8, input 2 has 16 positions: 6.8 / 16 is 0.425, and 6.7 / 16 is 0.41875, a tie at four decimals.
        self.assertEqual(broken_after(0, change_data=put("sequences", 1, [0.2, 0.6])), [])
        self.assertEqual(broken_after(0, change_data=put("sequences", 1, [0.2, 0.5])), ["tie"])
        self.assertEqual(broken_after(1, put("narrow", "masked", 0.406251)), [])
        self.assertEqual(broken_after(1, put("narrow", "masked", 0.40625)), ["tie"])
        self.assertEqual(broken_after(0, put("narrow", "masked", 1.5)), [])
        self.assertEqual(broken_after(0, put("narrow", "masked", 1.500001)), ["bar"])
        for index, change, message in ((0, put("widths", [5, 8]), "a row of 6 tokens does not fit in a width of 5"),
                                       (1, put("sequences", 1, []), "no real tokens in the batch")):
            with self.assertRaises(ValueError) as caught:
                broken_after(index, change_data=change)
            self.assertEqual(str(caught.exception), message)


if __name__ == "__main__":
    unittest.main()
