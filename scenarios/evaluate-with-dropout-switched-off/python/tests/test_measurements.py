"""Seeded checks and the measurement of what shipped.

A seeded checkpoint with 32 weights and 2,000 validation examples, and a
second checkpoint a small step away (lesson_support.py). The rate is one
tenth, as in most fine-tunes of a transformer, and one half as in the lesson.
Every number below was produced by running the lesson's own functions on
those checkpoints."""
import random
import statistics
import unittest

from lesson_support import RUN, checkpoint, score_another_way, stays
from eval_mode.solution import EXAMPLES, MODEL, count_right, forward, validate, validate_shipped

RUNS = 200


class Measurements(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.weights, cls.examples, cls.other = checkpoint()
        cls.plain = count_right({"weights": cls.weights, "rate": 0.1, "training": False}, cls.examples, None)
        cls.plain_other = count_right({"weights": cls.other, "rate": 0.1, "training": False}, cls.examples, None)
        first = {"weights": cls.weights, "rate": 0.1, "training": True}
        second = {"weights": cls.other, "rate": 0.1, "training": True}
        cls.noisy = [count_right(first, cls.examples, random.Random(1000 + run)) for run in range(RUNS)]
        cls.noisy_other = [count_right(second, cls.examples, random.Random(5000 + run)) for run in range(RUNS)]

    def test_the_checkpoint_is_32_weights_and_2000_examples(self):
        self.assertEqual([RUN, len(self.weights), len(self.other), len(self.examples), {len(inputs) for inputs, label in self.examples}],
                         [{"seed": 8101, "examples": 2000, "inputs": 32, "noise": 1.6, "step": 0.12}, 32, 32, 2000, {32}])
        self.assertEqual(sum(label for inputs, label in self.examples), 1021, "about half of the examples have the label 1")
        again = checkpoint()
        self.assertTrue(again[0] == self.weights and again[1] == self.examples and again[2] == self.other, "the same seed gives the same checkpoint")

    def test_every_score_in_training_mode_is_the_score_of_the_inputs_that_stay(self):
        for rate in (0.1, 0.5):
            one = {"weights": self.weights, "rate": rate, "training": True}
            rng = random.Random(7)
            names = random.Random(7)
            for inputs, label in self.examples[:300]:
                self.assertAlmostEqual(forward(one, inputs, rng), score_another_way(self.weights, inputs, rate, stays(32, rate, names)), places=9)

    def test_in_evaluation_mode_the_checkpoint_gets_1760_of_2000_every_time(self):
        self.assertEqual([self.plain, self.plain_other], [1760, 1754], "88.0 percent, and 87.7 for the checkpoint a small step away")
        one = {"weights": self.weights, "rate": 0.1, "training": True}
        self.assertEqual([validate(one, self.examples), validate(one, self.examples), one["training"]], [1760, 1760, False])
        self.assertEqual(count_right({"weights": self.weights, "rate": 0.5, "training": False}, self.examples, None), 1760, "in evaluation mode the rate does not matter")

    def test_with_dropout_on_the_same_checkpoint_gets_1655_to_1722(self):
        self.assertEqual([round(statistics.mean(self.noisy), 1), min(self.noisy), max(self.noisy), round(statistics.stdev(self.noisy), 1)], [1686.4, 1655, 1722, 12.1],
                         "200 validations of one checkpoint at a rate of one tenth: 84.3 percent on average, and 67 right answers between the lowest and the highest")
        self.assertEqual(sum(1 for right in self.noisy if right >= self.plain), 0, "not one of them reaches the result in evaluation mode")
        one = {"weights": self.weights, "rate": 0.1, "training": True}
        self.assertEqual(validate_shipped(one, self.examples, 1000), self.noisy[0], "what shipped is such a run")

    def test_the_worse_of_two_checkpoints_wins_74_of_200_comparisons(self):
        wins = sum(1 for one, other in zip(self.noisy, self.noisy_other) if other > one)
        ties = sum(1 for one, other in zip(self.noisy, self.noisy_other) if other == one)
        self.assertEqual([wins, ties, self.plain - self.plain_other], [74, 7, 6], "the checkpoint that is 6 right answers worse scores higher in 74 of 200 pairs of validations")
        self.assertEqual(round(statistics.mean(self.noisy_other), 1), 1681.7)

    def test_at_a_rate_of_one_half_the_result_falls_to_72_percent(self):
        one = {"weights": self.weights, "rate": 0.5, "training": True}
        heavy = [count_right(one, self.examples, random.Random(1000 + run)) for run in range(60)]
        self.assertEqual([round(statistics.mean(heavy), 1), min(heavy), max(heavy)], [1445.2, 1395, 1489], "60 validations at a rate of one half: 72.3 percent on average")

    def test_on_average_the_score_of_an_example_is_what_it_is_without_dropout(self):
        one = {"weights": MODEL["weights"], "rate": 0.5, "training": True}
        inputs = EXAMPLES[5][0]
        rng = random.Random(2)
        scores = [forward(one, inputs, rng) for _ in range(100000)]
        rng = random.Random(2)
        undivided = [sum(weight * value for weight, value, keep in zip(one["weights"], inputs, stays(6, 0.5, rng)) if keep) for _ in range(100000)]
        self.assertEqual([round(statistics.mean(scores), 3), round(statistics.mean(undivided), 3), round(statistics.stdev(scores), 2)], [1.678, 0.839, 1.67],
                         "the plain score is 1.67: with the division the mean is that, and without it half of that")

    def test_the_ten_examples_of_the_lesson_in_numbers(self):
        one = {"weights": MODEL["weights"], "rate": 0.5, "training": True}
        counts = [validate_shipped(one, EXAMPLES, seed) for seed in range(1, 1001)]
        self.assertEqual([round(statistics.mean(counts), 2), min(counts), max(counts)], [6.95, 3, 10])
        self.assertEqual([counts.count(right) for right in range(11)], [0, 0, 0, 9, 41, 91, 218, 268, 253, 101, 19], "1,000 validations in training mode: 101 give the true 9 of 10, and 19 give 10")
        self.assertEqual(counts[:3], [7, 8, 6])


if __name__ == "__main__":
    unittest.main()
