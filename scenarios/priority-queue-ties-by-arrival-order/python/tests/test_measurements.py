"""Seeded property checks, and the measurement of what shipped.

The properties compare the order of service with one made another way, on
random requests. The measurements use a simulated gateway with one worker
(lesson_support.simulated_arrivals), whose heap is filled with the keys of
the lesson's own functions: the numbers on the lesson page are the ones
pinned here."""
import random
import unittest

from lesson_support import RUN, at_share, lined_up, paid_first, random_requests, simulated_arrivals, waits, waits_in_lines
from request_queue import practice_answer
from request_queue.solution import PRIORITY, REQUESTS, key, key_shipped, of_kind, served


def mean(values):
    return sum(values) / len(values)


class Properties(unittest.TestCase):
    def test_random_requests_are_served_by_kind_and_inside_a_kind_as_they_came(self):
        rng = random.Random(5011)
        differing = 0
        for _ in range(2000):
            requests = random_requests(rng)
            order = served(requests, key)
            self.assertEqual(order, lined_up(requests))
            old = served(requests, key_shipped)
            self.assertEqual(old, lined_up(requests, sorted))
            kinds = {request["id"]: request["kind"] for request in requests}
            self.assertEqual([kinds[name] for name in old], [kinds[name] for name in order], "the same kind at every place")
            differing += 1 if old != order else 0
        self.assertEqual(differing, 1817, "the runs in which what shipped serves in another order than the rule")

    def test_the_practice_answer_puts_the_paid_requests_of_a_kind_first(self):
        rng = random.Random(5012)
        moved = 0
        for _ in range(2000):
            requests = random_requests(rng)
            names = [request["id"] for request in requests]
            paid = set(rng.sample(names, rng.randint(0, len(names)))) | ({"none"} if rng.random() < 0.2 else set())
            order = served(requests, lambda request, arrival: practice_answer.key_with_plan(request, arrival, paid))
            self.assertEqual(order, lined_up(requests, paid_first(paid)))
            moved += 1 if order != served(requests, key) else 0
        self.assertEqual(moved, 1560, "the runs in which a paid request passes one that came before it")

    def test_a_heap_that_is_filled_and_emptied_in_turns_serves_as_three_lines_do(self):
        for seed in (5013, 5014, 5015):
            arrivals = simulated_arrivals(seed, 3000)
            by_heap, left = waits(arrivals, key)
            by_lines, left_in_lines = waits_in_lines(arrivals)
            self.assertTrue(by_heap == by_lines, "the same request is served in every tick")     # no assertEqual: a difference of thousands of entries takes minutes to print
            self.assertEqual(left, left_in_lines)
            self.assertGreater(len(by_heap), 2000)


class WhatShipped(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.arrivals = simulated_arrivals()
        cls.requests = [request for burst in cls.arrivals for request in burst]
        cls.old, cls.left_old = waits(cls.arrivals, key_shipped)
        cls.new, cls.left_new = waits(cls.arrivals, key)

    def of_kind(self, served_list, kind):
        return [wait for name, wait, _ in served_list if name == kind]

    def test_the_simulated_gateway_serves_35562_requests_in_40000_ticks(self):
        self.assertEqual((len(self.arrivals), RUN["ticks"], len(self.requests)), (40000, 40000, 35562))
        self.assertEqual(f"{len(self.requests) / 40000:.3f}", "0.889", "requests for a tick, with room for one")
        self.assertEqual(len({request["id"] for request in self.requests}), 35562, "every id is its own")
        self.assertEqual(max(len(burst) for burst in self.arrivals), 3)
        self.assertEqual((len(self.old), self.left_old, len(self.new), self.left_new), (35562, 0, 35562, 0))
        self.assertEqual([len(self.of_kind(self.new, kind)) for kind in PRIORITY], [17673, 5857, 12032])

    def test_the_two_queues_serve_the_same_kind_in_every_tick_so_the_mean_waits_are_the_same(self):
        self.assertTrue([kind for kind, wait, name in self.old] == [kind for kind, wait, name in self.new], "the same kind is served in every tick")
        for kind, shown in (("chat", "0.44"), ("embed", "1.80"), ("batch", "10.97")):
            self.assertEqual((f"{mean(self.of_kind(self.old, kind)):.2f}", f"{mean(self.of_kind(self.new, kind)):.2f}"), (shown, shown), kind)

    def test_as_shipped_the_longest_waits_are_several_times_as_long(self):
        old, new = self.of_kind(self.old, "batch"), self.of_kind(self.new, "batch")
        self.assertEqual((at_share(old, 0.99), max(old), sum(wait > 100 for wait in old)), (113, 312, 154))
        self.assertEqual((at_share(new, 0.99), max(new), sum(wait > 100 for wait in new)), (55, 75, 0))
        self.assertEqual((max(self.of_kind(self.old, "chat")), max(self.of_kind(self.new, "chat"))), (19, 8))
        self.assertEqual((at_share(old, 0.5), at_share(new, 0.5)), (3, 7), "half of the batch jobs are served sooner as shipped: the ones whose ids happen to be small")

    def test_the_request_that_waited_longest_as_shipped_saw_90_newer_ones_of_its_kind_go_first(self):
        kind, waited, name = max(self.old, key=lambda entry: entry[1])
        self.assertEqual((kind, waited), ("batch", 312))
        number = {request["id"]: request["number"] for request in self.requests}
        kinds = {request["id"]: request["kind"] for request in self.requests}
        order = [entry[2] for entry in self.old]
        before = order[:order.index(name)]
        self.assertEqual(sum(kinds[other] == "batch" and number[other] > number[name] for other in before), 90)
        self.assertEqual(max(self.new, key=lambda entry: entry[1])[:2], ("batch", 75))

    def test_as_shipped_16163_requests_are_served_out_of_their_turn(self):
        number = {request["id"]: request["number"] for request in self.requests}
        out_of_turn = {"old": 0, "new": 0}
        for label, served_list in (("old", self.old), ("new", self.new)):
            for kind in PRIORITY:
                names = [name for each, wait, name in served_list if each == kind]
                out_of_turn[label] += sum(one != other for one, other in zip(names, sorted(names, key=lambda name: number[name])))
        self.assertEqual(out_of_turn, {"old": 16163, "new": 0})

    def test_the_eight_requests_of_the_lesson_in_numbers(self):
        arrived = [request["id"] for request in REQUESTS]
        old, new = served(REQUESTS, key_shipped), served(REQUESTS, key)
        count = lambda order: sum(one != other for kind in PRIORITY for one, other in zip(of_kind(order, REQUESTS, kind), of_kind(arrived, REQUESTS, kind)))
        self.assertEqual((count(old), count(new), len(REQUESTS)), (6, 0, 8))


if __name__ == "__main__":
    unittest.main()
