"""The measurement of the rule, on seeded traffic.

Seeded traffic (lesson_support.py): 2,000 requests of a support assistant,
a minute apart in the mean, with the time of day to the second in every
prompt. The traffic is billed by the lesson's own model of a cache for the
front of a prompt: a write at 125 percent of the plain price, a read at 10
percent, and a life of 5 minutes that begins again with every use. Those
three numbers are the ones that one provider documents; the traffic is made
up. So the numbers below show how the ways of building a prompt differ
here, and not what any real bill will be. Every number was produced by
running the lesson's own functions."""
import unittest

from lesson_support import RUN, bill_another_way, customer_in_front, order_by_process, traffic
from stable_front import practice_answer, solution
from stable_front.solution import STABLE, as_shipped, bill, by_the_rule, plain, summary

TRAFFIC = traffic()
WITHOUT = plain(TRAFFIC, as_shipped)


def against(billed, without=WITHOUT):
    """A bill against the bill without a cache, in percent to one place; under 0 is cheaper."""
    return round(100.0 * (billed - without) / without, 1)


class Measurements(unittest.TestCase):
    def test_the_traffic_is_2000_seeded_requests_a_minute_apart_in_the_mean(self):
        gaps = [second[0] - first[0] for first, second in zip(TRAFFIC, TRAFFIC[1:])]
        self.assertEqual([RUN["seed"], len(TRAFFIC), round(TRAFFIC[-1][0], 1), sum(1 for gap in gaps if gap >= 5), sum(1 for first, second in zip(TRAFFIC, TRAFFIC[1:]) if first[1] == second[1]), len({request[2] for request in TRAFFIC}), min(request[3] for request in TRAFFIC), max(request[3] for request in TRAFFIC)],
                         [11601, 2000, 2034.4, 14, 19, 40, 80, 299], "2,000 requests in 2,034 minutes; 14 gaps of five minutes or more; 19 requests come in the same second as the one before")
        self.assertTrue(traffic() == TRAFFIC and traffic(seed=11602) != TRAFFIC and all(gap >= 0 for gap in gaps), "the same seed gives the same traffic")

    def test_as_shipped_the_cache_costs_22_percent_more_than_no_cache(self):
        hits, writes, billed = summary(bill(TRAFFIC, as_shipped))
        self.assertEqual([hits, writes, against(billed)], [19, 1981, 22.4], "as shipped 19 fronts are read, the ones of two requests in one second, and 1,981 are written: 22.4 percent more than without a cache")

    def test_with_the_rule_1985_of_2000_fronts_are_read(self):
        hits, writes, billed = summary(bill(TRAFFIC, by_the_rule))
        self.assertEqual([hits, writes, against(billed), plain(TRAFFIC, by_the_rule) == WITHOUT], [1985, 15, -83.4, True], "with the rule 1,985 fronts are read and 15 written, one after each gap of five minutes or more: 83.4 percent less than without a cache")

    def test_with_requests_twenty_minutes_apart_the_cache_saves_nothing(self):
        rows = []
        for gap in (0.5, 1, 2, 5, 10, 20, 30):
            requests = traffic(mean_gap=gap)
            hits, writes, billed = summary(bill(requests, by_the_rule))
            rows.append([gap, hits, against(billed, plain(requests, by_the_rule))])
        self.assertEqual(rows, [[0.5, 1999, -84.1], [1, 1985, -83.4], [2, 1825, -74.8], [5, 1229, -42.7], [10, 769, -18.0], [20, 428, 0.4], [30, 283, 8.2]],
                         "the saving falls with the gap between requests: 74.8 percent at two minutes, 18.0 at ten, nothing at twenty, and at thirty the cache costs 8.2 percent more than no cache")

    def test_the_customer_in_the_front_makes_a_front_for_each_customer(self):
        build = customer_in_front(STABLE)
        hits, writes, billed = summary(bill(TRAFFIC, build))
        self.assertEqual([hits, writes, against(billed), len({tuple(blocks[:front]) for blocks, front in (build(*request) for request in TRAFFIC)})], [396, 1604, 2.1, 40],
                         "with the customer before the mark there are 40 fronts, 396 reads, and a bill 2.1 percent over no cache")

    def test_two_orders_of_the_same_parts_are_two_fronts(self):
        rows = []
        for processes in (1, 2, 3):
            hits, writes, billed = summary(bill(TRAFFIC, order_by_process(STABLE, processes)))
            rows.append([processes, hits, writes, against(billed)])
        self.assertEqual(rows, [[1, 1985, 15, -83.4], [2, 1822, 178, -74.6], [3, 1610, 390, -63.2]], "when two processes put the same parts in two orders, 178 fronts are written in place of 15; with three orders, 390")

    def test_a_longer_life_at_a_higher_price_pays_when_requests_are_far_apart(self):
        rows = []
        for gap in (2, 10, 30):
            requests = traffic(mean_gap=gap)
            without = plain(requests, by_the_rule)
            five = summary(bill(requests, by_the_rule))
            solution.WRITE, solution.LIFETIME = 200, 60
            try:
                hour = summary(bill(requests, by_the_rule))
            finally:
                solution.WRITE, solution.LIFETIME = 125, 5
            rows.append([gap, five[0], against(five[2], without), hour[0], against(hour[2], without)])
        self.assertEqual([rows, solution.WRITE, solution.LIFETIME], [[[2, 1825, -74.8, 1999, -84.1], [10, 769, -18.0, 1993, -83.6], [30, 283, 8.2, 1718, -59.1]], 125, 5],
                         "a life of 60 minutes with writes at 200 percent: at a gap of ten minutes 1,993 reads and 83.6 percent saved, where the life of 5 minutes saves 18.0")

    def test_a_front_under_the_minimum_is_not_cached_and_padding_it_pays_only_with_dense_traffic(self):
        rows = []
        for gap in (1, 10):
            requests = traffic(mean_gap=gap)
            rows.append([gap, practice_answer.bill(requests, practice_answer.SHORT), practice_answer.bill(requests, practice_answer.LONGER)])
        self.assertEqual(rows, [[1, (0, 0, 181338000), (1985, 15, 65235500)], [10, (0, 0, 181338000), (769, 1231, 219059500)]],
                         "a front of 700 tokens is never cached; with 400 tokens of examples added it is, and the longer prompt costs 64 percent less at a gap of one minute, and 21 percent more at ten")
        kinds, billed = bill_another_way(TRAFFIC[:400], by_the_rule, 5, 125, 10)
        lines = bill(TRAFFIC[:400], by_the_rule)
        self.assertEqual([kinds, billed], [[line[2] for line in lines], [line[3] for line in lines]], "on the seeded traffic the bill is the one made another way")


if __name__ == "__main__":
    unittest.main()
