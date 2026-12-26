"""Seeded checks and the measurement of what shipped.

A seeded chat log of 9,966 messages from 400 users (lesson_support.py), in
which the generator knows the 1,426 conversations: inside one the next
message mostly comes after a few minutes, and between two there are mostly
hours, with a long gap inside a conversation now and then and a short break
between two now and then. Those chances are made up, so the shares below
describe this log; what carries over is that both mistakes exist and that the
pause trades one for the other. Every number was produced by running the
lesson's own functions."""
import random
import unittest

from lesson_support import RUN, by_day, by_hour_another_way, by_pause_another_way, conversations, gap_another_way, log, report
from pause_sessions import practice_answer, starter
from pause_sessions.solution import MESSAGES, PAUSE, by_hour, by_pause, gap, names, whole

TRIED = (5, 10, 15, 20, 30, 45, 60, 120, 240)


class Measurements(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.messages = log()
        cls.together = conversations(cls.messages)

    def test_the_log_is_9966_seeded_messages_of_400_users_in_1426_conversations(self):
        self.assertEqual([RUN, len(self.messages), len(set(self.messages)), len({message[0] for message in self.messages}), len(self.together), min(message[1] for message in self.messages), max(message[1] for message in self.messages)],
                         [{"seed": 9401, "users": 400, "long_gap": 0.04, "short_break": 0.15, "button": 0.4}, 9966, 9966, 400, 1426, "2026-03-02T00:02", "2026-03-04T15:39"])
        self.assertTrue(log() == self.messages and log(seed=9402) != self.messages, "the same seed gives the same log")

    def test_both_ways_are_the_ones_made_another_way_on_the_log(self):
        self.assertEqual(by_hour(self.messages), by_hour_another_way(self.messages))
        for pause in (5, 30, 120):
            self.assertEqual(by_pause(self.messages, pause), by_pause_another_way(self.messages, pause))
        for one, other in zip(self.messages[:400], self.messages[400:800]):
            self.assertEqual(gap(one[1], other[1]), gap_another_way(one[1], other[1]))
        mixed = list(self.messages)
        random.Random(1).shuffle(mixed)
        self.assertEqual([by_pause(mixed, PAUSE) == by_pause(self.messages, PAUSE), by_hour(mixed) == by_hour(self.messages), len(names(by_pause(self.messages, PAUSE))), len(names(by_hour(self.messages)))], [True, True, 9966, 9966],
                         "the order of the log does not matter, and every message is in exactly one session, both ways")

    def test_by_clock_hour_half_of_the_conversations_come_out_whole(self):
        shipped = by_hour(self.messages)
        made = {frozenset(session) for session in shipped}
        over_the_hour = [conversation for conversation in self.together.values() if len({message[1][:13] for message in conversation}) > 1]
        self.assertEqual([report(shipped, self.messages), whole(shipped, self.messages), len(over_the_hour), sum(1 for conversation in over_the_hour if frozenset(conversation) in made)],
                         [{"sessions": 1977, "whole": 733, "cut": 588, "glued": 105, "conversations": 1426}, (733, 1426), 588, 0],
                         "733 of 1,426 conversations are whole; each of the 588 that run over a full hour is cut there, and 105 sessions hold more than one conversation")

    def test_by_pause_two_thirds_come_out_whole_and_both_mistakes_remain(self):
        ruled = by_pause(self.messages, PAUSE)
        self.assertEqual([report(ruled, self.messages), whole(ruled, self.messages)], [{"sessions": 1533, "whole": 948, "cut": 234, "glued": 140, "conversations": 1426}, (948, 1426)],
                         "with a pause of 30 minutes 948 of 1,426 are whole; 234 conversations are cut at a long gap, and 140 sessions hold more than one conversation")

    def test_a_longer_pause_cuts_less_and_glues_more(self):
        rows = [report(by_pause(self.messages, pause), self.messages) for pause in TRIED]
        self.assertEqual([[row["cut"] for row in rows], [row["glued"] for row in rows], [row["whole"] for row in rows]],
                         [[909, 449, 300, 265, 234, 177, 121, 0, 0], [23, 49, 64, 94, 140, 144, 157, 217, 323], [500, 905, 1020, 1002, 948, 989, 1005, 945, 646]],
                         "from 5 minutes to 4 hours the cut conversations fall from 909 to 0, and the glued sessions rise from 23 to 323; the most whole conversations, 1,020, are at 15 minutes, and no pause tried gets more than 72 in 100 whole")

    def test_the_pause_chosen_on_a_read_sample_is_close_to_the_best(self):
        users = sorted({message[0] for message in self.messages})
        read = set(users[:40])
        sample = [message for message in self.messages if message[0] in read]
        rest = [message for message in self.messages if message[0] not in read]
        tried = TRIED[:8]
        on_sample = [report(by_pause(sample, pause), sample)["whole"] for pause in tried]
        on_rest = [report(by_pause(rest, pause), rest)["whole"] for pause in tried]
        chosen = tried[on_sample.index(max(on_sample))]
        self.assertEqual([len(conversations(sample)), len(conversations(rest)), on_sample, chosen, on_rest, on_rest[tried.index(chosen)], max(on_rest), on_rest[tried.index(30)]],
                         [135, 1291, [55, 91, 104, 100, 87, 88, 85, 82], 15, [445, 814, 916, 902, 861, 901, 920, 863], 916, 920, 861],
                         "on the 135 conversations of 40 users that a person read, 15 minutes is the best pause tried; for the other 360 users it gives 916 of 1,291 whole, where the best is 920 and the pause of 30 gives 861")

    def test_the_calendar_day_glues_where_the_clock_hour_cuts(self):
        self.assertEqual(report(by_day(self.messages), self.messages), {"sessions": 626, "whole": 197, "cut": 31, "glued": 411, "conversations": 1426},
                         "one session for a user and a day: 197 of 1,426 conversations whole, 411 sessions with more than one conversation, and the 31 conversations that run over midnight cut")

    def test_new_chat_helps_for_the_users_who_press_it(self):
        with_button = log(button=True)
        self.assertEqual([[message[:3] for message in with_button] == self.messages, sum(1 for message in with_button if message[3] == "new"), len({message[0] for message in with_button if message[3] == "new"})], [True, 605, 168], "168 of 400 users press New chat at the start of each of their 605 conversations")
        answered = practice_answer.by_pause(with_button, PAUSE)
        self.assertEqual([report(answered, with_button), report(starter.by_pause(with_button, PAUSE), with_button), answered == by_pause_another_way(with_button, PAUSE, button=True)],
                         [{"sessions": 1596, "whole": 1049, "cut": 234, "glued": 80, "conversations": 1426}, {"sessions": 1533, "whole": 948, "cut": 234, "glued": 140, "conversations": 1426}, True],
                         "with New chat 1,049 of 1,426 conversations are whole, and 948 without; the glued sessions fall from 140 to 80, and the cut conversations stay 234")
        self.assertEqual([whole(by_hour(MESSAGES), MESSAGES), whole(by_pause(MESSAGES, PAUSE), MESSAGES)], [(1, 5), (3, 5)], "and the twelve messages of the lesson: 1 of 5 and 3 of 5")


if __name__ == "__main__":
    unittest.main()
