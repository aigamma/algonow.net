"""The measurement of the rule, in a seeded run of replicas behind balancers.

8 replicas that each work on 4 requests at a time, for 6,000 ticks; 9
requests in 10 need 1 to 8 ticks of work and the tenth needs 20 to 60;
the report of the loads is written every 10 ticks, and 4 balancers share
it (lesson_support.py). All of it is made up. So the numbers below show
how the ways of picking a replica differ on a load like this one, and
not what any real fleet does. Every pick is made with the lesson's own
least_of_all, two_at_random, and less_busy, and the requests and their
work are the same for every way of picking."""
import random
import unittest

from lesson_support import RUN, waits
from two_choices.solution import BURST, REPORT, by_the_rule, loads

# Measured. A row is the mean wait in ticks, the wait that 99 requests in 100 stay under, and the longest line.
PINS = {
    # the run as it is set, for each way of picking: the row, and the requests that were started
    "ways": {"least": [19.85, 66, 30, 18985], "two": [2.02, 19, 9, 19035], "random": [7.65, 58, 36, 19011], "turn": [4.3, 34, 24, 19031]},
    # with what a balancer has sent itself since the report: the least busy of all, and the less busy of two
    "own": {"least": [3.59, 26, 18], "two": [1.7, 16, 9]},
    # by the ticks between two reports: the least busy of all, and the less busy of two
    "age": {1: [[0.77, 8, 4], [0.68, 10, 5]], 4: [[6.49, 33, 14], [1.21, 13, 9]], 10: [[19.85, 66, 30], [2.02, 19, 9]], 30: [[71.67, 180, 90], [4.9, 35, 19]]},
    # by the number of balancers, each counting its own sends: the least busy of all, and the less busy of two
    "balancers": {1: [[0.76, 13, 6], [1.29, 17, 7]], 4: [[3.59, 26, 18], [1.7, 16, 9]], 16: [[12.4, 60, 31], [2.11, 20, 10]]},
    # by the number of replicas: the least busy of all, the less busy of two, and a replica at random
    "replicas": {4: [[7.53, 40, 18], [2.57, 24, 11], [9.55, 79, 48]], 8: [[19.85, 66, 30], [2.02, 19, 9], [7.65, 58, 36]], 32: [[111.22, 266, 123], [1.86, 18, 11], [9.08, 71, 56]]},
    # another seed: the least busy of all, the less busy of two, at random, in turn, and the two that count their sends
    "seeds": [[19.67, 67, 31], [2.04, 19, 12], [7.75, 58, 37], [4.09, 38, 30], [3.48, 27, 19], [1.77, 18, 10]],
    # of 20,000 requests, those that go to the replica with the fewest requests in the report, with 4, 8, and 32
    # replicas that all have different counts; and those that go to the replica with the most
    "share": {4: [10008, 0], 8: [5061, 0], 32: [1348, 0]},
    # the burst of the lesson with the seeds 0 to 999: how often the busiest replica holds 4, 5, 6, 7, and 8
    "burst": {4: 271, 5: 478, 6: 191, 7: 53, 8: 7},
}


