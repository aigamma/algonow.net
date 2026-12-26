"""Seeded checks and the measurement of what shipped.

A seeded training set of 1,200 questions and test sets of 600 questions
(lesson_support.py), in which a share of the test questions are copies of
training questions: half of the copies word for word, three in ten with other
capitals and spacing, and two in ten with one word changed. A copy is
answered right 97 times in 100, and any other question 70 times in 100.
Every number below was produced by running the lesson's own functions on
those sets."""
import unittest

from lesson_support import RUN, key_another_way, most_alike, sets, split_another_way, wilson
from seen_unseen import practice_answer
from seen_unseen.solution import TEST, TRAINING, count_right, key, split

KINDS = ["new", "word for word", "other capitals", "one word changed"]


def score(items):
    return [count_right(items), len(items)]


class Measurements(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.training, cls.test, cls.made = sets()
        cls.seen, cls.unseen = split(cls.test, cls.training)
        cls.new = [item for item, kind in zip(cls.test, cls.made) if kind == "new"]
        cls.copies = [item for item, kind in zip(cls.test, cls.made) if kind != "new"]
        bags = [set(key(question).split()) for question in cls.training]
        cls.alike = [most_alike(question, bags) for question, right in cls.test]

    def test_the_sets_are_1200_training_questions_and_600_test_questions(self):
        self.assertEqual([RUN, len(self.training), len(set(self.training)), len(self.test), [self.made.count(kind) for kind in KINDS]],
                         [{"seed": 9101, "training": 1200, "test": 600, "leaked": 0.3, "seen_right": 0.97, "unseen_right": 0.70}, 1200, 1200, 600, [428, 80, 62, 30]])
        self.assertTrue(sets() == (self.training, self.test, self.made), "the same seed gives the same sets")
        self.assertTrue(all(key(question) not in {key(one) for one in self.training} for question, right in self.new), "a new question has no key of the training data")

    def test_the_key_and_the_split_are_the_ones_made_another_way(self):
        for question in self.training[::5] + [question for question, right in self.test]:
            self.assertEqual(key(question), key_another_way(question))
        self.assertEqual((self.seen, self.unseen), tuple(split_another_way(self.test, self.training)))

    def test_the_one_score_rises_with_the_share_of_copies_and_the_new_questions_stay_where_they_are(self):
        rows = []
        for leaked in (0.0, 0.1, 0.3, 0.5):
            training, test, made = sets(leaked=leaked)
            rows.append([score(test), score([item for item, kind in zip(test, made) if kind == "new"])])
        self.assertEqual(rows, [[[434, 600], [434, 600]], [[440, 600], [383, 542]], [[450, 600], [284, 428]], [[491, 600], [217, 316]]],
                         "with no copy, one in ten, three in ten, and five in ten, the one score is 72, 73, 75, and 82 percent, and the new questions alone stay between 66 and 72")

    def test_a_copy_is_answered_right_97_times_in_100_and_a_new_question_66(self):
        self.assertEqual([score(self.copies), score(self.new), score(self.test), round(count_right(self.copies) / len(self.copies), 3), round(count_right(self.new) / len(self.new), 3)], [[166, 172], [284, 428], [450, 600], 0.965, 0.664])

    def test_the_texts_as_they_are_leave_92_copies_on_the_unseen_side(self):
        there = set(self.training)
        other = [item for item in self.test if item[0] not in there]
        self.assertEqual([score(other), len(other) - len(self.new), round(count_right(other) / len(other), 3)], [[373, 520], 92, 0.717], "a comparison without the key: 72 percent on what it takes for unseen")

    def test_the_key_leaves_the_30_copies_with_one_word_changed(self):
        self.assertEqual([len(self.seen), score(self.unseen), len(self.unseen) - len(self.new), round(count_right(self.unseen) / len(self.unseen), 3)], [142, [313, 458], 30, 0.683],
                         "the key finds 142 of the 172 copies, and gives 68 percent on the rest, where the new questions alone have 66")

    def test_an_overlap_of_words_finds_every_copy_and_takes_half_of_the_new_questions_too(self):
        rows = []
        for limit in (0.7, 0.8):
            other = [item for item, share in zip(self.test, self.alike) if share < limit]
            rows.append([len(self.test) - len(other), score(other), sum(1 for share, kind in zip(self.alike, self.made) if kind == "new" and share >= limit), sum(1 for share, kind in zip(self.alike, self.made) if kind != "new" and share < limit)])
        self.assertEqual(rows, [[393, [133, 207], 221, 0], [197, [266, 403], 32, 7]], "at 0.7 every copy is found, and 221 of the 428 new questions count as seen too; at 0.8 it is 32, and 7 copies are missed")
        seen, unseen = practice_answer.split(self.test[:60], self.training)
        self.assertEqual(seen, [item for item, share in zip(self.test[:60], self.alike[:60]) if share >= 0.7], "the practice answer gives the same split")

    def test_few_questions_leave_a_wide_interval(self):
        seen, unseen = split(TEST, TRAINING)
        self.assertEqual([[round(value, 3) for value in wilson(4, 7)], [round(value, 3) for value in wilson(313, 458)], score(TEST), score(seen), score(unseen)], [[0.25, 0.842], [0.639, 0.724], [9, 12], [5, 5], [4, 7]],
                         "four of seven leaves 25 to 84 percent, and 313 of 458 leaves 64 to 72")


if __name__ == "__main__":
    unittest.main()
