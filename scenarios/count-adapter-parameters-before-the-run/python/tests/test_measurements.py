"""Seeded property checks, and the measurement of what shipped.

The properties compare the lesson's functions with the same sizes found
another way (lesson_support.py) on thousands of seeded random lists of
layers. The measurement runs the estimate that shipped and the count on 600
seeded models of several widths, depths, and vocabularies, with three choices
of which layers get adapters, and pins what the lesson page reports."""
import random
import statistics
import unittest

from lesson_support import CHOICES, MODELS, cells_of_adapter, random_layers, random_models
from adapter_count import practice_answer
from adapter_count.solution import HIDDEN, LAYERS, RANK, TARGETS, count, estimate_shipped, targeted


class Properties(unittest.TestCase):
    def test_random_layers_have_the_count_that_their_matrices_give(self):
        rng = random.Random(6302)
        with_adapters = cells = 0
        for _ in range(3_000):
            layers, targets, rank = random_layers(rng)
            base, adapters, sizes = count(layers, targets, rank)
            self.assertEqual(base, sum(rows * columns for name, rows, columns in layers))
            wanted = {name: cells_of_adapter(rows, columns, rank) for name, rows, columns in layers if name.rsplit(".", 1)[-1] in targets}
            self.assertEqual(sizes, wanted, (layers, targets, rank))
            self.assertEqual(adapters, sum(wanted.values()))
            self.assertEqual([name for name, rows, columns in layers if targeted(name, targets)], list(sizes))
            with_adapters += len(sizes)
            cells += adapters
        self.assertEqual([with_adapters, cells], [3_936, 74_400])

    def test_the_practice_answer_counts_with_the_rank_of_each_kind(self):
        rng = random.Random(6303)
        smaller = 0
        for _ in range(2_000):
            layers, targets, rank = random_layers(rng)
            ranks = {kind: rng.choice([0, 1, 2]) for kind in rng.sample(["q", "v", "up", "down", "head"], rng.randint(0, 3))}
            base, adapters, sizes = practice_answer.count(layers, targets, ranks, rank)
            wanted = {name: cells_of_adapter(rows, columns, ranks.get(name.rsplit(".", 1)[-1], rank)) for name, rows, columns in layers if name.rsplit(".", 1)[-1] in targets}
            self.assertEqual(sizes, wanted, (layers, targets, ranks, rank))
            self.assertEqual(adapters, sum(wanted.values()))
            smaller += adapters < count(layers, targets, rank)[1]
        self.assertEqual(smaller, 193)


class Measurement(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = {}
        for layers, targets, rank, hidden, choice in random_models():
            base, adapters, sizes = count(layers, targets, rank)
            guess = estimate_shipped(layers, targets, rank, hidden)
            cls.rows.setdefault(choice, []).append((adapters / guess, 100 * adapters / base, 100 * sizes.get("head", 0) / adapters))

    def test_the_models_are_600_with_three_choices_of_layers(self):
        self.assertEqual(MODELS, {"seed": 6301, "models": 600})
        self.assertEqual({choice: len(rows) for choice, rows in self.rows.items()}, {"attention": 198, "blocks": 214, "everything": 188})
        self.assertEqual(CHOICES, {"attention": ["q", "v"], "blocks": ["q", "v", "up", "down"], "everything": ["q", "v", "up", "down", "head"]})
        self.assertEqual(random_models()[0], random_models()[0], "the same seed gives the same models")

    def test_the_estimate_is_exact_when_only_square_layers_get_adapters(self):
        self.assertEqual({ratio for ratio, share, head in self.rows["attention"]}, {1.0}, "in all 198 models")

    def test_with_the_wide_layers_of_the_blocks_the_count_is_1_75_times_the_estimate(self):
        self.assertEqual({ratio for ratio, share, head in self.rows["blocks"]}, {1.75}, "in all 214 models, whatever their width and depth")

    def test_with_the_head_the_count_is_two_to_twelve_times_the_estimate(self):
        ratios = [ratio for ratio, share, head in self.rows["everything"]]
        self.assertEqual([round(min(ratios), 2), round(statistics.median(ratios), 2), round(max(ratios), 2)], [1.8, 2.81, 12.46])
        heads = [head for ratio, share, head in self.rows["everything"]]
        self.assertEqual([round(min(heads)), round(statistics.median(heads)), round(max(heads))], [5, 39, 88], "the head is between 5 and 88 percent of the adapters")
        self.assertEqual(sum(1 for ratio in ratios if ratio > 3), 74, "more than three times the estimate in 74 of the 188 models")

    def test_the_ten_layers_of_the_lesson_in_numbers(self):
        base, adapters, sizes = count(LAYERS, TARGETS, RANK)
        guess = estimate_shipped(LAYERS, TARGETS, RANK, HIDDEN)
        self.assertEqual([base, guess, adapters, sizes["head"]], [35_962_880, 147_456, 717_568, 488_192])
        self.assertEqual([round(adapters / guess, 2), round(100 * sizes["head"] / adapters)], [4.87, 68])
        self.assertEqual(practice_answer.count(LAYERS, TARGETS, practice_answer.RANKS, RANK)[1], 351_424)
        self.assertEqual(adapters * 4, 2_870_272, "at four bytes for a parameter, the adapters are 2.9 megabytes; the estimate said 0.6")


if __name__ == "__main__":
    unittest.main()
