"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly. The lesson's numbers are
halves and quarters, which floats hold exactly, so every product, merged
weight, and output is compared for equality with the same arithmetic over
exact fractions (lesson_support.py). The seeded property checks and the
comparison with the merge that shipped live beside this file in
test_measurements.py."""
import copy
import json
import unittest
from decimal import ROUND_HALF_UP, Decimal
from fractions import Fraction

from lesson_support import FIXTURES, PACKAGE, as_floats, exact_apply, exact_merge, exact_product, expected, run_alone, run_source_alone
from lora_merge import practice_answer
from lora_merge.solution import ALPHA, A, B, W, X, adapter_forward, apply, matmul, merge


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_a_three_by_three_weight_and_a_rank_two_adapter(self):
        shape = lambda matrix: (len(matrix), len(matrix[0]))
        self.assertEqual((shape(W), shape(B), shape(A)), ((3, 3), (3, 2), (2, 3)))
        self.assertEqual((ALPHA, ALPHA / len(A), X), (4.0, 2.0, [1.0, 2.0, 3.0]))

    def test_the_matrix_product(self):
        self.assertEqual(matmul(B, A), [[0.5, 0.0, 0.5], [0.0, 0.5, -0.25], [-0.5, 1.0, -1.0]])
        self.assertEqual(matmul(B, A), as_floats(exact_product(B, A)))
        identity = [[1.0, 0.0, 0.0], [0.0, 1.0, 0.0], [0.0, 0.0, 1.0]]
        self.assertEqual(matmul(W, identity), W)
        self.assertEqual(matmul(identity, W), W)
        self.assertEqual(matmul([[1.0, 2.0, 3.0], [0.0, 1.0, 0.0]], [[1.0], [0.5], [2.0]]), [[8.0], [0.5]], "2x3 times 3x1 is 2x1")
        self.assertNotEqual(matmul(A, B), matmul(B, A), "the order matters: A B is 2x2")
        with self.assertRaises(ValueError) as caught:
            matmul(B, [[1.0, 0.0]])
        self.assertEqual(str(caught.exception), "cannot multiply 3x2 by 1x2")

    def test_a_matrix_times_a_vector(self):
        self.assertEqual(apply(W, X), [7.0, -1.0, 5.0])
        self.assertEqual(apply(A, X), [4.0, 1.0])
        self.assertEqual(apply(B, [4.0, 1.0]), [2.0, 0.25, -1.5])
        with self.assertRaises(ValueError):
            apply(W, [1.0, 2.0])

    def test_the_merged_weight(self):
        merged = merge(W, B, A, ALPHA)
        self.assertEqual(merged, [[2.0, 0.0, 3.0], [0.0, 2.0, -1.5], [2.0, 3.0, -2.0]])
        self.assertEqual(merged, as_floats(exact_merge(W, B, A, ALPHA)))
        self.assertIsNot(merged, W)
        for merged_row, row in zip(merged, W):
            self.assertIsNot(merged_row, row, "the merged weight shares no row with W")
        self.assertEqual(merge(W, B, A, 0.0), W, "an alpha of zero adds nothing")

    def test_the_merged_weight_computes_what_the_adapter_computed(self):
        trained = adapter_forward(W, B, A, ALPHA, X)
        served = apply(merge(W, B, A, ALPHA), X)
        self.assertEqual(trained, [11.0, -0.5, 2.0])
        self.assertEqual(served, trained)
        self.assertEqual(served, [float(value) for value in exact_apply(exact_merge(W, B, A, ALPHA), X)])

    def test_what_shipped_is_the_merge_with_a_scale_of_one(self):
        shipped = merge(W, B, A, alpha=len(A))
        self.assertEqual(shipped, [[1.5, 0.0, 2.5], [0.0, 1.5, -1.25], [2.5, 2.0, -1.0]])
        self.assertEqual(apply(shipped, X), [9.0, -0.75, 3.5])

    def test_an_adapter_whose_b_is_zero_changes_nothing(self):
        zeros = [[0.0, 0.0], [0.0, 0.0], [0.0, 0.0]]
        self.assertEqual(merge(W, zeros, A, ALPHA), W)
        self.assertEqual(adapter_forward(W, zeros, A, ALPHA, X), apply(W, X))

    def test_mismatched_shapes_are_rejected(self):
        with self.assertRaises(ValueError) as caught:
            merge(W, B[:2], A, ALPHA)
        self.assertEqual(str(caught.exception), "the adapter is 2x3 and the weight is 3x3")
        with self.assertRaises(ValueError) as caught:
            merge(W, B, [[1.0, 0.0]], ALPHA)
        self.assertEqual(str(caught.exception), "cannot multiply 3x2 by 1x2")
        with self.assertRaises(ValueError):
            merge(W, B, [[1.0, 0.0, 1.0, 0.0], [0.0, 2.0, -1.0, 0.0]], ALPHA)

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy((W, B, A, X))
        merge(W, B, A, ALPHA)
        adapter_forward(W, B, A, ALPHA, X)
        matmul(B, A)
        self.assertEqual((W, B, A, X), before)

    def test_what_an_adapter_trains(self):
        count = lambda outputs, inputs, rank: (rank * (outputs + inputs), outputs * inputs)
        self.assertEqual(count(3, 3, 2), (12, 9))
        self.assertEqual(count(4096, 4096, 8), (65536, 16777216))
        self.assertEqual(65536 / 16777216, 0.00390625)
        self.assertEqual((len(B) * len(B[0]) + len(A) * len(A[0]), len(W) * len(W[0])), (12, 9))


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its unmerge replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def unmerge(merged, lora_b, lora_a, alpha):")
        end = starter.index("def show(matrix)")
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: expected the recovered weight to equal W; the largest difference is 2.0"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_changes_the_merged_weight_in_place(self):
        in_place = '''def unmerge(merged, lora_b, lora_a, alpha):
    delta = matmul(lora_b, lora_a)
    scale = alpha / len(lora_a)
    for i in range(len(merged)):
        for j in range(len(merged[0])):
            merged[i][j] -= scale * delta[i][j]
    return merged'''
        result = run_source_alone(self.edited_starter(in_place))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: unmerge must return a new matrix and leave the merged weight alone")
        self.assertEqual(result.stderr, "")

    def test_the_two_loops_with_a_minus_sign_print_the_expected_output(self):
        loops = '''def unmerge(merged, lora_b, lora_a, alpha):
    delta = matmul(lora_b, lora_a)
    scale = alpha / len(lora_a)
    weight = []
    for i in range(len(merged)):
        row = []
        for j in range(len(merged[0])):
            row.append(merged[i][j] - scale * delta[i][j])
        weight.append(row)
    return weight'''
        result = run_source_alone(self.edited_starter(loops))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_takes_the_adapter_back_out(self):
        merged = merge(W, B, A, ALPHA)
        recovered = practice_answer.unmerge(merged, B, A, ALPHA)
        self.assertEqual(recovered, W)
        self.assertIsNot(recovered, merged)
        self.assertEqual(merged, merge(W, B, A, ALPHA), "the merged weight is left alone")
        second = merge(recovered, practice_answer.B2, practice_answer.A2, ALPHA)
        self.assertEqual(second, merge(W, practice_answer.B2, practice_answer.A2, ALPHA))
        self.assertEqual(apply(second, X), [11.0, -3.0, 8.0])
        with self.assertRaises(ValueError):
            practice_answer.unmerge(merged, B[:2], A, ALPHA)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        self.assertEqual(segment(answer, "W = [", "# --- answer begins ---"), segment(starter, "W = [", "def unmerge"))
        self.assertEqual(segment(answer, "def show(matrix)"), segment(starter, "def show(matrix)"))
        self.assertEqual(segment(starter, "W = [", "A2 = ["), segment(solution, "W = [", "def matmul"), "the practice runs on the same weight and adapter")
        self.assertEqual(segment(starter, "def matmul", "def unmerge"), segment(solution, "def matmul", "def adapter_forward"),
                         "and with the same matmul, apply, and merge")


def derive_trace(weight=W, lora_b=B, lora_a=A, alpha=ALPHA, x=X):
    """Everything the animation needs, from the real functions: the shapes,
    the scale, the product B A, the scaled update, the merged weight, the
    input vector with the base output, the two steps of the adapter and its
    output, the merged weight's output, the output of what shipped, the
    adapter's size against the weight's, and the practice answer's recovered
    weight. Every number is a half or a quarter, so no rounding is involved.
    The animation's JavaScript port must reproduce this exactly. The defaults
    are the lesson's own matrices; the further inputs pass their own."""
    rank = len(lora_a)
    scale = alpha / rank
    product = matmul(lora_b, lora_a)
    merged = merge(weight, lora_b, lora_a, alpha)
    low = apply(lora_a, x)
    return {
        "rank": rank, "alpha": alpha, "scale": scale,
        "product": product,
        "delta": [[scale * value for value in row] for row in product],
        "merged": merged,
        "x": x, "base": apply(weight, x), "low": low, "up": apply(lora_b, low),
        "trained": adapter_forward(weight, lora_b, lora_a, alpha, x),
        "served": apply(merged, x),
        "shipped": apply(merge(weight, lora_b, lora_a, alpha=rank), x),
        "counts": {"adapter": rank * (len(weight) + len(weight[0])), "weight": len(weight) * len(weight[0]), "realAdapter": 8 * (4096 + 4096), "realWeight": 4096 * 4096},
        "practice": {"recovered": practice_answer.unmerge(merged, lora_b, lora_a, alpha)},
    }


