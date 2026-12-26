"""Seeded property checks, and the measurement of what shipped.

The properties compare the lesson's functions with the same answers found
another way (lesson_support.py) on thousands of seeded random calls. The
measurement runs both ways of waiting on 100,000 simulated calls in which
one attempt in fifty is slow, and pins what the lesson page reports."""
import random
import unittest

from lesson_support import SIMULATION, percentile_another_way, reply_another_way, shipped_another_way, simulated_calls, simulated_heavy_requests, work_another_way
from hedged_requests import practice_answer
from hedged_requests.solution import CALLS, SHARE, TIMEOUT, percentile, replies, waited, waited_shipped

FIRST = [0.2, 0.3, 0.44, 0.5, 1.0, 2.5, 6.0]
SECOND = [0.0, 0.2, 0.3, 0.5, 2.5, 6.0]
DELAYS = [0.0, 0.3, 0.44, 0.5, 1.0, 3.0]


def shipped_work(first, second, timeout):
    """The replica seconds of one call as shipped: the first attempt until
    it answers or is dropped at the timeout, and then a second one in full."""
    if first <= timeout:
        return first
    return timeout + second


class Properties(unittest.TestCase):
    def test_random_calls_have_the_reply_that_their_events_give(self):
        rng = random.Random(5602)
        second_sent = 0
        won_by_second = 0
        for _ in range(20_000):
            first, second, delay = rng.choice(FIRST), rng.choice(SECOND), rng.choice(DELAYS)
            reply = waited(first, second, delay)
            self.assertAlmostEqual(reply, reply_another_way(first, second, delay), msg=(first, second, delay))
            self.assertLessEqual(reply, first, "never later than the first attempt alone")
            self.assertGreaterEqual(reply, min(first, second), "and never earlier than the faster of the two")
            second_sent += first > delay
            won_by_second += reply < first
        self.assertEqual([second_sent, won_by_second], [10_510, 6_142])

    def test_a_longer_delay_never_brings_an_earlier_reply(self):
        rng = random.Random(5603)
        later = 0
        for _ in range(20_000):
            first, second = rng.choice(FIRST), rng.choice(SECOND)
            short, long = sorted([rng.choice(DELAYS), rng.choice(DELAYS)])
            self.assertLessEqual(waited(first, second, short), waited(first, second, long), (first, second, short, long))
            later += waited(first, second, short) < waited(first, second, long)
        self.assertEqual(later, 6_472)

    def test_a_delay_under_the_timeout_is_never_slower_than_what_shipped(self):
        rng = random.Random(5604)
        faster = 0
        for _ in range(20_000):
            first, second = rng.choice(FIRST), rng.choice(SECOND)
            delay, timeout = sorted([rng.choice(DELAYS), rng.choice(DELAYS)])
            old = waited_shipped(first, second, timeout)
            self.assertAlmostEqual(old, shipped_another_way(first, second, timeout), msg=(first, second, timeout))
            self.assertLessEqual(waited(first, second, delay), old + 1e-12, (first, second, delay, timeout))
            faster += waited(first, second, delay) < old - 1e-12
        self.assertEqual(faster, 8_683)
        self.assertGreater(waited(5.0, 0.3, 4.9), waited_shipped(5.0, 0.3, 3.0), "a delay beyond the timeout can be slower than what shipped")

    def test_random_values_have_the_percentile_that_counting_gives(self):
        rng = random.Random(5605)
        for _ in range(3_000):
            values = [rng.choice([0.1, 0.2, 0.2, 0.3, 0.5, 0.5, 0.9, 2.0, 4.5]) for _ in range(rng.randint(1, 40))]
            p = rng.randint(0, 100)
            self.assertEqual(percentile(values, p), percentile_another_way(values, p), (values, p))
            self.assertIn(percentile(values, p), values, "a percentile by the nearest rank is always one of the values")

    def test_the_practice_answer_has_the_work_that_the_events_give(self):
        rng = random.Random(5606)
        saved = 0
        for _ in range(20_000):
            first, second, delay = rng.choice(FIRST), rng.choice(SECOND), rng.choice(DELAYS)
            work = practice_answer.work(first, second, delay)
            self.assertAlmostEqual(work, work_another_way(first, second, delay), msg=(first, second, delay))
            full = first + (second if first > delay else 0.0)
            self.assertLessEqual(work, full + 1e-12, "stopping an attempt never costs more than letting it run")
            self.assertGreaterEqual(work + 1e-12, waited(first, second, delay), "and the call costs at least the time until its reply")
            saved += work < full - 1e-12
        self.assertEqual(saved, 9_806)


