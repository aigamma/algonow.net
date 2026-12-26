"""The measurement of what shipped, on seeded questions.

A seeded world (lesson_support.py): 1,000 questions over 6 documents of 8
chunks each. The answer of a question is a run of three to six steps that
follow each other in one document, and those chunks score high; one or two
chunks of another document score nearly as high. The scores are made up, so
the numbers show how often a listing by score puts steps out of order in this
world, and nothing about a real retriever. No model reads the prompts: what a
model does with steps that are out of order is not measured here. Every number
below was produced by running the lesson's own functions."""
import unittest

from lesson_support import RUN, out_of_order, questions, reading_order_another_way
from reading_order import practice_answer, starter
from reading_order.solution import K, by_score, in_reading_order

QUESTIONS = questions()
SHIPPED = [by_score(chunks, K) for chunks in QUESTIONS]
RULED = [in_reading_order(chosen) for chosen in SHIPPED]


def short(listing):
    """A listing as the practice file takes it: document, place, and text."""
    return [(document, place, text) for document, place, score, text in listing]


class Measurements(unittest.TestCase):
    def test_the_questions_are_1000_seeded_lists_of_48_chunks_with_a_run_of_steps(self):
        shown = [len({chunk[0] for chunk in chosen}) for chosen in SHIPPED]
        self.assertEqual([RUN, len(QUESTIONS), {len(chunks) for chunks in QUESTIONS}, K, [shown.count(number) for number in (1, 2, 3)]], [{"seed": 10201, "questions": 1000, "documents": 6, "chunks": 8}, 1000, {48}, 4, [307, 693, 0]],
                         "the four best chunks come from one document in 307 questions and from two in 693")
        self.assertTrue(questions() == QUESTIONS and questions(seed=10202) != QUESTIONS, "the same seed gives the same questions")

    def test_on_the_seeded_questions_the_listing_is_the_one_made_another_way(self):
        for k in (2, 4, 8):
            for chunks in QUESTIONS:
                chosen = by_score(chunks, k)
                self.assertEqual([chunk[2] for chunk in chosen], sorted((chunk[2] for chunk in chunks), reverse=True)[:k])
                self.assertEqual(in_reading_order(chosen), reading_order_another_way(chosen))

    def test_as_shipped_the_steps_of_a_document_are_out_of_order_in_most_questions(self):
        last_first = sum(1 for chosen in SHIPPED if len([chunk for chunk in chosen if chunk[0] == chosen[0][0]]) > 1 and chosen[0][1] == max(chunk[1] for chunk in chosen if chunk[0] == chosen[0][0]))
        between = sum(1 for chosen in SHIPPED if any(chosen[number][0] != chosen[number - 1][0] and any(chunk[0] == chosen[number - 1][0] for chunk in chosen[number + 1:]) for number in range(1, len(chosen) - 1)))
        self.assertEqual([sum(1 for chosen in SHIPPED if out_of_order(chosen)), sum(out_of_order(chosen) for chosen in SHIPPED), last_first, between], [866, 1913, 291, 386],
                         "in 866 of 1,000 questions at least one pair of steps stands the wrong way round, 1,913 pairs in all; in 291 the listing begins with the last of the chosen steps; in 386 a chunk of another document stands between two steps")

    def test_by_the_rule_no_step_is_out_of_order_and_the_same_chunks_are_shown(self):
        self.assertEqual([sum(1 for ruled in RULED if out_of_order(ruled)), sum(1 for chosen, ruled in zip(SHIPPED, RULED) if sorted(chosen) == sorted(ruled)), sum(1 for chosen, ruled in zip(SHIPPED, RULED) if ruled[0][0] == chosen[0][0]),
                          sum(1 for ruled in RULED if in_reading_order(ruled) == ruled)], [0, 1000, 1000, 1000], "no pair out of order, the same four chunks in every question, and the document of the best chunk first in every one")

    def test_the_more_chunks_are_shown_the_more_often_they_are_out_of_order(self):
        table = [sum(1 for chunks in QUESTIONS if out_of_order(by_score(chunks, k))) for k in (2, 3, 4, 6, 8)]
        self.assertEqual(table, [368, 663, 866, 962, 980], "with 2, 3, 4, 6, and 8 chunks shown")

    def test_by_the_rule_the_best_chunk_is_no_longer_first_in_most_questions(self):
        where = [ruled.index(chosen[0]) for chosen, ruled in zip(SHIPPED, RULED)]
        self.assertEqual([where.count(place) for place in range(K)], [365, 311, 243, 81], "the best chunk stands first in 365 questions, second in 311, third in 243, and last in 81")

    def test_a_step_that_was_not_chosen_stays_missing(self):
        added = []
        for ruled in RULED:
            steps = [chunk[1] for chunk in ruled if chunk[0] == ruled[0][0]]
            added.append(max(steps) - min(steps) + 1 - len(steps))
        self.assertEqual([sum(1 for count in added if count), sum(added)], [423, 646], "in 423 questions the first document is shown with a step missing between two of its steps: 646 chunks would fill those gaps")

    def test_the_practice_answer_marks_the_gaps_and_the_practice_file_as_shipped_marks_none(self):
        marked = [practice_answer.with_gaps(short(ruled)).count(practice_answer.GAP) for ruled in RULED]
        self.assertEqual([sum(1 for count in marked if count), sum(marked), sum(starter.with_gaps(short(ruled)).count(starter.GAP) for ruled in RULED)], [484, 580, 0],
                         "the answer marks 580 gaps in 484 questions; as the practice file ships, none is marked")


if __name__ == "__main__":
    unittest.main()