# The figure's limits, as refuse() in visuals/loraModel.js states them: what its captions can state truthfully and what
# its canvas has room for. Text is measured at 0.62 em a character, with room for Apple's monospace (about 0.617).
CELL_W, PANEL_X, CANVAS_W, EM = 46, 650, 900, 0.62
PARTS = {0.5: "twice", 2.0: "half of", 4.0: "a quarter of"}     # what leaving the scale out applies of the adapter


def two_decimals(value):
    """A float the way JavaScript's toFixed(2) prints it: half away from zero on the exact double."""
    return str(Decimal(value).quantize(Decimal("0.01"), ROUND_HALF_UP))


def py_list(values):
    return ", ".join(repr(value) for value in values)


def limits_broken(trace, data):
    """The limits an input breaks, by name: a 2 or 3 by 2 or 3 weight of 6 cells or more, a rank of 1 or 2, a scale
    whose part the caption can name, every number a whole number of quarters (so floats hold it exactly and two
    decimals print it exactly), every number in a cell no wider than the cell, what shipped differing from what was
    evaluated for this input, and the lines on the right inside the canvas."""
    broken = []
    rows, columns = len(data["W"]), len(data["W"][0])
    if rows not in (2, 3) or columns not in (2, 3) or rows * columns < 6:
        broken.append("shape")
    if trace["rank"] not in (1, 2):
        broken.append("rank")
    if trace["scale"] not in PARTS:
        broken.append("scale")
    drawn = [data["W"], data["B"], data["A"], trace["product"], trace["delta"], trace["merged"]]
    if any((value * 4) % 1 for matrix in [*drawn, [data["x"]]] for row in matrix for value in row):
        broken.append("quarters")
    if any(len(two_decimals(value)) * EM * 11 > CELL_W - 4 for matrix in drawn for row in matrix for value in row):
        broken.append("cell width")
    if trace["shipped"] == trace["served"]:
        broken.append("shipped")
    for text in [f"outputs for x = {py_list(trace['x'])}", py_list(trace["trained"]), py_list(trace["shipped"])]:
        if len(text) * EM * 12 > CANVAS_W - 8 - PANEL_X:
            broken.append("line")
    return broken


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on matrices.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift. After
    each rest it replays the further inputs in alternate-inputs.json, whose
    traces in alternate-traces.json are derived here from the same functions."""

    def test_matrices_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "matrices.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"W": W, "A": A, "B": B, "alpha": ALPHA, "x": X})

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual(trace["product"], [[0.5, 0.0, 0.5], [0.0, 0.5, -0.25], [-0.5, 1.0, -1.0]])
        self.assertEqual(trace["delta"], [[1.0, 0.0, 1.0], [0.0, 1.0, -0.5], [-1.0, 2.0, -2.0]])
        self.assertEqual(trace["merged"], [[2.0, 0.0, 3.0], [0.0, 2.0, -1.5], [2.0, 3.0, -2.0]])
        self.assertEqual((trace["base"], trace["low"], trace["up"]), ([7.0, -1.0, 5.0], [4.0, 1.0], [2.0, 0.25, -1.5]))
        self.assertEqual((trace["trained"], trace["served"], trace["shipped"]), ([11.0, -0.5, 2.0], [11.0, -0.5, 2.0], [9.0, -0.75, 3.5]))
        self.assertEqual(trace["counts"], {"adapter": 12, "weight": 9, "realAdapter": 65536, "realWeight": 16777216})
        self.assertEqual(trace["practice"]["recovered"], W)

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        own = {"W": W, "A": A, "B": B, "alpha": ALPHA, "x": X}
        self.assertEqual(limits_broken(derive_trace(), own), [], "the lesson's own matrices keep every limit")
        self.assertEqual((len(inputs), len(traces)), (2, 2))
        for data, stored in zip(inputs, traces, strict=True):
            trace = derive_trace(weight=data["W"], lora_b=data["B"], lora_a=data["A"], alpha=data["alpha"], x=data["x"])
            self.assertEqual(stored, trace)
            self.assertEqual(limits_broken(trace, data), [])
            # Every number the figure prints, against the same arithmetic over exact fractions.
            self.assertEqual(trace["product"], as_floats(exact_product(data["B"], data["A"])))
            self.assertEqual(trace["merged"], as_floats(exact_merge(data["W"], data["B"], data["A"], data["alpha"])))
            exact = [float(value) for value in exact_apply(exact_merge(data["W"], data["B"], data["A"], data["alpha"]), data["x"])]
            self.assertEqual((trace["trained"], trace["served"]), (exact, exact), "the same outputs, exactly")
            self.assertEqual(trace["practice"]["recovered"], data["W"], "W comes back exactly")
            scale = Fraction(str(data["alpha"])) / len(data["A"])
            for base, trained, shipped in zip(trace["base"], trace["trained"], trace["shipped"], strict=True):
                self.assertEqual((Fraction(shipped) - Fraction(base)) * scale, Fraction(trained) - Fraction(base), "what shipped applies one part in the scale of the adapter")
        second, third = traces
        # Each further input varies what the lesson's own cannot show: a rank of 1, a scale above 2 and one below 1,
        # a weight of two outputs, a product of six cells, and an adapter smaller than its weight.
        shape = lambda data: (len(data["W"]), len(data["W"][0]))
        self.assertEqual([(shape(data), trace["rank"], trace["scale"]) for data, trace in zip([own, *inputs], [derive_trace(), *traces])],
                         [((3, 3), 2, 2.0), ((3, 3), 1, 4.0), ((2, 3), 2, 0.5)])
        self.assertEqual([PARTS[trace["scale"]] for trace in traces], ["a quarter of", "twice"])
        self.assertEqual(second["product"], [[0.25, 0.5, -0.25], [-0.5, -1.0, 0.5], [0.5, 1.0, -0.5]])
        self.assertEqual(second["merged"], [[3.0, 1.0, -1.0], [-2.0, -3.0, 3.0], [3.0, 4.0, -4.0]])
        self.assertEqual((second["trained"], second["shipped"]), ([8.0, -10.0, 14.0], [4.25, -2.5, 6.5]))
        self.assertEqual(third["product"], [[1.0, 2.0, 1.0], [0.0, -2.0, -2.0]])
        self.assertEqual(third["merged"], [[1.5, 3.0, 0.5], [-1.0, -1.0, 2.0]])
        self.assertEqual((third["trained"], third["shipped"]), ([-0.5, 4.0], [0.0, 3.0]))
        self.assertEqual([(trace["counts"]["adapter"], trace["counts"]["weight"]) for trace in traces], [(6, 9), (10, 6)])
        for row in second["product"]:
            self.assertEqual([value / inputs[0]["B"][second["product"].index(row)][0] for value in row], inputs[0]["A"][0], "rank 1: each row of B A is a multiple of the one row of A")
        # The limits hold at their edges: each case just fits or just breaks one.
        def edited(data, change):
            out = copy.deepcopy(data)
            change(out)
            return out, derive_trace(weight=out["W"], lora_b=out["B"], lora_a=out["A"], alpha=out["alpha"], x=out["x"])
        for change, broken in [
            (lambda d: d.update(alpha=1.0), ["scale", "shipped"]),                        # a scale of 1.0: what shipped is right
            (lambda d: d.update(alpha=8.0), ["scale"]),                                   # 8.0 has no part named
            (lambda d: d["W"][0].__setitem__(0, -99.75), []),                             # six characters fit a cell
            (lambda d: d["W"][0].__setitem__(0, -100.0), ["cell width"]),                 # seven do not
            (lambda d: d["W"][0].__setitem__(0, 0.125), ["quarters"]),
            (lambda d: d["x"].__setitem__(1, 1.125), ["quarters"]),                       # an eighth, in a line of 32
            (lambda d: d.update(x=[1.0, 0.0, 1.0]), ["shipped"]),                         # A x is 0: the adapter adds nothing here
            (lambda d: d.update(x=[2.25, 1.25, -1.0]), []),                               # outputs for x = ... in 32 characters
            (lambda d: d.update(x=[2.25, 1.25, -1.25]), ["line"]),                        # in 33
        ]:
            self.assertEqual(limits_broken(*reversed(edited(inputs[0], change))), broken)
        for change, broken in [
            (lambda d: d.update(W=[row[:2] for row in d["W"]], A=[row[:2] for row in d["A"]], x=d["x"][:2]), ["shape"]),   # 2 by 2: four cells
            (lambda d: d["B"][1].__setitem__(1, -0.5), []),                               # the scaled product in quarters
            (lambda d: d["A"][1].__setitem__(2, 0.5), ["quarters"]),                      # 0.5 x 0.25 is an eighth
        ]:
            self.assertEqual(limits_broken(*reversed(edited(inputs[1], change))), broken)


if __name__ == "__main__":
    unittest.main()
