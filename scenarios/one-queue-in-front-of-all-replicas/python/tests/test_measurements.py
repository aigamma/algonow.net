"""Seeded checks and the measurement of what shipped.

A load of 20,000 requests in whole seconds for four replicas, generated from
a fixed seed (lesson_support.py): a gap of 0 to 4 seconds between arrivals,
nine requests in ten short, and one in ten a long generation. Every number
below was produced by running the lesson's own functions on that load. The
balancers that bind a request to a replica on arrival are in the support
file, because the lesson does not teach them."""
import statistics
import unittest

from lesson_support import LOAD, at_random, bound_on_arrival, fewest_in_flight, idle_while_waiting, load, nearest_rank, queue_by_the_clock, two_choices
from one_queue import practice_answer
from one_queue.solution import REPLICAS, REQUESTS, first_free, in_turn, serve, waits


def numbers(served):
    """Mean, median, 95th percentile, and longest wait of a result."""
    all_waits = waits(served)
    return [round(statistics.mean(all_waits), 2), statistics.median(all_waits), nearest_rank(all_waits, 95), max(all_waits)]


class Measurements(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.requests = load()
        cls.replicas = LOAD["replicas"]
        cls.shipped = serve(cls.requests, cls.replicas, in_turn)
        cls.queued = serve(cls.requests, cls.replicas, first_free)

    def test_the_load_is_20000_requests_for_four_replicas(self):
        work = sum(needs for arrives, needs in self.requests)
        self.assertEqual([LOAD, len(self.requests), self.requests[-1][0], work, sum(1 for arrives, needs in self.requests if needs >= 20)],
                         [{"seed": 8001, "requests": 20000, "replicas": 4, "longest_gap": 4, "long_share": 0.1, "short": (1, 4), "long": (20, 60)}, 20000, 40220, 125784, 2009])
        self.assertEqual([round(work / (self.requests[-1][0] * 4), 3), round(work / 20000, 2)], [0.782, 6.29], "the replicas are at work 78.2 percent of the time, and a request needs 6.29 seconds on average")
        self.assertEqual([arrives for arrives, needs in self.requests], sorted(arrives for arrives, needs in self.requests), "in the order of arrival")
        self.assertEqual(load(), self.requests, "the same seed gives the same load")

    def test_one_queue_is_the_queue_that_a_clock_drives(self):
        some = self.requests[:3000]
        self.assertTrue(serve(some, 4, first_free) == queue_by_the_clock(some, [0, 0, 0, 0]))
        self.assertTrue(serve(some[:800], 2, first_free) == queue_by_the_clock(some[:800], [0, 0]))
        for ready_at in ([0, 0, 0, 600], [300, 0, 0, 0], [50, 50, 50, 50]):
            self.assertTrue(practice_answer.serve(some, ready_at, first_free) == queue_by_the_clock(some, ready_at), ready_at)

    def test_in_turn_the_mean_wait_is_38_96_seconds(self):
        self.assertEqual(numbers(self.shipped), [38.96, 22.0, 138, 401], "mean, median, 95th percentile, and longest wait in turn")
        all_waits = waits(self.shipped)
        self.assertEqual([sum(1 for wait in all_waits if wait == 0), sum(1 for wait in all_waits if wait > 10)], [6576, 11892])
        self.assertEqual([replica for replica, wait in self.shipped].count(0), 5000, "every replica gets the same number of requests, whatever they need")

    def test_from_one_queue_the_mean_wait_is_7_55_seconds(self):
        self.assertEqual(numbers(self.queued), [7.55, 0.0, 36, 87], "mean, median, 95th percentile, and longest wait from one queue")
        all_waits = waits(self.queued)
        self.assertEqual([sum(1 for wait in all_waits if wait == 0), sum(1 for wait in all_waits if wait > 10)], [10224, 4872])
        starts = [arrives + wait for (arrives, needs), (replica, wait) in zip(self.requests, self.queued)]
        self.assertTrue(starts == sorted(starts), "the requests start in the order they arrived")
        self.assertEqual(sum(needs for arrives, needs in self.requests), 125784, "the work is the same either way: only the waiting differs")

    def test_no_request_waits_while_a_replica_stands_idle(self):
        self.assertEqual([idle_while_waiting(self.requests, self.queued, 4), idle_while_waiting(self.requests, self.shipped, 4)], [0, 23821],
                         "from one queue never; in turn in 23,821 of about 40,000 seconds")

    def test_a_balancer_that_binds_on_arrival_does_worse_with_the_same_replicas(self):
        fewest = bound_on_arrival(self.requests, 4, fewest_in_flight(1))
        two = bound_on_arrival(self.requests, 4, two_choices(1))
        blind = bound_on_arrival(self.requests, 4, at_random(1))
        self.assertEqual([numbers(fewest), numbers(two), numbers(blind)], [[9.62, 0.0, 52, 217], [16.21, 2.0, 71, 226], [50.9, 31.0, 181, 471]], "the fewest in flight, two choices, and at random")
        self.assertEqual([idle_while_waiting(self.requests, fewest, 4), idle_while_waiting(self.requests, two, 4)], [8125, 16944])
        self.assertEqual([sum(1 for wait in waits(fewest) if wait == 0), sum(1 for wait in waits(fewest) if wait > 10)], [11410, 4381], "more requests start at once than from one queue, and the unlucky ones wait far longer")

    def test_more_replicas_help_one_queue_more_than_in_turn(self):
        eight_turn = waits(serve(self.requests, 8, in_turn))
        eight_queue = waits(serve(self.requests, 8, first_free))
        self.assertEqual([round(statistics.mean(eight_turn), 2), round(statistics.mean(eight_queue), 2), max(eight_turn), max(eight_queue)], [5.72, 0.02, 167, 17], "with eight replicas: a mean wait of 5.72 seconds in turn, and of 0.02 from one queue")

    def test_the_twelve_requests_of_the_lesson_in_numbers(self):
        shipped = serve(REQUESTS, REPLICAS, in_turn)
        queued = serve(REQUESTS, REPLICAS, first_free)
        late = practice_answer.serve(REQUESTS, [0, 0, 12], first_free)
        self.assertEqual([[sum(waits(one)), max(waits(one)), round(sum(waits(one)) / 12, 2)] for one in (shipped, queued, late)], [[108, 24, 9.0], [15, 5, 1.25], [35, 7, 2.92]])
        self.assertEqual([idle_while_waiting(REQUESTS, shipped, 3), idle_while_waiting(REQUESTS, queued, 3)], [30, 0])
        lowest = bound_on_arrival(REQUESTS, 3, lambda turn, counts: counts.index(min(counts)))
        self.assertEqual(waits(lowest), [0, 0, 0, 0, 0, 0, 0, 16, 0, 22, 0, 1], "the fewest in flight on the twelve requests: a count does not say how much work is left")


if __name__ == "__main__":
    unittest.main()
