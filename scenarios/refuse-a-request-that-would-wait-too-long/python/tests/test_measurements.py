"""Seeded property checks, and the measurement of what shipped.

The properties compare the lesson's functions with the same replica run
another way (lesson_support.py) on thousands of seeded random arrivals. The
measurement runs both ways on 5,000 requests that arrive at random, at four
loads from half of what the replica can answer to twice that, and pins what
the lesson page reports."""
import random
import unittest

from lesson_support import LOADS, arrivals_at, random_arrivals, run_bounded, stepped
from load_shedding import practice_answer
from load_shedding.solution import ARRIVALS, PATIENCE, SERVICE, busy_until, in_time, run, run_shipped


def late(arrivals, answered, patience):
    return sum(1 for place, moment in enumerate(answered) if moment is not None and moment - arrivals[place] > patience)


class Properties(unittest.TestCase):
    def test_random_arrivals_are_answered_as_a_stepped_clock_answers_them(self):
        rng = random.Random(6202)
        more = requests = refused = 0
        for _ in range(3_000):
            arrivals = random_arrivals(rng)
            service, patience = rng.choice([0.5, 1.0, 2.0]), rng.choice([1.0, 2.5, 5.0])
            old, new = run_shipped(arrivals, service), run(arrivals, service, patience)
            self.assertEqual(old, stepped(arrivals, service), (arrivals, service))
            self.assertEqual(new, stepped(arrivals, service, patience), (arrivals, service, patience))
            self.assertEqual(late(arrivals, new, patience), 0, "with the rule no answer comes too late")
            self.assertGreaterEqual(in_time(arrivals, new, patience), in_time(arrivals, old, patience), "and never fewer are answered in time than as shipped")
            self.assertLessEqual(busy_until(new), busy_until(old))
            more += in_time(arrivals, new, patience) > in_time(arrivals, old, patience)
            requests += len(arrivals)
            refused += new.count(None)
        self.assertEqual([requests, refused, more], [21_280, 5_897, 824])

    def test_the_practice_answer_names_the_first_moment_of_acceptance(self):
        rng = random.Random(6203)
        hints = 0
        for _ in range(2_000):
            arrivals = random_arrivals(rng)
            service, patience = rng.choice([0.5, 1.0, 2.0]), rng.choice([2.5, 5.0])
            for number, arrive, free_at in practice_answer.refused(arrivals, service, patience):
                wait = practice_answer.retry_after(arrive, free_at, service, patience)
                back = arrive + wait
                self.assertGreater(wait, 0.0, "a request that is refused always has to wait")
                self.assertLessEqual(max(back, free_at) + service - back, patience)
                self.assertGreater(max(back - 0.25, free_at) + service - (back - 0.25), patience)
                hints += 1
        self.assertEqual(hints, 2_503)


class Measurement(unittest.TestCase):
    def table(self, pick):
        rows = []
        for load in LOADS["loads"]:
            arrivals = arrivals_at(load)
            answered = pick(arrivals)
            rows.append((load, in_time(arrivals, answered, LOADS["patience"]), late(arrivals, answered, LOADS["patience"]), answered.count(None), round(busy_until(answered))))
        return rows

    def test_the_loads_are_5_000_requests_at_half_to_twice_what_the_replica_can_answer(self):
        self.assertEqual(LOADS, {"seed": 6201, "requests": 5_000, "service": 2.0, "patience": 5.0, "loads": [0.5, 0.9, 1.2, 2.0]})
        spans = [round(arrivals_at(load)[-1]) for load in LOADS["loads"]]
        self.assertEqual(spans, [20_329, 11_294, 8_470, 5_082], "the same 5,000 requests come in less time as the load goes up")
        self.assertEqual(arrivals_at(1.2), arrivals_at(1.2), "the same seed gives the same arrivals")
        self.assertEqual(len(arrivals_at(2.0)), 5_000)

    def test_as_shipped_hardly_an_answer_comes_in_time_once_the_load_is_above_one(self):
        self.assertEqual(self.table(lambda arrivals: run_shipped(arrivals, 2.0)),
                         [(0.5, 4_522, 478, 0, 20_331), (0.9, 1_827, 3_173, 0, 11_296), (1.2, 8, 4_992, 0, 10_003), (2.0, 3, 4_997, 0, 10_001)])

    def test_with_the_rule_the_replica_goes_on_answering_in_time_at_every_load(self):
        self.assertEqual(self.table(lambda arrivals: run(arrivals, 2.0, 5.0)),
                         [(0.5, 4_750, 0, 250, 20_331), (0.9, 4_154, 0, 846, 11_296), (1.2, 3_613, 0, 1_387, 8_472), (2.0, 2_475, 0, 2_525, 5_084)])

    def test_a_line_with_one_place_refuses_more_and_one_with_two_answers_too_late(self):
        self.assertEqual(self.table(lambda arrivals: run_bounded(arrivals, 2.0, 1)),
                         [(0.5, 4_558, 0, 442, 20_331), (0.9, 3_879, 0, 1_121, 11_296), (1.2, 3_368, 0, 1_632, 8_472), (2.0, 2_373, 0, 2_627, 5_084)])
        self.assertEqual([(load, good, bad, refused) for load, good, bad, refused, busy in self.table(lambda arrivals: run_bounded(arrivals, 2.0, 2))],
                         [(0.5, 4_623, 256, 121), (0.9, 3_624, 740, 636), (1.2, 2_687, 1_090, 1_223), (2.0, 1_111, 1_395, 2_494)])

    def test_at_a_load_of_1_2_the_replica_that_shipped_works_for_nobody(self):
        arrivals = arrivals_at(1.2)
        old, new = run_shipped(arrivals, 2.0), run(arrivals, 2.0, 5.0)
        self.assertEqual([in_time(arrivals, old, 5.0), in_time(arrivals, new, 5.0)], [8, 3_613])
        self.assertEqual(late(arrivals, old, 5.0) * 2.0, 9_984.0, "9,984 seconds of work for answers that nobody waited for")
        self.assertEqual(round(max(moment - arrive for moment, arrive in zip(old, arrivals))), 1_539, "the longest wait is 1,539 seconds: about 26 minutes")
        self.assertEqual(round(100 * 3_613 / 5_000), 72)

    def test_the_twelve_requests_of_the_lesson_in_numbers(self):
        old, new = run_shipped(ARRIVALS, SERVICE), run(ARRIVALS, SERVICE, PATIENCE)
        self.assertEqual([in_time(ARRIVALS, old, PATIENCE), late(ARRIVALS, old, PATIENCE), busy_until(old)], [3, 9, 24.0])
        self.assertEqual([in_time(ARRIVALS, new, PATIENCE), new.count(None), busy_until(new)], [5, 7, 10.0])
        self.assertEqual([in_time(ARRIVALS, run_bounded(ARRIVALS, SERVICE, places), PATIENCE) for places in (0, 1, 2, 3)], [3, 4, 3, 3], "no line with a fixed number of places answers five in time")


if __name__ == "__main__":
    unittest.main()
