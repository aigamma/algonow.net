"""The measurement of what shipped, on seeded benchmarks whose truth is known.

A seeded world (lesson_support.py): a benchmark is a number of documents with
some questions each. A document is found by the retriever in 3 of 4 cases; its
questions are right in 92 of 100 cases when it is found, and in 15 of 100 when
it is missed. So the true accuracy is known, 72.75 in 100, which it never is
for a real benchmark, and each setting is 200 benchmarks: an interval of 95 in
100 should hold the true accuracy in about 190 of them. The chances are made
up, so the numbers show the size of the effect in this world. Every interval
below was produced by the lesson's own functions, with 200 resamples each."""
import random
import unittest

from lesson_support import RUN, TRUE_ACCURACY, benchmarks, by_document_another_way, by_question_another_way
from cluster_bootstrap.solution import by_document, by_question, interval


def study(documents, questions, together=True):
    """For 200 seeded benchmarks: in how many the interval holds the true
    accuracy, and its mean width in points, as shipped and by the rule."""
    holds, width = [0, 0], [0.0, 0.0]
    many = benchmarks(documents, questions, together)
    for number, documents_of_one in enumerate(many):
        for way, resample in enumerate((by_question, by_document)):
            low, high = interval(resample(documents_of_one, RUN["rounds"], random.Random(1000 + number)))
            holds[way] += low <= TRUE_ACCURACY <= high
            width[way] += (high - low) * 100
    return holds + [round(width[0] / len(many), 1), round(width[1] / len(many), 1)]


class Measurements(unittest.TestCase):
    def test_the_world_is_200_seeded_benchmarks_with_a_true_accuracy_of_72_75_in_100(self):
        many = benchmarks()
        right = sum(sum(results) for documents in many for results in documents.values())
        alike = sum(1 for documents in many for results in documents.values() if sum(results) in (0, 5))
        self.assertEqual([RUN, round(TRUE_ACCURACY, 4), len(many), {len(documents) for documents in many}, right, alike], [{"seed": 10301, "benchmarks": 200, "rounds": 200, "found": 0.75, "right_if_found": 0.92, "right_if_missed": 0.15}, 0.7275, 200, {8}, 5834, 981],
                         "5,834 of 8,000 answers are right, and in 981 of 1,600 documents all five questions come out the same way")
        self.assertTrue(benchmarks() == many and benchmarks(seed=10302) != many, "the same seed gives the same benchmarks")

    def test_on_a_seeded_benchmark_the_scores_are_the_ones_made_another_way(self):
        for documents in benchmarks()[:20]:
            self.assertEqual(by_question(documents, 50, random.Random(3)), by_question_another_way(documents, 50, random.Random(3)))
            self.assertEqual(by_document(documents, 50, random.Random(3)), by_document_another_way(documents, 50, random.Random(3)))

    def test_as_shipped_the_interval_holds_the_true_accuracy_in_three_of_four_benchmarks(self):
        self.assertEqual(study(8, 5), [148, 179, 25.4, 43.6], "with 8 documents of 5 questions the interval as shipped holds the true accuracy in 148 of 200 benchmarks, and the interval by document in 179; they are 25.4 and 43.6 points wide on average")

    def test_with_more_documents_the_interval_by_document_comes_near_95_in_100_and_the_one_that_shipped_does_not(self):
        self.assertEqual(study(40, 5), [146, 184, 11.8, 21.2], "with 40 documents: 146 of 200 as shipped, and 184 by document")

    def test_with_four_documents_no_way_of_drawing_holds_the_true_accuracy_often_enough(self):
        self.assertEqual(study(4, 10), [96, 141, 24.1, 52.0], "with 4 documents of 10 questions: 96 of 200 as shipped, and 141 by document")

    def test_where_every_question_stands_on_its_own_the_interval_that_shipped_is_the_right_one(self):
        self.assertEqual(study(8, 5, together=False), [193, 177, 26.6, 23.5], "193 of 200 as shipped; by document 177, a little too narrow with only 8 documents to draw from")

    def test_with_one_question_for_each_document_the_two_intervals_are_the_same(self):
        self.assertEqual(study(40, 1), [190, 190, 26.3, 26.3])

    def test_two_questions_from_each_document_already_make_the_interval_that_shipped_too_narrow(self):
        self.assertEqual(study(20, 2), [173, 186, 25.6, 32.0], "with 20 documents of 2 questions: 173 of 200 as shipped, and 186 by document")


if __name__ == "__main__":
    unittest.main()
