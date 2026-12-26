"""Seeded checks and the measurement of what shipped.

5,000 seeded replies of a teacher, one to four sentences each, and a target
with room for 24 tokens (lesson_support.py). The targets are made in three
ways: as shipped, by the rule of the worked example, and by the practice
variation. For each way a small student is made that only counts which token
follows which, and it writes 2,000 replies with a cap of 60 tokens. Every
number below was produced by running the lesson's own functions; the student
is in the support file, because the lesson does not teach it."""
import random
import statistics
import unittest

from lesson_support import RUN, replies, sentence_cut_another_way, student, target_another_way, write
from end_marker import practice_answer
from end_marker.solution import END, LIMIT, REPLIES, ends, is_cut, target, target_shipped

ROOM = RUN["limit"]


def written_by(targets):
    """2,000 replies of a student of these targets, from one seed."""
    model = student(targets)
    rng = random.Random(RUN["seed"] + 1)
    return [write(model, rng, RUN["cap"], END) for _ in range(RUN["written"])]


def numbers(written):
    """How many replies reach the marker, how many hit the cap, how many
    stop at the end of a sentence, and the mean length."""
    return [sum(1 for tokens in written if tokens[-1] == END), sum(1 for tokens in written if tokens[-1] != END and len(tokens) == RUN["cap"]),
            sum(1 for tokens in written if tokens[-1] == END and len(tokens) > 1 and tokens[-2][-1] in ".?"), round(statistics.mean(len(tokens) for tokens in written), 1)]


class Measurements(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.replies = replies()
        cls.shipped = [target_shipped(reply, ROOM) for reply in cls.replies]
        cls.fixed = [target(reply, ROOM) for reply in cls.replies]
        cls.sentence = [practice_answer.target(reply, ROOM) for reply in cls.replies]

    def test_the_replies_are_5000_and_1648_are_longer_than_the_room(self):
        lengths = [len(reply.split()) for reply in self.replies]
        self.assertEqual([RUN, len(self.replies), round(statistics.mean(lengths), 1), max(lengths), sum(1 for reply in self.replies if is_cut(reply, ROOM))],
                         [{"seed": 8301, "replies": 5000, "limit": 24, "written": 2000, "cap": 60}, 5000, 18.9, 48, 1648])
        self.assertTrue(replies() == self.replies, "the same seed gives the same replies")

    def test_every_target_is_the_one_made_token_by_token(self):
        for reply, fixed, sentence in zip(self.replies, self.fixed, self.sentence):
            self.assertEqual(fixed, target_another_way(reply, ROOM, END))
            self.assertEqual(sentence, sentence_cut_another_way(reply, ROOM, END))
        for reply in self.replies[:300]:
            for limit in (1, 2, 7, 12, 40):
                self.assertEqual(target(reply, limit), target_another_way(reply, limit, END))
                self.assertEqual(practice_answer.target(reply, limit), sentence_cut_another_way(reply, limit, END))

    def test_as_shipped_1648_targets_lose_their_marker(self):
        self.assertEqual([sum(1 for tokens in self.shipped if ends(tokens)), sum(1 for tokens in self.shipped if not ends(tokens) and len(tokens) == ROOM)], [3352, 1648], "every reply that is too long, and no other")
        self.assertEqual(sum(len(tokens) for tokens in self.shipped if not ends(tokens)), 1648 * ROOM)

    def test_by_the_rule_every_target_has_its_marker_and_1497_end_in_the_middle_of_a_sentence(self):
        self.assertEqual([sum(1 for tokens in self.fixed if ends(tokens)), max(len(tokens) for tokens in self.fixed), sum(1 for tokens in self.fixed if tokens[-2][-1] in ".?"), sum(len(tokens) - 1 for tokens in self.fixed)], [5000, ROOM, 3503, 82572],
                         "all 5,000 end with the marker; 3,503 end a sentence, so 1,497 of the 1,648 that are cut stop in the middle of one")

    def test_cut_at_the_end_of_a_sentence_every_target_ends_one_and_fewer_words_are_kept(self):
        self.assertEqual([sum(1 for tokens in self.sentence if ends(tokens)), sum(1 for tokens in self.sentence if tokens[-2][-1] in ".?"), sum(len(tokens) - 1 for tokens in self.sentence), max(len(tokens) for tokens in self.sentence)], [5000, 5000, 75293, ROOM],
                         "75,293 words of the teacher are kept, where the plain cut keeps 82,572")
        self.assertEqual(sum(1 for fixed, sentence in zip(self.fixed, self.sentence) if fixed != sentence), 1497, "only the targets that were cut in the middle of a sentence change")

    def test_a_student_of_what_shipped_hits_the_cap_in_157_of_2000_replies(self):
        self.assertEqual(numbers(written_by(self.shipped)), [1843, 157, 1843, 23.8], "1,843 replies reach the marker and 157 are still going at 60 tokens; the mean length is 23.8 tokens")

    def test_a_student_of_the_plain_cut_stops_in_the_middle_of_a_sentence_in_581_replies(self):
        self.assertEqual(numbers(written_by(self.fixed)), [1943, 57, 1362, 17.3], "1,943 replies reach the marker, and only 1,362 of them stop at the end of a sentence")

    def test_a_student_of_the_sentence_cut_stops_at_the_end_of_a_sentence_every_time(self):
        self.assertEqual(numbers(written_by(self.sentence)), [1978, 22, 1978, 16.3])
        self.assertEqual([sum(1 for reply in REPLIES if ends(target_shipped(reply, LIMIT))), sum(1 for reply in REPLIES if ends(target(reply, LIMIT))), sum(len(practice_answer.target(reply, LIMIT)) - 1 for reply in REPLIES)], [5, 8, 57],
                         "the eight replies of the lesson: 5 and 8 targets with the marker, and 57 words kept at the end of a sentence")


if __name__ == "__main__":
    unittest.main()
