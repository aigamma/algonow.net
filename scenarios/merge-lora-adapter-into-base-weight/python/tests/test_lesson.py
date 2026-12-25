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


def derive_trace():
    """Everything the animation needs, from the real functions: the shapes,
    the scale, the product B A, the scaled update, the merged weight, the
    input vector with the base output, the two steps of the adapter and its
    output, the merged weight's output, the output of what shipped, the
    adapter's size against the weight's, and the practice answer's recovered
    weight. Every number is a half or a quarter, so no rounding is involved.
    The animation's JavaScript port must reproduce this exactly."""
    rank = len(A)
    scale = ALPHA / rank
    product = matmul(B, A)
    merged = merge(W, B, A, ALPHA)
    low = apply(A, X)
    return {
        "rank": rank, "alpha": ALPHA, "scale": scale,
        "product": product,
        "delta": [[scale * value for value in row] for row in product],
        "merged": merged,
        "x": X, "base": apply(W, X), "low": low, "up": apply(B, low),
        "trained": adapter_forward(W, B, A, ALPHA, X),
        "served": apply(merged, X),
        "shipped": apply(merge(W, B, A, alpha=rank), X),
        "counts": {"adapter": rank * (len(W) + len(W[0])), "weight": len(W) * len(W[0]), "realAdapter": 8 * (4096 + 4096), "realWeight": 4096 * 4096},
        "practice": {"recovered": practice_answer.unmerge(merged, B, A, ALPHA)},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on matrices.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift."""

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


if __name__ == "__main__":
    unittest.main()
