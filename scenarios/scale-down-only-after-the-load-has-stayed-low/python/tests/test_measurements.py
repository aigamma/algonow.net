"""The measurement of the rule, on a seeded day of load.

A seeded day (lesson_support.py): 1,440 minutes in which the load rises and
falls once, from 20 to 100 requests a minute, with every minute up to a
fifth more or less than that, and now and then a burst of ten minutes with
60 percent more. One replica answers 10 requests a minute, and a new
replica loads its model for 3 minutes. A request that no ready replica
can take in its minute is turned away. The day is made up: its shape, its
wobble, its bursts. So the numbers below show how starts, requests turned
away, and replica minutes trade against each other here, and not what any
real load will do. Every number was produced by running the lesson's own
functions."""
import functools
import unittest

from lesson_support import RUN, day, plan_another_way, run_another_way
from steady_scale.solution import as_shipped, by_the_rule, run, wanted

CAPACITY, WARMUP = RUN["capacity"], RUN["warmup"]


@functools.lru_cache(maxsize=None)
def played(window, warmup=WARMUP, noise=RUN["noise"], bursts=RUN["bursts"], seed=RUN["seed"]):
    """The rule with one window on a seeded day: the starts, the requests turned away, the minutes in which any
    were, and the replica minutes. A window of 1 is what shipped."""
    loads = list(day(seed, RUN["minutes"], noise, bursts))
    plan = by_the_rule(loads, wanted(loads[0], CAPACITY), CAPACITY, window)
    ready, away, starts, paid = run(plan, loads, CAPACITY, warmup)
    return starts, sum(away), sum(1 for count in away if count), paid


class Measurements(unittest.TestCase):
    def test_the_day_is_1440_seeded_minutes_with_88267_requests(self):
        loads = list(day())
        wants = [wanted(load, CAPACITY) for load in loads]
        self.assertEqual([RUN, len(loads), sum(loads), min(loads), max(loads), loads[:6], min(wants), max(wants), sum(wants), sum(1 for earlier, later in zip(wants, wants[1:]) if earlier != later)],
                         [{"seed": 12201, "minutes": 1440, "capacity": 10, "warmup": 3, "noise": 0.2, "bursts": 0.004}, 1440, 88267, 16, 187, [70, 69, 49, 71, 69, 57], 2, 19, 9478, 850],
                         "the load wants 2 to 19 replicas, and what it wants changes from one minute to the next 850 times; a scaler that knew every minute ahead would pay 9,478 replica minutes")
        self.assertTrue(day() is day() and day(RUN["seed"] + 1)[:6] != day()[:6], "the same seed gives the same day")

    def test_as_shipped_603_starts_and_one_request_in_ten_turned_away(self):
        loads = list(day())
        plan = as_shipped(loads, wanted(loads[0], CAPACITY), CAPACITY)
        self.assertEqual([played(1), plan == by_the_rule(loads, wanted(loads[0], CAPACITY), CAPACITY, 1), round(100 * played(1)[1] / sum(loads), 2), run(plan, loads, CAPACITY, WARMUP) == run_another_way(plan, loads, CAPACITY, WARMUP)], [(603, 8398, 802, 9479), True, 9.51, True],
                         "603 starts, and 8,398 of 88,267 requests turned away, 9.51 percent, in 802 of the 1,440 minutes")

    def test_with_a_window_of_ten_minutes_46_starts_and_under_one_request_in_a_hundred(self):
        loads = list(day())
        plan = by_the_rule(loads, wanted(loads[0], CAPACITY), CAPACITY, 10)
        self.assertEqual([played(10), round(100 * played(10)[1] / sum(loads), 2), round(100 * played(10)[3] / played(1)[3] - 100, 1), plan == plan_another_way(loads, wanted(loads[0], CAPACITY), CAPACITY, 10), run(plan, loads, CAPACITY, WARMUP) == run_another_way(plan, loads, CAPACITY, WARMUP)],
                         [(46, 628, 49, 11131), 0.71, 17.4, True, True], "46 starts and 628 requests turned away, 0.71 percent, for 17.4 percent more replica minutes")

    def test_every_minute_of_window_buys_fewer_starts_for_more_replica_minutes(self):
        self.assertEqual([played(window) for window in (1, 2, 3, 5, 10, 15, 30, 60)],
                         [(603, 8398, 802, 9479), (336, 4465, 495, 10082), (209, 2704, 309, 10418), (100, 1192, 142, 10763), (46, 628, 49, 11131), (35, 521, 32, 11342), (25, 380, 23, 11783), (25, 380, 23, 12533)],
                         "the first minutes of window gain the most; from 30 to 60 minutes nothing is gained, and 750 replica minutes are paid")

    def test_a_margin_on_what_shipped_costs_more_and_turns_more_away(self):
        loads = list(day())
        out = []
        for margin in (1.1, 1.2, 1.3, 1.5):
            padded = [load * margin for load in loads]
            ready, away, starts, paid = run(as_shipped(padded, wanted(padded[0], CAPACITY), CAPACITY), loads, CAPACITY, WARMUP)
            out.append((starts, sum(away), paid))
        self.assertEqual(out, [(650, 4123, 10440), (683, 1994, 11291), (781, 785, 12201), (891, 261, 13921)],
                         "planning for a fifth more load than there is costs 11,291 replica minutes and turns away 1,994 requests; the window of ten minutes costs 11,131 and turns away 628")

    def test_always_the_peak_turns_nothing_away_and_costs_nearly_three_times_as_much(self):
        loads = list(day())
        peak = max(wanted(load, CAPACITY) for load in loads)
        ready, away, starts, paid = run([peak] * len(loads), loads, CAPACITY, WARMUP)
        self.assertEqual([peak, starts, sum(away), paid, round(paid / played(1)[3], 2)], [19, 0, 0, 27360, 2.89], "19 replicas all day")

    def test_on_a_smooth_load_the_window_buys_nothing(self):
        self.assertEqual([[played(window, WARMUP, noise, 0) for window in (1, 10)] for noise in (0.0, 0.05, 0.1, 0.2, 0.4)],
                         [[(8, 32, 32, 9240), (8, 32, 32, 9312)], [(162, 747, 321, 9309), (11, 18, 17, 9734)], [(313, 2788, 577, 9284), (11, 41, 19, 10041)], [(585, 7645, 799, 9248), (25, 149, 40, 10709)], [(1171, 18576, 947, 9220), (47, 349, 63, 12147)]],
                         "a day without wobble or bursts: 8 starts and 32 requests turned away either way, and the window costs 72 replica minutes; the more a load wobbles, the more the window gains and costs")

    def test_the_rule_does_not_make_a_start_faster(self):
        self.assertEqual([[played(window, warmup)[:2] for window in (1, 10)] for warmup in (0, 1, 3, 5, 10)], [[(603, 3729), (46, 265)], [(603, 5944), (46, 400)], [(603, 8398), (46, 628)], [(603, 9821), (46, 922)], [(603, 11820), (46, 1596)]],
                         "with the window of ten minutes, a replica that loads for 10 minutes turns away 1,596 requests where one that loads at once turns away 265: what is left is the start of every rise and of every burst")
        self.assertEqual([played(1, WARMUP, RUN["noise"], RUN["bursts"], RUN["seed"] + 1), played(10, WARMUP, RUN["noise"], RUN["bursts"], RUN["seed"] + 1), sum(day(RUN["seed"] + 1))], [(630, 9332, 793, 9772), (74, 1489, 86, 11622), 91148],
                         "another seeded day says the same")


if __name__ == "__main__":
    unittest.main()
