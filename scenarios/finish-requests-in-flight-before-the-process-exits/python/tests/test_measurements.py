"""Seeded checks and the measurement of what shipped.

1,000 seeded deploys (lesson_support.py): five minutes of traffic before a
signal to stop, with a request in 4 of 10 seconds. Most answers take 2 to 12
seconds, and one in ten is a long streamed answer of 20 to 180 seconds. Those
shares are made up, so the counts describe this traffic; what carries over is
that a signal finds the long requests, and that the grace has to be chosen
from how long the answers take. Every number below was produced by running
the lesson's own functions."""
import unittest

from lesson_support import FOREVER, RUN, deploys, played
from drain_first import practice_answer, starter
from drain_first.solution import GRACE, REQUESTS, STOP, at_once, cut_off, drained, exit_second

SIGNAL = RUN["stop"]


class Measurements(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.deploys = deploys()
        cls.in_flight = [[(arrives, takes) for arrives, takes in requests if arrives < SIGNAL < arrives + takes] for requests in cls.deploys]

    def cut(self, grace):
        return [cut_off([drained(request, SIGNAL, grace) for request in requests]) for requests in self.deploys]

    def test_the_deploys_are_1000_seeded_signals_with_143863_requests(self):
        takes = sorted(seconds for requests in self.deploys for arrives, seconds in requests)
        at = lambda share: takes[int(share * len(takes))]
        self.assertEqual([RUN, len(self.deploys), len(takes), sum(1 for seconds in takes if seconds >= 20), at(0.5), at(0.9), at(0.95), at(0.99), takes[-1]],
                         [{"seed": 9801, "deploys": 1000, "stop": 300, "after": 60, "arrival": 0.4, "long": 0.1, "hang": 0.0005}, 1000, 143863, 14444, 8, 20, 101, 164, 180],
                         "half of the answers take 8 seconds or less, and one in a hundred takes 164 or more")
        self.assertTrue(deploys() == self.deploys and deploys(seed=9802) != self.deploys, "the same seed gives the same deploys")

    def test_on_the_seeded_deploys_the_outcomes_and_the_exit_are_those_of_a_played_process(self):
        for requests in self.deploys[:150]:
            for grace in (0, 30, 120):
                self.assertEqual(([drained(request, SIGNAL, grace) for request in requests], exit_second(requests, SIGNAL, grace)), played(requests, SIGNAL, grace))

    def test_a_signal_finds_six_requests_in_flight_and_most_of_them_are_long_ones(self):
        left = sorted(arrives + takes - SIGNAL for requests in self.in_flight for arrives, takes in requests)
        self.assertEqual([len(left), round(len(left) / len(self.deploys), 1), sum(1 for requests in self.in_flight for arrives, takes in requests if takes >= 20), sum(1 for requests in self.in_flight if not requests), left[len(left) // 2], left[int(0.9 * len(left))], left[-1]],
                         [6112, 6.1, 3928, 1, 22, 106, 179],
                         "6,112 requests are in flight at the 1,000 signals, and 3,928 of them are long ones, where one request in ten is long; half of them still need 22 seconds or more")

    def test_as_shipped_every_request_in_flight_is_cut_off(self):
        cuts = [cut_off([at_once(request, SIGNAL) for request in requests]) for requests in self.deploys]
        self.assertEqual([sum(cuts), sum(1 for count in cuts if count), sum(SIGNAL - arrives for requests in self.in_flight for arrives, takes in requests), cuts == self.cut(0)], [6112, 999, 250896, True],
                         "6,112 requests are cut off, at 999 of 1,000 signals, and 250,896 seconds of work are thrown away")

    def test_more_grace_cuts_fewer_requests_and_makes_the_deploy_wait_longer(self):
        rows = []
        for grace in (5, 10, 30, 60, 120, 180):
            waits = [exit_second(requests, SIGNAL, grace) - SIGNAL for requests in self.deploys]
            rows.append([sum(self.cut(grace)), round(sum(waits) / len(waits), 1), max(waits)])
        self.assertEqual(rows, [[4426, 5.0, 5], [3552, 9.9, 10], [2730, 29.1, 30], [1741, 56.3, 60], [398, 92.1, 120], [0, 99.2, 179]],
                         "30 seconds of grace still cut 2,730 of 6,112 requests; 120 seconds cut 398 and make a deploy wait 92 seconds on average; 180 seconds cut none")

    def test_the_grace_has_to_be_chosen_from_how_long_the_answers_take(self):
        rows = []
        for grace in (8, 101, 164):
            cuts = self.cut(grace)
            rows.append([sum(cuts), sum(1 for count in cuts if count)])
        self.assertEqual(rows, [[3797, 979], [699, 495], [22, 22]],
                         "a grace as long as half of the answers take, 8 seconds, cuts 3,797 requests; one as long as 95 in 100 take, 101 seconds, cuts 699; one as long as 99 in 100 take, 164 seconds, cuts 22")

    def test_without_a_limit_a_request_that_never_ends_holds_the_deploy_for_good(self):
        hung = deploys(hang=RUN["hang"])
        stuck = [requests for requests in hung if any(arrives < SIGNAL and takes == FOREVER for arrives, takes in requests)]
        self.assertEqual([sum(1 for requests in hung for arrives, takes in requests if takes == FOREVER), len(stuck), sum(1 for requests in hung if exit_second(requests, SIGNAL, FOREVER) - SIGNAL > 10 ** 6), max(exit_second(requests, SIGNAL, 60) - SIGNAL for requests in hung)], [74, 59, 59, 60],
                         "where one request in 2,000 never ends, 59 of 1,000 deploys have such a request in flight and would never exit; with 60 seconds of grace every one exits within 60")

    def test_requests_that_arrive_while_the_balancer_still_sends_are_refused_as_the_practice_file_ships(self):
        window = [(arrives, takes) for requests in self.deploys for arrives, takes in requests if SIGNAL <= arrives < SIGNAL + 5]
        shipped = [starter.drained(request, SIGNAL, 60, 5) for request in window]
        answered = [practice_answer.drained(request, SIGNAL, 60, 5) for request in window]
        self.assertEqual([len(window), shipped.count("refused"), answered.count("finished"), cut_off(answered), answered.count("refused")], [1980, 1980, 1822, 158, 0],
                         "1,980 requests arrive in the 5 seconds after the 1,000 signals; as shipped all are refused, and with the change 1,822 finish and 158 are cut off at the end of a grace of 60 seconds")
        self.assertEqual([cut_off([at_once(request, STOP) for request in REQUESTS]), cut_off([drained(request, STOP, GRACE) for request in REQUESTS])], [3, 1], "and the eight requests of the lesson: 3 and 1")


if __name__ == "__main__":
    unittest.main()