class Measurements(unittest.TestCase):
    def test_the_seeded_run_is_8_replicas_4_balancers_and_a_report_every_10_ticks(self):
        told = {policy: list(waits(policy)) for policy in ("least", "two", "random", "turn")}
        self.assertEqual([RUN, told], [{"seed": 14601, "replicas": 8, "slots": 4, "ticks": 6000, "load": 0.8, "every": 10, "balancers": 4}, PINS["ways"]])
        self.assertTrue(waits("two") is waits("two") and waits("two", False, 10, 4, RUN["seed"] + 1) != waits("two"), "the same seed gives the same run")
        self.assertTrue(all(18900 < row[3] < 19200 for row in told.values()), "about 19,000 requests are started in every run: the requests are the same, and what differs is how many still wait at the end")

    def test_the_least_busy_of_all_by_an_old_report_waits_longer_than_a_pick_at_random(self):
        least, anyone, turn = waits("least"), waits("random"), waits("turn")
        self.assertEqual([list(least[:3]), list(anyone[:3]), list(turn[:3]), least[0] > 2 * anyone[0], anyone[0] > turn[0]], [PINS["ways"]["least"][:3], PINS["ways"]["random"][:3], PINS["ways"]["turn"][:3], True, True],
                         "with the report of ten ticks ago, the least busy of all waits 19.85 ticks in the mean, where a replica picked at random waits 7.65 and the replicas in turn 4.30: "
                         "all four balancers send every request to one replica until the next report")

    def test_the_less_busy_of_two_cuts_the_mean_wait_to_two_ticks(self):
        two = waits("two")
        self.assertEqual([list(two[:3]), two[0] < waits("turn")[0] / 2, two[0] < waits("least")[0] / 9], [PINS["ways"]["two"][:3], True, True],
                         "with the same old report, the less busy of two replicas picked at random waits 2.02 ticks in the mean, 99 requests in 100 wait under 19, and the longest line is 9, where it was 30")

    def test_the_older_the_report_the_longer_the_wait_of_the_least_busy_of_all(self):
        told = {every: [list(waits("least", False, every)[:3]), list(waits("two", False, every)[:3])] for every in (1, 4, 10, 30)}
        self.assertEqual(told, PINS["age"],
                         "with a report every tick the two are alike, 0.77 and 0.68; with a report every 30 ticks the least busy of all waits 71.67 and the less busy of two 4.90. The rule suffers from an old report too, and far less")

    def test_a_balancer_that_counts_its_own_sends_wins_alone_and_loses_among_sixteen(self):
        told = {balancers: [list(waits("least", True, RUN["every"], balancers)[:3]), list(waits("two", True, RUN["every"], balancers)[:3])] for balancers in (1, 4, 16)}
        self.assertEqual([told, {policy: list(waits(policy, True)[:3]) for policy in ("least", "two")}], [PINS["balancers"], PINS["own"]],
                         "a single balancer that adds its own sends to the report and takes the least busy of all waits 0.76, the best of all here; among 16 balancers that each see only their own sends it waits 12.40. "
                         "The less busy of two with the sends counted waits 1.29, 1.70, and 2.11")

    def test_with_more_replicas_the_least_busy_of_all_is_worse_and_the_rule_is_not(self):
        told = {replicas: [list(waits(policy, False, RUN["every"], RUN["balancers"], RUN["seed"], replicas)[:3]) for policy in ("least", "two", "random")] for replicas in (4, 8, 32)}
        self.assertEqual(told, PINS["replicas"], "with 32 replicas the least busy of all waits 111.22 ticks and the less busy of two 1.86: the more replicas, the more requests the one replica gets")

    def test_another_seed_tells_the_same_story(self):
        seed = RUN["seed"] + 1
        told = [list(waits(policy, own, RUN["every"], RUN["balancers"], seed)[:3]) for policy, own in (("least", False), ("two", False), ("random", False), ("turn", False), ("least", True), ("two", True))]
        self.assertEqual(told, PINS["seeds"])

    def test_the_least_busy_of_an_old_report_gets_two_requests_in_n_by_the_rule(self):
        told = {}
        for replicas in (4, 8, 32):
            report = {f"r{place + 1:02d}": place for place in range(replicas)}
            drawn, sends = by_the_rule(report, 20000, random.Random(1))
            told[replicas] = [sends.count("r01"), sends.count(f"r{replicas:02d}")]
            self.assertTrue(abs(told[replicas][0] - 2 * 20000 / replicas) < 150, f"{replicas} replicas: about 2 requests in {replicas}")
        self.assertEqual(told, PINS["share"],
                         "the replica with the fewest requests in the report gets every request that drew it: 2 in every n, a half with 4 replicas and a quarter with 8, where as shipped it got all. The replica with the most gets none")

    def test_the_burst_of_the_lesson_with_a_thousand_seeds(self):
        counts = {}
        for seed in range(1000):
            drawn, sends = by_the_rule(REPORT, BURST, random.Random(seed))
            busiest = max(loads(REPORT, sends).values())
            counts[busiest] = counts.get(busiest, 0) + 1
        self.assertEqual(dict(sorted(counts.items())), PINS["burst"],
                         "with the seeds 0 to 999 the busiest replica holds 5 after the burst most often, 4 in 271 runs, and 8, as it did as shipped, in 7: the draws can all fall on one replica")


if __name__ == "__main__":
    unittest.main()
