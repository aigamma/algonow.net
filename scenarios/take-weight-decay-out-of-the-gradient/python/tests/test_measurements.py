"""Seeded property checks, and the measurement of what shipped.

The properties compare the lesson's steps with the same weights found another
way (lesson_support.py), for random series of gradients. The measurement
takes a hundred steps for gradients of seven sizes, and for two hundred
series of gradients whose signs are thrown like a coin, and pins what the
decay took from the weight each way, as the lesson page reports it."""
import random
import statistics
import unittest

from lesson_support import SWEEP, alternating, from_history, random_signs
from decoupled_decay import practice_answer
from decoupled_decay.solution import BETA1, BETA2, DECAY, GRADIENTS, LR, START, STEPS, TINY, step_decoupled, step_plain, step_shipped, train

SETTINGS = (LR, DECAY, BETA1, BETA2, TINY)
WAYS = (("plain", step_plain), ("shipped", step_shipped), ("decoupled", step_decoupled))


def run(gradients, take_step, start=START):
    """The weights after each step for any series of gradients, with the step functions of the lesson."""
    weight = start
    state = {"m": 0.0, "v": 0.0}
    out = []
    for step, gradient in enumerate(gradients, start=1):
        weight = take_step(weight, gradient, state, step)
        out.append(weight)
    return out


class Properties(unittest.TestCase):
    def test_random_gradients_give_the_weights_that_their_whole_history_gives(self):
        rng = random.Random(6902)
        compared = 0
        for _ in range(300):
            gradients = [rng.gauss(0, rng.choice([0.01, 1.0, 50.0])) for _ in range(rng.randint(1, 40))]
            start = rng.uniform(-3, 3)
            for how, take_step in WAYS:
                ours = run(gradients, take_step, start)
                other = from_history(start, gradients, how, SETTINGS)
                self.assertLess(max(abs(one - two) for one, two in zip(ours, other)), 1e-9, (how, gradients[:3]))
                compared += len(ours)
        self.assertEqual(compared, 18_909, "weights compared in all")

    def test_gradients_a_thousand_times_as_large_change_nothing_but_what_shipped(self):
        rng = random.Random(6903)
        largest = {"plain": 0.0, "shipped": 0.0, "decoupled": 0.0}
        for _ in range(200):
            gradients = [rng.gauss(0, 1.0) for _ in range(60)]
            larger = [1000 * gradient for gradient in gradients]
            for how, take_step in WAYS:
                largest[how] = max(largest[how], abs(run(gradients, take_step)[-1] - run(larger, take_step)[-1]))
        self.assertLess(largest["plain"], 1e-6)
        self.assertLess(largest["decoupled"], 1e-6)
        self.assertEqual(round(largest["shipped"], 2), 0.21, "as shipped, the size of the gradients decides how far the decay pulls: a difference of up to 0.21 in sixty steps")

    def test_the_practice_answer_is_the_history_with_an_anchor(self):
        rng = random.Random(6904)
        for _ in range(100):
            size = rng.choice([0.04, 1.0, 4.0])
            anchor = rng.uniform(-2, 3)
            start = rng.uniform(-2, 3)
            ours = practice_answer.train(start, size, 50, anchor)
            other = from_history(start, alternating(size, 50), "decoupled", SETTINGS, anchor=anchor)
            self.assertLess(max(abs(one - two) for one, two in zip(ours, other)), 1e-9)


class Measurement(unittest.TestCase):
    def test_for_seven_sizes_of_gradient_what_the_decay_took_in_a_hundred_steps(self):
        self.assertEqual(SWEEP, {"sizes": [0.01, 0.04, 0.1, 0.4, 1.0, 4.0, 10.0], "seed": 6901, "runs": 200, "steps": 100})
        shipped, decoupled = [], []
        for size in SWEEP["sizes"]:
            plain = train(START, size, STEPS, step_plain)[-1]
            shipped.append(round(plain - train(START, size, STEPS, step_shipped)[-1], 4))
            decoupled.append(round(plain - train(START, size, STEPS, step_decoupled)[-1], 4))
        self.assertEqual(shipped, [0.8821, 0.8624, 0.779, 0.4006, 0.1839, 0.0483, 0.0195], "as shipped: from 0.88 for the smallest gradients down to 0.02 for the largest")
        self.assertEqual(decoupled, [0.1888] * 7, "taken from the weight: the same for every size")

    def test_with_signs_thrown_like_a_coin_the_picture_is_the_same(self):
        rows = {}
        for size in (0.04, 4.0):
            rng = random.Random(SWEEP["seed"])
            took_shipped, took_decoupled = [], []
            for _ in range(SWEEP["runs"]):
                gradients = random_signs(rng, size, SWEEP["steps"])
                plain = run(gradients, step_plain)[-1]
                took_shipped.append(plain - run(gradients, step_shipped)[-1])
                took_decoupled.append(plain - run(gradients, step_decoupled)[-1])
            rows[size] = [round(statistics.mean(took_shipped), 4), round(min(took_shipped), 4), round(max(took_shipped), 4),
                          round(statistics.mean(took_decoupled), 4), round(min(took_decoupled), 4), round(max(took_decoupled), 4)]
        self.assertEqual(rows, {0.04: [0.8785, 0.631, 1.1411, 0.1902, 0.1753, 0.2057], 4.0: [0.047, 0.0396, 0.0498, 0.1902, 0.1753, 0.2057]})

    def test_the_two_weights_of_the_lesson_in_numbers(self):
        busy = [round(train(START, GRADIENTS["busy"], STEPS, take_step)[-1], 4) for how, take_step in WAYS]
        quiet = [round(train(START, GRADIENTS["quiet"], STEPS, take_step)[-1], 4) for how, take_step in WAYS]
        self.assertEqual([busy, quiet], [[1.9824, 1.9341, 1.7936], [1.9824, 1.12, 1.7936]])
        self.assertEqual([round(100 * (1 - 1.9341 / 1.9824), 1), round(100 * (1 - 1.12 / 1.9824), 1), round(100 * (1 - 1.7936 / 1.9824), 1)], [2.4, 43.5, 9.5],
                         "as shares of where the weight would stand without decay")


if __name__ == "__main__":
    unittest.main()
