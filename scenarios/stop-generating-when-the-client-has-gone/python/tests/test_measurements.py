"""The measurement of the rule, on a seeded queue.

3,000 seeded requests in front of four model slots (lesson_support.py).
Three clients in ten leave at a moment of chance, whether they are still
waiting or already reading. Every answer is made by the lesson's own
functions, and a slot that stops early is free early for the next
request. The requests, the clients, and the slots are made up: a real
server makes several answers on one model at once, and a real client
leaves for reasons that the wait itself changes. So the numbers below
show what stopping does to a queue of this kind, and not what any real
server saves. Every number was produced by running the lesson's own
functions."""
import random
import unittest

from lesson_support import RUN, arrivals, rule_another_way, served, shared_another_way
from gone_client import practice_answer, starter
from gone_client.solution import EVERY, as_shipped, by_the_rule


def ruled(requests, every=EVERY):
    return served(requests, lambda length, there: by_the_rule(length, there, every))


def some(result, keys):
    return [result[key] for key in keys]


class Measurements(unittest.TestCase):
    def test_the_queue_is_3000_seeded_requests_and_877_clients_leave(self):
        requests = arrivals()
        self.assertEqual([RUN, len(requests), sum(length for moment, length, leaves, second in requests), sum(1 for moment, length, leaves, second in requests if leaves is not None), [round(part, 3) for part in requests[0]],
                          min(length for moment, length, leaves, second in requests), max(length for moment, length, leaves, second in requests)],
                         [{"seed": 12801, "requests": 3000, "slots": 4, "load": 0.95, "leave": 0.3, "patience": 400.0}, 3000, 477469, 877, [87.893, 58, 187.64, 360.392], 40, 399], "3,000 requests for 477,469 tokens; 877 clients leave")
        self.assertTrue(arrivals() is requests and arrivals(RUN["seed"] + 1)[0] != requests[0], "the same seed gives the same requests")

    def test_as_shipped_a_quarter_of_all_tokens_are_made_for_nobody(self):
        result = served(arrivals(), as_shipped)
        self.assertEqual([result, round(result["unread"] / result["made"], 4)], [{"made": 477469, "read": 358325, "unread": 119144, "wait": 651.1, "wait 95": 2214.0, "gone first": 644, "whole": 2225, "cut off": 0}, 0.2495],
                         "every token of every answer: 119,144 of 477,469 are made after the client has left; a request waits 651 units for a slot in the mean, and 644 clients are gone before their first token")

    def test_with_the_rule_the_wait_for_a_slot_falls_to_an_eighth(self):
        result = ruled(arrivals())
        self.assertEqual([result, result["whole"] - 2225, 644 - result["gone first"]], [{"made": 408518, "read": 407338, "unread": 1180, "wait": 79.9, "wait 95": 267.1, "gone first": 186, "whole": 2488, "cut off": 0}, 263, 458],
                         "a look every 8 tokens: 1,180 tokens unread, a mean wait of 80 units where it was 651, and 263 more clients who get their whole answer, because 458 fewer give up before their first token")

    def test_the_longer_between_two_looks_the_more_goes_unread(self):
        self.assertEqual([some(ruled(arrivals(), every), ("unread", "wait", "whole")) for every in (1, 8, 32, 64)], [[0, 78.9, 2491], [1180, 79.9, 2488], [5094, 83.6, 2483], [10444, 88.6, 2474]],
                         "a look at every token leaves nothing unread; a look every 64 tokens leaves 10,444 unread, which is still a tenth of what shipped")

    def test_without_the_look_before_the_first_token_twice_as_much_goes_unread(self):
        result = served(arrivals(), lambda length, there: by_the_rule(length, there, EVERY) if there != 0 else min(length, EVERY))
        self.assertEqual(some(result, ("unread", "wait", "gone first")), [2692, 82.3, 189], "a server that looks only once 8 tokens are out makes 8 tokens for each of 189 clients that left while they waited: 2,692 unread, where the rule leaves 1,180")

    def test_a_cap_on_the_length_frees_the_slots_and_cuts_the_answers_of_clients_who_stayed(self):
        got = []
        for cap in (150, 250):
            result = served(arrivals(), lambda length, there: min(length, cap))
            got.append(some(result, ("made", "unread", "wait", "whole")) + [sum(1 for moment, length, leaves, second in arrivals() if length > cap)])
        self.assertEqual(got, [[327004, 22038, 19.7, 1542, 1337], [427738, 67678, 144.3, 1930, 689]],
                         "no answer over 150 tokens: a mean wait of 20 units, and 1,337 answers that end too soon whoever is reading; no answer over 250: 689 cut, and 67,678 tokens still unread")

    def test_the_fuller_the_slots_the_more_the_rule_gives_back(self):
        got = []
        for load in (0.6, 0.8, 1.05):
            requests = arrivals(load=load)
            got.append([served(requests, as_shipped)["wait"], ruled(requests)["wait"], served(requests, as_shipped)["unread"], ruled(requests)["unread"]])
        self.assertEqual(got, [[23.9, 13.5, 52076, 1209], [108.3, 36.7, 74855, 1208], [3946.4, 125.3, 139529, 1020]],
                         "with slots that are 60 percent busy the wait falls from 24 to 14 units; with more requests than the slots can take, from 3,946 to 125")

    def test_when_nobody_leaves_the_rule_changes_nothing(self):
        got = []
        for leave in (0.0, 0.1, 0.5):
            requests = arrivals(leave=leave)
            got.append([served(requests, as_shipped)["wait"], ruled(requests)["wait"], served(requests, as_shipped)["unread"], ruled(requests)["unread"]])
        self.assertEqual(got, [[651.1, 651.1, 0, 0], [651.1, 218.1, 36860, 265], [651.1, 43.9, 198819, 2037]], "no client leaves: the same wait and no token unread, either way; one in ten leaves: the wait falls to a third")
        self.assertEqual([[served(arrivals(seed), as_shipped)["wait"], ruled(arrivals(seed))["wait"]] for seed in (12811, 12821)], [[300.6, 67.3], [441.0, 64.2]], "two other queues")

    def test_a_shared_call_that_follows_its_first_caller_cuts_off_83_others(self):
        def both(file):
            return served(arrivals(), lambda length, callers: file.by_the_rule(length, callers if isinstance(callers, list) else [callers], EVERY), shared=5)

        self.assertEqual([some(both(starter), ("cut off", "made", "wait")), some(both(practice_answer), ("cut off", "made", "wait"))], [[83, 408518, 79.9], [0, 415209, 94.3]],
                         "every fifth call has a second caller: as the practice file shipped, 83 callers lose an answer they were still reading; with the answer none does, for 6,691 more tokens")


class SeededProperties(unittest.TestCase):
    """The functions of the lesson against ones made another way (lesson_support.py), on seeded input."""

    def test_the_rule_makes_what_a_version_without_a_loop_makes(self):
        rng = random.Random(1281)
        for case in range(400):
            length, every = int(rng.random() * 400), 1 + int(rng.random() * 40)
            leaves = None if rng.random() < 0.3 else int(rng.random() * 450)
            self.assertEqual(by_the_rule(length, leaves, every), rule_another_way(length, leaves, every), f"case {case}: an answer of {length}, a client that leaves after {leaves}, a look every {every}")

    def test_the_practice_answer_follows_the_last_caller(self):
        rng = random.Random(1282)
        for case in range(300):
            length, every = int(rng.random() * 300), 1 + int(rng.random() * 20)
            callers = [None if rng.random() < 0.2 else int(rng.random() * 350) for _ in range(int(rng.random() * 5))]
            self.assertEqual(practice_answer.by_the_rule(length, callers, every), shared_another_way(length, callers, every), f"case {case}: an answer of {length}, callers who leave after {callers}, a look every {every}")


if __name__ == "__main__":
    unittest.main()
