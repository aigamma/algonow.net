"""Seeded checks and the measurement of what shipped.

A seeded set of 1,000 labeled points (lesson_support.py): three classes
around three centers, and about one label in twenty flipped to another class.
The model that scores an example has not seen it: the class centers for the
even examples come from the odd ones, and the other way round. Every number
below was produced by running the lesson's own functions on that set. A model
that knows the set by heart and a second annotator are measured on the same
set."""
import unittest

from lesson_support import CLASSES, RUN, by_neighbors, held_out, points, ranked_another_way, second_annotator
from loss_review import practice_answer
from loss_review.solution import EXAMPLES, WRONG, first_in_file, found, highest_loss, loss, ranked

BUDGETS = [25, 50, 100, 150, 200]


class Measurements(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.where, cls.truth, cls.labels = points()
        cls.wrong = {number for number, (label, true) in enumerate(zip(cls.labels, cls.truth), start=1) if label != true}
        cls.examples = held_out(cls.where, cls.labels)
        cls.order = [number for score, number in ranked(cls.examples)]
        cls.says = [practice_answer.suggested(probabilities)[0] for label, probabilities in cls.examples]

    def test_the_set_is_1000_examples_with_48_wrong_labels(self):
        self.assertEqual([RUN, len(self.labels), len(self.wrong), [self.truth.count(name) for name in CLASSES], [self.labels.count(name) for name in CLASSES]],
                         [{"seed": 8701, "examples": 1000, "flipped": 0.05, "spread": 1.0}, 1000, 48, [332, 335, 333], [336, 338, 326]])
        self.assertTrue(points() == (self.where, self.truth, self.labels), "the same seed gives the same set")
        for label, probabilities in self.examples:
            self.assertAlmostEqual(sum(probabilities.values()), 1.0, places=9)

    def test_the_ranking_is_the_one_made_another_way(self):
        self.assertTrue(self.order == ranked_another_way(self.examples))
        self.assertEqual([len(self.order), sorted(self.order) == list(range(1, 1001))], [1000, True], "every example is in the ranking once")

    def test_the_model_gives_the_true_class_for_883_examples_and_disagrees_with_155_labels(self):
        right = sum(1 for name, true in zip(self.says, self.truth) if name == true)
        disagree = [number for number, (name, label) in enumerate(zip(self.says, self.labels), start=1) if name != label]
        corrected = sum(1 for number in self.wrong if self.says[number - 1] == self.truth[number - 1])
        self.assertEqual([right, len(disagree), found(disagree, self.wrong), corrected], [883, 155, 45, 41],
                         "the model prefers another class than the label for 155 examples, 45 of them with a wrong label; for 41 of the 48 wrong labels it names the true class")

    def test_in_the_order_of_the_file_a_review_of_50_finds_2_wrong_labels(self):
        self.assertEqual([found(first_in_file(self.examples, budget), self.wrong) for budget in BUDGETS], [1, 2, 3, 5, 7])

    def test_by_loss_a_review_of_50_finds_37_of_the_48_wrong_labels(self):
        self.assertEqual([found(highest_loss(self.examples, budget), self.wrong) for budget in BUDGETS], [25, 37, 41, 46, 46])
        places = sorted(self.order.index(number) + 1 for number in self.wrong)
        first_right = min(self.order.index(number) + 1 for number in range(1, 1001) if number not in self.wrong)
        agreed = sorted(self.order.index(number) + 1 for number in self.wrong if self.says[number - 1] == self.labels[number - 1])
        self.assertEqual([first_right, places[len(places) // 2], agreed], [26, 25, [148, 212, 303]],
                         "the first 25 places are all wrong labels; three wrong labels are ones that the model agrees with, and they are far down the list")
        mean = lambda numbers: round(sum(loss(*self.examples[number - 1]) for number in numbers) / len(numbers), 3)
        self.assertEqual([mean(self.wrong), mean([number for number in range(1, 1001) if number not in self.wrong])], [4.471, 0.284])

    def test_the_first_50_examples_that_the_model_disagrees_with_hold_16_wrong_labels(self):
        disagree = [number for number, (name, label) in enumerate(zip(self.says, self.labels), start=1) if name != label]
        self.assertEqual([found(disagree[:budget], self.wrong) for budget in BUDGETS], [6, 16, 26, 44, 45], "the model's disagreements, taken in the order of the file and not by loss")

    def test_a_model_that_knows_the_set_by_heart_gives_every_label_the_same_loss(self):
        by_heart = by_neighbors(self.where, self.labels, 1, True)
        self.assertEqual([len({round(loss(label, probabilities), 9) for label, probabilities in by_heart}), round(loss(*by_heart[0]), 6), highest_loss(by_heart, 50) == list(range(1, 51)), found(highest_loss(by_heart, 50), self.wrong)], [1, 0.167054, True, 2],
                         "one nearest neighbor, with each example as its own neighbor: the ranking is the order of the file")
        apart = by_neighbors(self.where, self.labels, 7, False)
        self.assertEqual([found(highest_loss(apart, budget), self.wrong) for budget in (50, 100)], [30, 41], "seven neighbors, and an example is not its own neighbor")

    def test_a_second_annotator_disagrees_on_90_examples_that_hold_all_48_wrong_labels(self):
        second = second_annotator(self.truth, 8702)
        differ = [number for number, (one, other) in enumerate(zip(self.labels, second), start=1) if one != other]
        own = sum(1 for label, true in zip(second, self.truth) if label != true)
        self.assertEqual([len(differ), found(differ, self.wrong), own, len(second)], [90, 48, 43, 1000], "at the price of 1,000 more labels, 43 of them wrong in their turn")
        self.assertEqual([found(first_in_file(EXAMPLES, 4), WRONG), found(highest_loss(EXAMPLES, 4), WRONG)], [1, 3], "and the twelve examples of the lesson: 1 and 3")


if __name__ == "__main__":
    unittest.main()