class Measurement(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.calls = simulated_calls()
        cls.firsts = [first for first, second in cls.calls]
        cls.old, cls.old_attempts = replies(cls.calls, waited_shipped, TIMEOUT)

    def with_delay_at(self, share):
        delay = percentile(self.firsts, share)
        new, attempts = replies(self.calls, waited, delay)
        return delay, new, attempts

    def test_the_simulated_calls_are_100_000_with_one_slow_attempt_in_fifty(self):
        self.assertEqual(SIMULATION, {"seed": 5601, "calls": 100_000, "slow_one_in": 50})
        self.assertEqual(len(self.calls), 100_000)
        self.assertEqual(sum(1 for first in self.firsts if first > 1.5), 1_936, "about one first attempt in fifty is slow")
        self.assertEqual(sum(1 for first, second in self.calls if second > 1.5), 2_038)
        self.assertEqual(sum(1 for first, second in self.calls if first > 1.5 and second > 1.5), 37, "both attempts are slow in about one call in 2,700")
        self.assertEqual([percentile(self.firsts, p) for p in (50, 90, 95, 98, 99)], [0.286, 0.499, 0.614, 1.068, 4.944])
        self.assertEqual(self.calls, simulated_calls(), "the same seed gives the same calls")

    def test_as_shipped_one_reply_in_a_hundred_takes_more_than_three_seconds(self):
        self.assertEqual([percentile(self.old, 50), percentile(self.old, 95), round(percentile(self.old, 99), 3)], [0.286, 0.614, 3.252])
        self.assertEqual(self.old_attempts, 101_566, "1,566 first attempts passed the timeout and were asked again")
        self.assertEqual(sum(1 for seconds in self.old if seconds > 1.0), 2_045)
        self.assertEqual(sum(1 for seconds in self.old if seconds > 3.0), 1_566)

    def test_a_delay_at_the_95th_percentile_brings_the_99th_under_a_second(self):
        delay, new, attempts = self.with_delay_at(95)
        self.assertEqual(delay, 0.614)
        self.assertEqual([percentile(new, 50), percentile(new, 95), round(percentile(new, 99), 3)], [0.286, 0.614, 0.913])
        self.assertEqual(attempts, 104_978, "4,978 second attempts: one call in twenty")
        self.assertEqual(sum(1 for seconds in new if seconds > 1.0), 471)
        self.assertEqual(sum(1 for one, other in zip(new, self.old) if one > other), 0, "no call waits longer than as shipped")
        self.assertEqual(sum(1 for one, other in zip(new, self.old) if one < other), 2_211)

    def test_the_earlier_the_delay_the_more_attempts_and_the_shorter_the_tail(self):
        table = []
        for share in (50, 90, 95, 98):
            delay, new, attempts = self.with_delay_at(share)
            table.append((share, delay, attempts - len(self.calls), round(percentile(new, 99), 3), sum(1 for seconds in new if seconds > 1.0)))
        self.assertEqual(table, [(50, 0.286, 49_597, 0.66, 73), (90, 0.499, 9_995, 0.815, 204), (95, 0.614, 4_978, 0.913, 471), (98, 1.068, 2_000, 1.35, 2_045)])
        both, attempts = replies(self.calls, waited, 0.0)
        self.assertEqual([percentile(both, 50), percentile(both, 99), attempts], [0.243, 0.5, 200_000], "both at once: the best replies, at twice the attempts")
        self.assertEqual(sum(1 for seconds in both if seconds > 1.0), 44, "hardly more than the 37 calls in which both attempts are slow")

    def test_a_delay_at_the_99th_percentile_is_a_slow_call_s_own_time(self):
        delay, new, attempts = self.with_delay_at(99)
        self.assertEqual(delay, 4.944)
        self.assertGreater(delay, TIMEOUT, "one attempt in fifty is slow, so the 99th percentile lies among the slow ones")
        self.assertEqual([round(percentile(new, 99), 3), attempts], [4.944, 101_000])
        self.assertEqual(sum(1 for one, other in zip(new, self.old) if one > other), 1_443, "and that is slower than the timeout that shipped")

    def test_a_second_attempt_does_not_help_when_the_request_itself_is_heavy(self):
        heavy = simulated_heavy_requests()
        firsts = [first for first, second in heavy]
        delay = percentile(firsts, 95)
        new, attempts = replies(heavy, waited, delay)
        old, old_attempts = replies(heavy, waited_shipped, TIMEOUT)
        self.assertEqual(delay, 0.617)
        self.assertEqual([percentile(firsts, 99), round(percentile(new, 99), 3)], [5.171, 5.171], "the 99th percentile does not move")
        self.assertEqual(attempts, 105_000, "though one call in twenty is asked twice")
        self.assertEqual(sum(1 for one, other in zip(new, firsts) if one < other), 279)
        self.assertEqual([round(percentile(old, 99), 3), old_attempts], [8.157, 101_633], "what shipped is worse here: the heavy request starts again after three seconds")

    def test_stopping_the_losing_attempt_costs_fewer_replica_seconds_than_one_attempt_each(self):
        delay = percentile(self.firsts, 95)
        stopped = practice_answer.total_work(self.calls, delay)
        full = sum(first + (second if first > delay else 0.0) for first, second in self.calls)
        single = sum(self.firsts)
        shipped = sum(shipped_work(first, second, TIMEOUT) for first, second in self.calls)
        self.assertEqual([round(stopped, 1), round(full, 1), round(single, 1), round(shipped, 1)], [34_318.7, 43_087.8, 41_055.8, 37_570.3])
        self.assertEqual([round(100 * (full - single) / single, 1), round(100 * (single - stopped) / single, 1)], [4.9, 16.4], "5 percent more work when the loser runs on, 16 percent less when it is stopped")

    def test_the_twenty_calls_of_the_lesson_in_numbers(self):
        firsts = [first for first, second in CALLS]
        delay = percentile(firsts, SHARE)
        old, old_attempts = replies(CALLS, waited_shipped, TIMEOUT)
        new, new_attempts = replies(CALLS, waited, delay)
        self.assertEqual([delay, old_attempts, new_attempts], [0.44, 21, 22])
        self.assertEqual([percentile(old, 95), round(percentile(new, 95), 2), round(max(old), 2), round(max(new), 2)], [2.40, 0.78, 3.41, 0.85])
        self.assertEqual(round(max(old) / max(new), 1), 4.0, "the slowest reply comes four times sooner")
        full = sum(first + (second if first > delay else 0.0) for first, second in CALLS)
        shipped = sum(shipped_work(first, second, TIMEOUT) for first, second in CALLS)
        self.assertEqual([round(practice_answer.total_work(CALLS, delay), 2), round(full, 2), round(sum(firsts), 2), round(shipped, 2)], [8.69, 14.66, 13.91, 12.12])


if __name__ == "__main__":
    unittest.main()
