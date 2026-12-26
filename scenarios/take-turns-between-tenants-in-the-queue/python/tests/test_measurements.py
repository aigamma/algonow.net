"""Seeded checks and the measurement of what shipped.

A seeded load for one request a tick over 5,000 ticks (lesson_support.py):
a batch tenant that sends 200 requests at once every 1,000 ticks, and twenty
tenants with a person waiting, each of which sends a request in one tick of
40. Every number below was produced by running the lesson's own functions on
that load. A fixed rate for the batch tenant, a rival of the turns, is
measured on the same load."""
import statistics
import unittest

from lesson_support import RUN, first_come_another_way, idle_while_waiting, load, nearest_rank, paced, turns_another_way
from fair_turns import practice_answer
from fair_turns.solution import REQUESTS, first_come, serve, take_turns, waits_of


def people_and_batch(requests, served_at):
    """The waits of the tenants with a person waiting, and of the batch tenant."""
    waits = waits_of(requests, served_at)
    people = [wait for tenant, some in waits.items() if tenant != "batch" for wait in some]
    return people, waits["batch"]


class Measurements(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.requests = load()
        cls.shipped = serve(cls.requests, first_come)
        cls.fair = serve(cls.requests, take_turns)

    def test_the_load_is_3462_requests_for_5000_ticks(self):
        tenants = [tenant for arrives, tenant in self.requests]
        self.assertEqual([RUN, len(self.requests), tenants.count("batch"), len(set(tenants)), round(len(self.requests) / RUN["ticks"], 2)], [{"seed": 8601, "ticks": 5000, "burst": 200, "every": 1000, "people": 20, "one_in": 40}, 3462, 1000, 21, 0.69],
                         "0.69 requests arrive for each tick, and one can be served")
        self.assertEqual([arrives for arrives, tenant in self.requests], sorted(arrives for arrives, tenant in self.requests), "in the order of arrival")
        self.assertTrue(load() == self.requests, "the same seed gives the same load")

    def test_both_orders_are_the_ones_made_another_way(self):
        self.assertTrue(self.shipped == first_come_another_way(self.requests) and self.fair == turns_another_way(self.requests))

    def test_first_come_a_person_waits_41_ticks_on_average(self):
        people, batch = people_and_batch(self.requests, self.shipped)
        self.assertEqual([len(people), round(statistics.mean(people), 2), statistics.median(people), nearest_rank(people, 95), max(people), sum(1 for wait in people if wait > 10)], [2462, 41.27, 1.0, 172, 200, 959],
                         "959 of 2,462 requests of people wait more than ten ticks: the ones that arrive behind a batch")

    def test_by_turns_a_person_waits_half_a_tick_on_average(self):
        people, batch = people_and_batch(self.requests, self.fair)
        self.assertEqual([round(statistics.mean(people), 2), statistics.median(people), nearest_rank(people, 95), max(people), sum(1 for wait in people if wait > 10)], [0.55, 0.0, 3, 16, 1])

    def test_the_batch_tenant_waits_twice_as_long_by_turns_and_the_waiting_in_all_is_the_same(self):
        before = people_and_batch(self.requests, self.shipped)[1]
        after = people_and_batch(self.requests, self.fair)[1]
        self.assertEqual([round(statistics.mean(before), 1), max(before), round(statistics.mean(after), 1), max(after)], [99.9, 201, 200.1, 424], "a mean wait of 99.9 ticks becomes 200.1, and the longest wait of 201 becomes 424")
        waits = [sum(tick - arrives for tick, (arrives, tenant) in zip(served, self.requests)) for served in (self.shipped, self.fair)]
        self.assertEqual([waits, max(self.shipped), max(self.fair), sorted(self.shipped) == sorted(self.fair)], [[201504, 201504], 4996, 4996, True], "the same ticks are used, so the turns move the waiting and make none")
        self.assertEqual([idle_while_waiting(self.requests, self.shipped), idle_while_waiting(self.requests, self.fair)], [0, 0], "neither way leaves a tick idle while a request waits")

    def test_a_fixed_rate_for_the_batch_tenant_leaves_the_model_idle_in_525_ticks(self):
        served = paced(self.requests, "batch", 3)
        people, batch = people_and_batch(self.requests, served)
        self.assertEqual([round(statistics.mean(people), 2), nearest_rank(people, 95), max(people), round(statistics.mean(batch), 1), max(batch), idle_while_waiting(self.requests, served)], [1.13, 4, 8, 299.3, 601, 525],
                         "one batch request in three ticks: people wait 1.13 ticks on average, the batch tenant 299.3, and in 525 ticks nothing is served while a batch request is held back")
        self.assertEqual(paced(REQUESTS, "nobody", 3), serve(REQUESTS, first_come), "a rate for a tenant that sends nothing is first come, first served")
        self.assertEqual(paced(REQUESTS, "acme", 2), [0, 2, 4, 6, 8, 10, 12, 14, 1, 3, 5], "with the batch job let in every second tick, the others are served within a tick, and the batch job ends in the tick 14")

    def test_with_a_cap_of_50_only_requests_of_the_batch_tenant_are_refused(self):
        served_at, refused = practice_answer.serve(self.requests, take_turns, 50)
        kept = [(tick - arrives, tenant) for tick, (arrives, tenant) in zip(served_at, self.requests) if tick is not None]
        self.assertEqual([len(refused), {self.requests[number][1] for number in refused}, round(statistics.mean(wait for wait, tenant in kept if tenant != "batch"), 2), max(wait for wait, tenant in kept if tenant == "batch")], [750, {"batch"}, 0.5, 120],
                         "750 of the 1,000 batch requests are refused, and the longest wait of the batch tenant is 120 ticks")
        self.assertEqual(practice_answer.serve(self.requests, take_turns, 200), (self.fair, []), "a cap of 200 refuses nothing")

    def test_the_eleven_requests_of_the_lesson_in_numbers(self):
        before = waits_of(REQUESTS, serve(REQUESTS, first_come))
        after = waits_of(REQUESTS, serve(REQUESTS, take_turns))
        self.assertEqual([[sum(waits) for waits in before.values()], [sum(waits) for waits in after.values()], practice_answer.serve(REQUESTS, take_turns, 5)[1]], [[28, 13, 7], [48, 0, 0], [5, 6, 7]], "48 ticks of waiting in all, both ways")


if __name__ == "__main__":
    unittest.main()
