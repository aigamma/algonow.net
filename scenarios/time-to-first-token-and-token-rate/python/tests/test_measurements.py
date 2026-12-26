"""Seeded property checks, and the measurement of what shipped.

The properties compare the lesson's measures with measures found another way
(lesson_support.py) on 20,000 seeded requests. The measurement counts the
alerts of the total time, of the two measures, and of the two measures with
the longest gap, against the problems that the traffic was built with, and
pins what the lesson page reports."""
import statistics
import unittest

from lesson_support import RUN, longest_gap_another_way, measure_another_way, traffic
from stream_timing import practice_answer
from stream_timing.solution import REQUESTS, alert_shipped, measure, reasons


class Measurement(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = traffic()
        cls.measures = [measure(sent, chunks) for name, sent, chunks, problems in cls.rows]
        cls.shipped = [alert_shipped(total) for first, rate, total, tokens in cls.measures]
        cls.ours = [reasons(first, rate) for first, rate, total, tokens in cls.measures]
        cls.gaps = [practice_answer.longest_gap(chunks) for name, sent, chunks, problems in cls.rows]
        cls.with_gap = [practice_answer.reasons_with_gap(first, rate, gap) for (first, rate, total, tokens), gap in zip(cls.measures, cls.gaps)]
        cls.problems = [problems for name, sent, chunks, problems in cls.rows]

    def count(self, kind, alerts):
        return sum(1 for problems, alert in zip(self.problems, alerts) if kind in problems and alert)

    def test_the_traffic_is_20000_requests_of_which_1905_have_a_problem(self):
        self.assertEqual(RUN, {"seed": 7401, "requests": 20000, "short": 0.70, "medium": 0.25, "slow_start": 0.04, "slow_flow": 0.03, "stall": 0.02, "no_token": 0.01})
        kinds = [sum(1 for problems in self.problems if kind in problems) for kind in ("slow start", "slow flow", "stalled", "no token")]
        self.assertEqual([len(self.rows), sum(1 for problems in self.problems if problems), kinds], [20_000, 1_905, [774, 570, 390, 218]])
        self.assertEqual(traffic()[:3], self.rows[:3], "the same seed gives the same traffic")

    def test_every_measure_is_the_one_that_the_stream_gives_token_by_token(self):
        for (name, sent, chunks, problems), got, gap in zip(self.rows, self.measures, self.gaps):
            want = measure_another_way(sent, chunks)
            self.assertEqual([got[0], got[2], got[3], got[1] is None], [want[0], want[2], want[3], want[1] is None], name)
            if got[1] is not None:
                self.assertAlmostEqual(got[1], want[1], places=9, msg=name)
            self.assertEqual(gap, longest_gap_another_way(chunks), name)

    def test_six_in_ten_alerts_of_the_total_time_are_healthy_answers(self):
        healthy = sum(1 for problems, alert in zip(self.problems, self.shipped) if alert and not problems)
        self.assertEqual([sum(self.shipped), healthy, round(100 * healthy / sum(self.shipped), 1)], [2_265, 1_352, 59.7])
        long_healthy = [alert for (first, rate, total, tokens), problems, alert in zip(self.measures, self.problems, self.shipped) if not problems and tokens > 400]
        self.assertEqual([len(long_healthy), sum(long_healthy)], [907, 888], "nearly every healthy answer of more than 400 tokens raises it")
        pairs = [(total, tokens) for first, rate, total, tokens in self.measures if total is not None]
        self.assertEqual(round(statistics.correlation([total for total, tokens in pairs], [tokens for total, tokens in pairs]), 3), 0.789, "the total time follows the length of the answer")

    def test_half_of_the_problems_are_quiet_as_shipped(self):
        quiet = sum(1 for problems, alert in zip(self.problems, self.shipped) if problems and not alert)
        self.assertEqual([quiet, round(100 * quiet / 1_905, 1)], [992, 52.1])
        self.assertEqual([self.count(kind, self.shipped) for kind in ("slow start", "slow flow", "stalled", "no token")], [524, 236, 191, 0])

    def test_the_two_measures_find_every_problem_but_82_pauses(self):
        ours = [bool(found) for found in self.ours]
        self.assertEqual([sum(ours), sum(1 for problems, alert in zip(self.problems, ours) if alert and not problems), sum(1 for problems, alert in zip(self.problems, ours) if problems and not alert)], [1_823, 0, 82])
        self.assertEqual([self.count(kind, ours) for kind in ("slow start", "slow flow", "stalled", "no token")], [774, 570, 308, 218])
        self.assertTrue(all(problems == ["stalled"] for problems, alert in zip(self.problems, ours) if problems and not alert), "what stays quiet is a pause in a stream whose average rate holds")

    def test_with_the_longest_gap_every_problem_is_found(self):
        with_gap = [bool(found) for found in self.with_gap]
        self.assertEqual([sum(with_gap), sum(1 for problems, alert in zip(self.problems, with_gap) if alert and not problems), sum(1 for problems, alert in zip(self.problems, with_gap) if problems and not alert)], [1_905, 0, 0])
        self.assertEqual(self.count("stalled", with_gap), 390)

    def test_the_twelve_requests_of_the_lesson_in_numbers(self):
        measures = [measure(sent, chunks) for name, sent, chunks in REQUESTS]
        self.assertEqual([sum(1 for first, rate, total, tokens in measures if alert_shipped(total)), sum(1 for first, rate, total, tokens in measures if reasons(first, rate))], [5, 5])
        firsts = sorted(first for first, rate, total, tokens in self.measures if first is not None)
        totals = sorted(total for first, rate, total, tokens in self.measures if total is not None)
        self.assertEqual([firsts[len(firsts) // 2], totals[len(totals) // 2]], [611, 2_304], "the middle request of the traffic waits 0.6 seconds for its first token and 2.3 seconds for its last")


if __name__ == "__main__":
    unittest.main()
