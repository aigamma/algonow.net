"""Property checks and measurements behind the lesson page.

Seeded random weights and adapters, with entries in quarters so that floats
hold every value exactly, compare the product, the merge, and the two ways of
computing an output with the same arithmetic over exact fractions; the last
group measures the merge that shipped against the correct one on the lesson's
own matrices. The random cases are reproducible, so every expectation here is
stable."""
import random
import unittest

from lesson_support import as_floats, exact_apply, exact_merge, exact_product, random_case, random_matrix
from lora_merge import practice_answer
from lora_merge.solution import ALPHA, A, B, W, X, adapter_forward, apply, matmul, merge


class Properties(unittest.TestCase):
    def test_products_match_exact_fractions_on_seeded_random_matrices(self):
        rng = random.Random(7)
        for _ in range(200):
            rows, inner, columns = rng.randint(1, 5), rng.randint(1, 5), rng.randint(1, 5)
            left, right = random_matrix(rng, rows, inner), random_matrix(rng, inner, columns)
            product = matmul(left, right)
            self.assertEqual(product, as_floats(exact_product(left, right)))
            self.assertEqual((len(product), len(product[0])), (rows, columns))

    def test_the_merged_weight_always_computes_what_the_adapter_computes(self):
        rng = random.Random(23)
        for _ in range(300):
            case = random_case(rng)
            merged = merge(case["weight"], case["b"], case["a"], case["alpha"])
            for merged_row, exact_row in zip(merged, as_floats(exact_merge(case["weight"], case["b"], case["a"], case["alpha"])), strict=True):
                for got, want in zip(merged_row, exact_row, strict=True):
                    self.assertAlmostEqual(got, want, places=9)     # a rank of three makes alpha / 3 inexact for these values of alpha
            trained = adapter_forward(case["weight"], case["b"], case["a"], case["alpha"], case["x"])
            served = apply(merged, case["x"])
            exact = [float(value) for value in exact_apply(exact_merge(case["weight"], case["b"], case["a"], case["alpha"]), case["x"])]
            for got_trained, got_served, want in zip(trained, served, exact, strict=True):
                self.assertAlmostEqual(got_trained, want, places=9)
                self.assertAlmostEqual(got_served, want, places=9)

    def test_merging_then_unmerging_returns_the_weight_to_within_rounding(self):
        """The round trip is exact when the scale is exact in floats (rank 1, 2,
        or 4 here) and off in the last bits when it is not (rank 3)."""
        rng = random.Random(41)
        inexact = 0
        for _ in range(300):
            case = random_case(rng)
            merged = merge(case["weight"], case["b"], case["a"], case["alpha"])
            recovered = practice_answer.unmerge(merged, case["b"], case["a"], case["alpha"])
            largest = max(abs(got - want) for got_row, want_row in zip(recovered, case["weight"]) for got, want in zip(got_row, want_row))
            self.assertLess(largest, 1e-12)
            if len(case["a"]) != 3:
                self.assertEqual(recovered, case["weight"], "an exact scale gives the weight back bit for bit")
            inexact += recovered != case["weight"]
            self.assertEqual(merge(case["weight"], case["b"], case["a"], 0.0), case["weight"])
        self.assertGreater(inexact, 10, "with a scale of alpha / 3 the round trip leaves rounding error behind")


class TheMergeThatShipped(unittest.TestCase):
    """The evaluation that separates the two merges, on the lesson's own matrices."""

    def test_its_outputs_are_not_the_outputs_that_were_evaluated(self):
        trained = adapter_forward(W, B, A, ALPHA, X)
        shipped = apply(merge(W, B, A, alpha=len(A)), X)
        self.assertEqual((trained, shipped), ([11.0, -0.5, 2.0], [9.0, -0.75, 3.5]))
        self.assertEqual([abs(a - b) for a, b in zip(trained, shipped)], [2.0, 0.25, 1.5])

    def test_it_applies_exactly_half_of_the_adapter_here(self):
        base = apply(W, X)
        trained = adapter_forward(W, B, A, ALPHA, X)
        shipped = apply(merge(W, B, A, alpha=len(A)), X)
        for base_value, trained_value, shipped_value in zip(base, trained, shipped, strict=True):
            self.assertEqual((shipped_value - base_value) * (ALPHA / len(A)), trained_value - base_value)
        self.assertEqual(ALPHA / len(A), 2.0)

    def test_it_is_right_only_when_alpha_equals_the_rank(self):
        for alpha in (1.0, 2.0, 4.0, 16.0):
            correct = merge(W, B, A, alpha)
            shipped = merge(W, B, A, alpha=len(A))
            self.assertEqual(correct == shipped, alpha == len(A), f"alpha {alpha}")

    def test_a_fresh_adapter_changes_nothing(self):
        zeros = [[0.0] * len(A) for _ in W]
        self.assertEqual(merge(W, zeros, A, ALPHA), W)
        self.assertEqual(adapter_forward(W, zeros, A, ALPHA, X), apply(W, X))
        self.assertNotEqual(merge(W, B, A, ALPHA), W)

    def test_the_adapter_is_smaller_than_the_weight_only_when_the_layer_is_large(self):
        size = lambda outputs, inputs, rank: rank * (outputs + inputs)
        self.assertGreater(size(3, 3, 2), 3 * 3, "at three by three a rank two adapter is larger than the weight")
        self.assertEqual(size(4096, 4096, 8) / (4096 * 4096), 1 / 256)
        self.assertAlmostEqual(100 * size(4096, 4096, 8) / (4096 * 4096), 0.390625, places=12)


if __name__ == "__main__":
    unittest.main()
