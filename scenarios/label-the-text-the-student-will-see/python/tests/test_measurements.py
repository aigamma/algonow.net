"""Seeded property checks, and the measurement of what shipped.

The properties compare the lesson's labels with the same labels found another
way (lesson_support.py) on 5,000 seeded tickets. The measurement counts, for
several cuts, the labels that depend on words the student never sees: for
tickets that tell a story, with the request at the start or at the end, and
for tickets with the request at any place; it counts the labels as shipped
that a reader of twelve words can agree with; and it pins what the lesson
page reports."""
import collections
import unittest

from lesson_support import RUN, both_ends, everything, first_words, label_by_places, tickets
from seen_text import practice_answer
from seen_text.solution import LIMIT, SIGNS, TICKETS, changed, cut, labels_seen, labels_shipped, teacher


class Measurement(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.story = tickets()
        cls.anywhere = tickets(where="anywhere")

    def pairs(self, rows):
        return [(ticket, text) for ticket, text, place in rows]

    def test_the_tickets_are_5000_of_which_4207_hold_a_request(self):
        self.assertEqual(RUN, {"seed": 7101, "tickets": 5000, "shortest": 8, "longest": 40, "with_request": 0.85})
        self.assertEqual([len(self.story), sum(1 for row in self.story if row[2] is not None), sum(1 for row in self.anywhere if row[2] is not None)], [5_000, 4_207, 4_213])
        self.assertEqual(tickets()[:3], self.story[:3], "the same seed gives the same tickets")

    def test_every_label_is_the_one_that_the_places_of_the_signs_give(self):
        for rows in (self.story, self.anywhere):
            for ticket, text, place in rows[:2_500]:
                self.assertEqual(teacher(text), label_by_places(text, SIGNS, everything), ticket)
                for limit in (8, 12, 20):
                    self.assertEqual(teacher(cut(text, limit)), label_by_places(text, SIGNS, first_words(limit)), (ticket, limit))
                    self.assertEqual(practice_answer.teacher(practice_answer.cut(text, limit)), label_by_places(text, SIGNS, both_ends(limit)), (ticket, limit))

    def test_a_label_changes_exactly_when_the_request_is_past_the_cut(self):
        for ticket, text, place in self.story:
            self.assertEqual(teacher(cut(text, LIMIT)) != teacher(text), place is not None and place >= LIMIT, ticket)

    def test_in_tickets_that_tell_a_story_a_third_of_the_labels_depend_on_unseen_words(self):
        pairs = self.pairs(self.story)
        start = [len(changed(pairs, limit)) for limit in (8, 12, 20, 32)]
        ends = [len(practice_answer.changed(pairs, limit)) for limit in (8, 12, 20, 32)]
        self.assertEqual([start, ends], [[2_071, 1_751, 1_154, 369], [1_065, 294, 132, 22]])
        self.assertEqual([round(100 * start[1] / 5_000, 1), round(100 * ends[1] / 5_000, 1)], [35.0, 5.9], "twelve words from the start, and six from each end")

    def test_a_reader_of_twelve_words_agrees_with_65_percent_of_the_labels_as_shipped(self):
        pairs = self.pairs(self.story)
        whole = labels_shipped(pairs)
        seen = labels_seen(pairs, LIMIT)
        self.assertEqual(sum(1 for ticket, text in pairs if whole[ticket] == seen[ticket]), 3_249, "3,249 of 5,000 is 65.0 percent")
        hidden = collections.Counter(whole[ticket] for ticket, text in pairs if seen[ticket] == "question")
        self.assertEqual(dict(hidden), {"question": 793, "cancel": 617, "refund": 571, "bug": 563}, "for a text without a sign, no single answer is right more often than question")
        self.assertEqual(sum(1 for ticket, text in pairs if whole[ticket] != seen[ticket] and seen[ticket] != "question"), 0, "with one request in a ticket, a label only ever changes into a question")

    def test_where_the_request_stands_anywhere_reading_both_ends_does_not_help(self):
        pairs = self.pairs(self.anywhere)
        self.assertEqual([len(changed(pairs, 12)), len(practice_answer.changed(pairs, 12))], [1_759, 1_761])

    def test_the_twelve_tickets_of_the_lesson_in_numbers(self):
        self.assertEqual([len(changed(TICKETS, LIMIT)), len(practice_answer.changed(TICKETS, LIMIT))], [5, 1])
        self.assertEqual(round(100 * (12 - 5) / 12, 1), 58.3, "seven of twelve labels can be read from what the student sees")


if __name__ == "__main__":
    unittest.main()
