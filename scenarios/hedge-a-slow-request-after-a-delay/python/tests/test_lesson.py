"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every reply is compared with
one found another way, by walking the events of the call in the order of the
clock (lesson_support.py). The seeded property checks and the measurement of
what shipped live beside this file in test_measurements.py."""
import copy
import json
import math
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, percentile_another_way, reply_another_way, run_alone, run_source_alone, shipped_another_way, work_another_way
from hedged_requests import practice_answer
from hedged_requests.solution import CALLS, SHARE, TIMEOUT, percentile, replies, waited, waited_shipped

FIRSTS = [first for first, second in CALLS]
DELAY = 0.44


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twenty_calls_two_of_them_slow(self):
        self.assertEqual(len(CALLS), 20)
        self.assertTrue(all(isinstance(call, tuple) and len(call) == 2 for call in CALLS))
        self.assertEqual([number for number, (first, second) in enumerate(CALLS, start=1) if first > 1.0], [7, 14])
        self.assertEqual([CALLS[6], CALLS[13]], [(2.40, 0.34), (5.20, 0.41)])
        usual = [first for first in FIRSTS if first <= 1.0]
        self.assertEqual([len(usual), min(usual), max(usual)], [18, 0.27, 0.44])
        seconds = [second for first, second in CALLS]
        self.assertEqual([min(seconds), max(seconds)], [0.28, 0.43], "a second replica is never slow in the lesson")
        self.assertEqual([TIMEOUT, SHARE], [3.0, 90])

    def test_min_takes_the_smaller_and_a_function_can_be_handed_on(self):
        self.assertEqual(min(2.40, 0.78), 0.78)
        self.assertEqual(min(0.31, 0.80), 0.31)
        wait = waited
        self.assertIs(wait, waited, "a function is a value, and a second name for it calls the same function")
        self.assertEqual(wait(1.0, 1.0, 0.5), 1.0)
        first, second = (2.40, 0.34)
        self.assertEqual([first, second], [2.40, 0.34], "a pair is taken apart into two names")
        seconds, attempts = ([0.3], 1)
        self.assertEqual((seconds, attempts), ([0.3], 1), "and a function can hand back two things at once")
        self.assertEqual([math.ceil(18.0), math.ceil(18.05), math.ceil(0.2)], [18, 19, 1])
        self.assertEqual(f"{0.78:>8.2f}|{21:>10}|{'':<4}|", "    0.78|        21|    |")

    def test_percentile_is_the_nearest_rank(self):
        self.assertEqual([percentile(FIRSTS, p) for p in (50, 90, 95, 100)], [0.35, 0.44, 2.40, 5.20])
        self.assertEqual(percentile(FIRSTS, 5), 0.27, "one value in twenty is five percent")
        self.assertEqual(percentile(FIRSTS, 6), 0.28, "six percent of twenty is 1.2, and the next whole rank is 2")
        self.assertEqual(percentile(FIRSTS, 0), 0.27, "a rank of zero still means the smallest value")
        self.assertEqual(percentile([3.0], 50), 3.0)
        self.assertEqual(percentile([4.0, 1.0, 3.0, 2.0], 50), 2.0)
        self.assertEqual(percentile([4.0, 1.0, 3.0, 2.0], 51), 3.0)
        for p in range(0, 101):
            self.assertEqual(percentile(FIRSTS, p), percentile_another_way(FIRSTS, p), p)
        unordered = [0.5, 0.1, 0.3]
        self.assertEqual(percentile(unordered, 50), 0.3)
        self.assertEqual(unordered, [0.5, 0.1, 0.3], "the values are not sorted in place")

    def test_what_shipped_waits_up_to_the_timeout_and_then_starts_again(self):
        self.assertEqual(waited_shipped(0.31, 0.36, 3.0), 0.31)
        self.assertEqual(waited_shipped(2.40, 0.34, 3.0), 2.40, "a slow answer under the timeout is waited for in full")
        self.assertEqual(waited_shipped(3.0, 0.34, 3.0), 3.0, "an answer at the very moment of the timeout still counts")
        self.assertAlmostEqual(waited_shipped(3.01, 0.34, 3.0), 3.34)
        self.assertAlmostEqual(waited_shipped(5.20, 0.41, 3.0), 3.41)
        self.assertAlmostEqual(waited_shipped(5.20, 4.00, 3.0), 7.00, msg="a second attempt that is slow too makes it worse than waiting")
        for first, second in CALLS:
            for timeout in (0.3, 0.44, 1.0, 3.0, 6.0):
                self.assertAlmostEqual(waited_shipped(first, second, timeout), shipped_another_way(first, second, timeout), msg=(first, second, timeout))

    def test_the_rule_takes_whichever_answer_comes_first(self):
        self.assertEqual(waited(0.31, 0.36, DELAY), 0.31, "an answer before the delay: no second attempt")
        self.assertAlmostEqual(waited(2.40, 0.34, DELAY), 0.78)
        self.assertAlmostEqual(waited(5.20, 0.41, DELAY), 0.85)
        self.assertEqual(waited(0.60, 0.50, DELAY), 0.60, "the first attempt can still win after the second was sent")
        self.assertEqual(waited(0.44, 0.31, DELAY), 0.44)
        self.assertEqual(waited(2.40, 0.34, 0.0), 0.34, "no delay at all: both are asked at once, and the faster one answers")
        self.assertEqual(waited(0.30, 0.34, 0.0), 0.30)
        self.assertEqual(waited(2.40, 0.34, 100.0), 2.40, "a delay that never comes: the first attempt alone")
        self.assertEqual(waited(5.20, 6.00, DELAY), 5.20, "a second replica that is slow too does not help")

    def test_replies_counts_two_attempts_for_a_call_that_passed_the_limit(self):
        seconds, attempts = replies(CALLS, waited, DELAY)
        self.assertEqual([len(seconds), attempts], [20, 22])
        seconds, attempts = replies(CALLS, waited_shipped, TIMEOUT)
        self.assertEqual([len(seconds), attempts], [20, 21])
        self.assertEqual(replies([], waited, DELAY), ([], 0))
        self.assertEqual(replies([(0.44, 0.31)], waited, 0.44), ([0.44], 1), "an answer at the very moment of the limit: one attempt")
        self.assertEqual(replies([(0.45, 0.31)], waited, 0.44)[1], 2)
        seen = []

        def spy(first, second, limit):
            seen.append((first, second, limit))
            return 9.0

        self.assertEqual(replies([(1.0, 2.0), (3.0, 4.0)], spy, 2.5), ([9.0, 9.0], 3))
        self.assertEqual(seen, [(1.0, 2.0, 2.5), (3.0, 4.0, 2.5)], "the function that was handed over is called once for each call, with the limit")
        self.assertEqual(replies(CALLS, waited, 0.0)[1], 40, "with no delay every call has two attempts")
        self.assertEqual(replies(CALLS, waited, 100.0)[1], 20)

    def test_the_delay_is_the_90th_percentile_of_the_first_attempts(self):
        self.assertEqual(percentile(FIRSTS, SHARE), DELAY)
        self.assertEqual(sum(1 for first in FIRSTS if first <= DELAY), 18, "eighteen of twenty first attempts answer by then: nine in ten")
        self.assertEqual(percentile(FIRSTS, 95), 2.40, "five points further on, the delay would be a slow call's own time")
        self.assertLess(DELAY, TIMEOUT)

    def test_the_two_ways_on_the_twenty_calls(self):
        old, old_attempts = replies(CALLS, waited_shipped, TIMEOUT)
        new, new_attempts = replies(CALLS, waited, DELAY)
        self.assertEqual([round(seconds, 2) for seconds in old], FIRSTS[:13] + [3.41] + FIRSTS[14:])
        self.assertEqual([round(seconds, 2) for seconds in new], FIRSTS[:6] + [0.78] + FIRSTS[7:13] + [0.85] + FIRSTS[14:])
        self.assertEqual([percentile(old, 50), percentile(old, 95), round(max(old), 2), old_attempts], [0.35, 2.40, 3.41, 21])
        self.assertEqual([percentile(new, 50), round(percentile(new, 95), 2), round(max(new), 2), new_attempts], [0.35, 0.78, 0.85, 22])
        self.assertEqual(sum(1 for one, other in zip(new, old) if one == other), 18, "eighteen calls are not touched")
        self.assertTrue(all(one <= other for one, other in zip(new, old)), "no call waits longer with the rule")
        self.assertAlmostEqual(sum(old) - sum(new), 4.18)

    def test_every_reply_is_what_the_events_of_the_call_give(self):
        for first, second in CALLS + [(0.60, 0.50), (5.20, 6.00), (0.44, 0.31), (1.0, 0.0)]:
            for delay in (0.0, 0.2, 0.44, 0.6, 1.0, 3.0, 10.0):
                self.assertAlmostEqual(waited(first, second, delay), reply_another_way(first, second, delay), msg=(first, second, delay))

    def test_inputs_are_not_modified_and_every_call_returns_a_new_list(self):
        before = copy.deepcopy(CALLS)
        one = replies(CALLS, waited, DELAY)[0]
        two = replies(CALLS, waited, DELAY)[0]
        replies(CALLS, waited_shipped, TIMEOUT)
        self.assertEqual(CALLS, before)
        self.assertEqual(one, two)
        self.assertIsNot(one, two)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its work replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def work(first, second, delay):")
        end = starter.index("def total_work(calls, delay):")
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def version(self, last_line, reply="waited(first, second, delay)"):
        return f"def work(first, second, delay):\n    if first <= delay:\n        return first\n    reply = {reply}\n    return {last_line}"

    FIRST = "NOT OK: call 7 is answered after 0.78 seconds by the second attempt, which ran for 0.34; the first one is stopped there, so the call costs 1.12 replica seconds; got "
    SECOND = "NOT OK: a first attempt that answers after 0.60 seconds wins; the second one was sent after 0.44 and is stopped 0.16 later, so the call costs 0.76; got "
    THIRD = "NOT OK: a call that is answered before the delay has one attempt, and costs its 0.31 seconds; got "

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), self.FIRST + "2.74\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_stops_only_the_first_attempt(self):
        self.assertEqual(self.first_line_of(self.version("reply + second")), self.SECOND + "1.10", "call 7 comes out right, since its second attempt ran to its end anyway")

    def test_starter_check_catches_a_version_that_stops_only_the_second_attempt(self):
        self.assertEqual(self.first_line_of(self.version("first + (reply - delay)")), self.FIRST + "2.74")

    def test_starter_check_catches_a_version_that_counts_the_second_attempt_from_the_start(self):
        self.assertEqual(self.first_line_of(self.version("reply + reply")), self.FIRST + "1.56")

    def test_starter_check_catches_a_version_that_takes_the_later_answer(self):
        self.assertEqual(self.first_line_of(self.version("reply + (reply - delay)", reply="max(first, delay + second)")), self.FIRST + "4.36")

    def test_starter_check_catches_a_version_that_forgets_the_call_with_one_attempt(self):
        always = "def work(first, second, delay):\n    reply = waited(first, second, delay)\n    return reply + (reply - delay)"
        self.assertEqual(self.first_line_of(always), self.THIRD + "0.18", "a second attempt that was never sent would be counted, for less than nothing")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def work(first, second, delay):
    if first <= delay:
        return first
    if first < delay + second:
        return first + first - delay
    return delay + second + second'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_stops_both_attempts_at_the_moment_of_the_reply(self):
        work, total_work = practice_answer.work, practice_answer.total_work
        self.assertEqual([practice_answer.CALLS, practice_answer.DELAY], [CALLS, DELAY], "the practice has the twenty calls of the worked example, and its delay")
        self.assertAlmostEqual(work(2.40, 0.34, DELAY), 1.12)
        self.assertAlmostEqual(work(5.20, 0.41, DELAY), 1.26)
        self.assertAlmostEqual(work(0.60, 0.50, DELAY), 0.76)
        self.assertEqual(work(0.31, 0.36, DELAY), 0.31)
        self.assertEqual(work(0.44, 0.31, DELAY), 0.44, "an answer at the very moment of the delay: one attempt")
        self.assertAlmostEqual(work(2.40, 0.34, 0.0), 0.68, msg="both asked at once: each runs until the faster one answers")
        self.assertAlmostEqual(work(5.20, 6.00, DELAY), 5.20 + 4.76, msg="a second replica that is slow too runs until the first one answers")
        for first, second in CALLS + [(0.60, 0.50), (5.20, 6.00), (1.0, 0.0)]:
            for delay in (0.0, 0.2, 0.44, 0.6, 1.0, 3.0, 10.0):
                self.assertAlmostEqual(work(first, second, delay), work_another_way(first, second, delay), msg=(first, second, delay))
                self.assertLessEqual(work(first, second, delay), first + second + 1e-12, "never more than both attempts in full")
        self.assertAlmostEqual(total_work(CALLS, DELAY), 8.69)
        self.assertAlmostEqual(total_work(CALLS, 100.0), sum(FIRSTS), msg="without a second attempt the calls cost their first attempts")
        self.assertEqual(total_work([], DELAY), 0.0)
        self.assertEqual(practice_answer.waited(2.40, 0.34, 0.0), 0.34)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def work(first, second, delay):"))
        self.assertEqual(segment(answer, "def total_work(calls, delay):"), segment(starter, "def total_work(calls, delay):"))
        self.assertEqual(segment(starter, "CALLS = [", "def waited("), segment(text, "CALLS = [", "def percentile("), "the practice has the twenty calls of the worked example")
        self.assertEqual(segment(starter, "def waited(first, second, delay):", "def work("), segment(text, "def waited(first, second, delay):", "def replies("), "and its waited, unchanged")
        self.assertIn("    if first <= delay:\n        return first\n    return first + second\n", starter, "as shipped both attempts run to their end")


def derive_trace():
    """Everything the animation shows, from the real functions: every call
    with its two attempts and its reply both ways, the delay, the median,
    the 95th percentile, the slowest reply and the attempts both ways, and
    the replica seconds of the practice variation."""
    delay = percentile(FIRSTS, SHARE)
    old, old_attempts = replies(CALLS, waited_shipped, TIMEOUT)
    new, new_attempts = replies(CALLS, waited, delay)
    full = 0.0
    for first, second in CALLS:
        full += first
        if first > delay:
            full += second

    def numbers(seconds, attempts):
        return {"median": round(percentile(seconds, 50), 2), "p95": round(percentile(seconds, 95), 2), "slowest": round(max(seconds), 2), "attempts": attempts}

    return {
        "timeout": TIMEOUT,
        "share": SHARE,
        "delay": delay,
        "calls": [{"first": first, "second": second, "secondSent": first > delay, "shipped": round(old[place], 2), "rule": round(new[place], 2)}
                  for place, (first, second) in enumerate(CALLS)],
        "slow": [place + 1 for place, (first, second) in enumerate(CALLS) if first > delay],
        "shipped": numbers(old, old_attempts),
        "rule": numbers(new, new_attempts),
        "practice": {"stopped": round(practice_answer.total_work(CALLS, delay), 2), "full": round(full, 2), "single": round(sum(FIRSTS), 2)},
    }


class AnimationFixtures(unittest.TestCase):
    def test_calls_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "calls.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"timeout": TIMEOUT, "share": SHARE, "calls": [list(call) for call in CALLS]})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
