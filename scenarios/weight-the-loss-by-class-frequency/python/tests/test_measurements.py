"""Seeded property checks, and the measurement of what shipped.

The properties compare the lesson's losses with losses found another way
(lesson_support.py) on seeded sets of labels and chances. The measurement
fits a small classifier to 4,000 seeded tickets under the plain loss, under
the full weights, and under their square roots, tests each on 4,000 other
tickets, and pins what the lesson page reports."""
import random
import unittest

from lesson_support import RUN, best_constant_by_search, chances_of, data, fit, loss_another_way
from class_weights import practice_answer
from class_weights.solution import TICKETS, best_constant, class_weights, loss_shipped, loss_weighted


class Measurement(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        (cls.train_x, cls.train_y), (cls.test_x, cls.test_y) = data()
        cls.full = class_weights(cls.train_y)
        cls.root = practice_answer.class_weights(cls.train_y, 0.5)
        cls.models = {"plain": fit(cls.train_x, cls.train_y, {0: 1.0, 1: 1.0}), "full": fit(cls.train_x, cls.train_y, cls.full), "root": fit(cls.train_x, cls.train_y, cls.root)}
        cls.chances = {name: chances_of(model, cls.test_x) for name, model in cls.models.items()}

    def decide(self, name, threshold=0.5):
        """(flags, found, false alarms, right decisions) on the test tickets."""
        flagged = [chance >= threshold for chance in self.chances[name]]
        found = sum(1 for flag, label in zip(flagged, self.test_y) if flag and label == 1)
        false_alarms = sum(1 for flag, label in zip(flagged, self.test_y) if flag and label == 0)
        return [found + false_alarms, found, false_alarms, found + (len(self.test_y) - sum(self.test_y) - false_alarms)]

    def test_the_tickets_are_4000_to_fit_on_and_4000_to_test_on(self):
        self.assertEqual(RUN, {"seed": 7501, "train": 4000, "test": 4000, "rate": 0.05, "shift": 1.5})
        self.assertEqual([len(self.train_y), sum(self.train_y), len(self.test_y), sum(self.test_y)], [4_000, 190, 4_000, 189])
        self.assertEqual([round(self.full[0], 4), round(self.full[1], 4), round(self.root[0], 4), round(self.root[1], 4)], [0.5249, 10.5263, 0.7245, 3.2444])
        self.assertEqual(data()[0][1][:20], self.train_y[:20], "the same seed gives the same tickets")

    def test_every_loss_is_the_one_found_class_by_class(self):
        rng = random.Random(7502)
        for _ in range(300):
            labels = [1 if rng.random() < 0.2 else 0 for _ in range(rng.randint(2, 40))]
            if len(set(labels)) < 2:
                continue
            chances = [rng.uniform(0.01, 0.99) for _ in labels]
            for weights in ({0: 1.0, 1: 1.0}, class_weights(labels), practice_answer.class_weights(labels, 0.5)):
                self.assertAlmostEqual(loss_weighted(labels, chances, weights), loss_another_way(labels, chances, weights), places=10)
                self.assertAlmostEqual(best_constant(labels, weights), best_constant_by_search(labels, weights), delta=0.0006)
            self.assertAlmostEqual(loss_shipped(labels, chances), loss_another_way(labels, chances, {0: 1.0, 1: 1.0}), places=10)
            self.assertAlmostEqual(best_constant(labels, class_weights(labels)), 0.5, places=9, msg="full weights always put the best single chance at one half")

    def test_fitted_to_the_plain_loss_the_classifier_finds_18_of_189(self):
        self.assertEqual(self.decide("plain"), [22, 18, 4, 3_825])
        self.assertEqual([round(100 * 18 / 189, 1), round(100 * 3_825 / 4_000, 1), round(sum(self.chances["plain"]) / 4_000, 3), round(189 / 4_000, 3)], [9.5, 95.6, 0.046, 0.047],
                         "its mean chance is the rate at which tickets need a person")

    def test_fitted_to_the_full_weights_it_finds_152_and_raises_884_false_alarms(self):
        self.assertEqual(self.decide("full"), [1_036, 152, 884, 3_079])
        self.assertEqual([round(100 * 152 / 189, 1), round(100 * 3_079 / 4_000, 1), round(100 * 152 / 1_036, 1), round(sum(self.chances["full"]) / 4_000, 3)], [80.4, 77.0, 14.7, 0.33])

    def test_with_the_square_roots_it_finds_77_and_raises_141_false_alarms(self):
        self.assertEqual(self.decide("root"), [218, 77, 141, 3_747])
        self.assertEqual([round(100 * 77 / 189, 1), round(100 * 3_747 / 4_000, 1), round(sum(self.chances["root"]) / 4_000, 3)], [40.7, 93.7, 0.142])

    def test_the_plain_fit_with_a_threshold_at_the_rate_decides_like_the_full_weights(self):
        rate = sum(self.train_y) / len(self.train_y)
        self.assertEqual([round(rate, 4), self.decide("plain", rate)], [0.0475, [1_037, 152, 885, 3_078]])
        same = sum(1 for plain, full in zip(self.chances["plain"], self.chances["full"]) if (plain >= rate) == (full >= 0.5))
        self.assertEqual(same, 3_999, "the two ways decide alike for all but one of 4,000 tickets")

    def test_with_full_weights_a_chance_of_one_half_is_a_rate_of_four_in_a_hundred(self):
        middle = [label for chance, label in zip(self.chances["full"], self.test_y) if 0.4 <= chance < 0.6]
        self.assertEqual([len(middle), sum(middle), round(100 * sum(middle) / len(middle), 1)], [645, 28, 4.3])

    def test_the_twenty_tickets_of_the_lesson_in_numbers(self):
        labels = [label for ticket, label, early, late in TICKETS]
        weights = class_weights(labels)
        self.assertEqual([round(weights[1] / weights[0], 1), round(884 / (4_000 - 189) * 100, 1)], [9.0, 23.2], "a ticket that needs a person weighs nine times one that needs nobody; and 23.2 percent of those are flagged in the measurement")


if __name__ == "__main__":
    unittest.main()
