"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every reply is compared with
one found another way, by walking the events of the call in the order of the
clock (lesson_support.py). The last pin the page's animation, its further
inputs and the limits of what it can draw. The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import decimal
import json
import math
import re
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


def derive_trace(data=None):
    """Everything the animation shows, from the real functions: every call
    with its two attempts and its reply both ways, the delay, the median,
    the 95th percentile, the slowest reply and the attempts both ways, and
    the replica seconds of the practice variation. Of the lesson's own
    calls, or of any input of the same fields, whose timeout, share and
    calls the real functions are given in place of the lesson's."""
    if data is None:
        timeout, share, calls = TIMEOUT, SHARE, CALLS
    else:
        timeout, share, calls = data["timeout"], data["share"], data["calls"]
    firsts = [first for first, second in calls]
    delay = percentile(firsts, share)
    old, old_attempts = replies(calls, waited_shipped, timeout)
    new, new_attempts = replies(calls, waited, delay)
    full = 0.0
    for first, second in calls:
        full += first
        if first > delay:
            full += second

    def numbers(seconds, attempts):
        return {"median": round(percentile(seconds, 50), 2), "p95": round(percentile(seconds, 95), 2), "slowest": round(max(seconds), 2), "attempts": attempts}

    return {
        "timeout": timeout,
        "share": share,
        "delay": delay,
        "calls": [{"first": first, "second": second, "secondSent": first > delay, "shipped": round(old[place], 2), "rule": round(new[place], 2)}
                  for place, (first, second) in enumerate(calls)],
        "slow": [place + 1 for place, (first, second) in enumerate(calls) if first > delay],
        "shipped": numbers(old, old_attempts),
        "rule": numbers(new, new_attempts),
        "practice": {"stopped": round(practice_answer.total_work(calls, delay), 2), "full": round(full, 2), "single": round(sum(firsts), 2)},
    }


# The limits of the figure (hedgedRequestsModel.js), mirrored in its order: the model refuses, with the first limit an
# input breaks, any calls whose steps it cannot tell truthfully or whose picture it cannot hold.
PREFIX = "these calls cannot be drawn truthfully: "
FIELDS = ["timeout", "share", "calls"]
COUNT = 20                # the title counts twenty calls
SLOW = 2                  # the captions follow two slow calls
CHAR, ASCENT, DESCENT = 6.3, 8.19, 2.31       # a character of the 10.5 px text, and how far it reaches above and below its baseline
GAP, MARK, DOTTED, RIGHT = 1, 2, 1, 872
X0, PER_SECOND, ROW_TOP, ROW_STEP, AXIS_Y, LEFT, CLOCK_END = 62, 150, 60, 12.4, 308, 28, 5.4
DURATION = {"intro": 4.4, "shipped": 4.6, "delay": 4.2, "hedge": 4.8, "tail": 4.4, "cost": 4.2, "practice": 4.4}
LIMITS = ["fields", "timeout", "share", "calls", "call", "slow", "answered", "dropped", "second", "order", "solid", "clock", "count", "mark-line", "marks"]
FURTHER_CAPTIONS = [
    [
        "20 calls, one line each, as long as the first attempt takes. 18 answer within 0.96 seconds; call 4 takes 2.85, and call 17 takes 5.05.",
        "As shipped, a call waits up to 3.50 seconds and then asks again. Call 4 waits its 2.85 in full; call 17 is dropped at 3.50 and answered at 4.24.",
        "The rule sets a delay where 90 in a hundred first attempts have answered: 0.96 seconds.",
        "A call without an answer by then asks a second replica, and takes the answer that comes first: call 4 after 1.57 seconds, call 17 after 1.70.",
        "The usual call is not touched: the median stays 0.72. The 95th percentile falls from 2.85 to 1.57, and the slowest reply from 4.24 to 1.70.",
        "The price is one attempt: 22 for the 20 calls, where the timeout made 21.",
        "Practice variation: stop the attempt that lost. The 20 calls then cost 17.67 replica seconds, not 22.30.",
    ],
    [
        "20 calls, one line each, as long as the first attempt takes. 18 answer within 0.58 seconds; call 11 takes 2.20, and call 12 takes 4.80.",
        "As shipped, a call waits up to 2.50 seconds and then asks again. Call 11 waits its 2.20 in full; call 12 is dropped at 2.50 and answered at 2.97.",
        "The rule sets a delay where 90 in a hundred first attempts have answered: 0.58 seconds.",
        "A call without an answer by then asks a second replica, and takes the answer that comes first: call 11 after 0.91 seconds, call 12 after 1.05.",
        "The usual call is not touched: the median stays 0.39. The 95th percentile falls from 2.20 to 0.91, and the slowest reply from 2.97 to 1.05.",
        "The price is one attempt: 22 for the 20 calls, where the timeout made 21.",
        "Practice variation: stop the attempt that lost. The 20 calls then cost 9.79 replica seconds, not 14.83.",
    ],
]


def keyed(value, keys):
    """A mapping of exactly these keys, as JSON reads an object."""
    return isinstance(value, dict) and len(value) == len(keys) and all(key in value for key in keys)


def is_number(value):
    """A finite number, as JavaScript reads it from JSON: a bool is no number, and a whole number too large for a double
    is Infinity, which is not finite."""
    if not isinstance(value, (int, float)) or isinstance(value, bool):
        return False
    try:
        return math.isfinite(float(value))
    except OverflowError:
        return False


def js_fixed(value, digits):
    """A number as JavaScript's toFixed writes it, for the finite numbers under 1e21 that the figure writes: rounded half
    away from zero on its exact value, and minus zero with no sign."""
    text = f"{decimal.Decimal(value).quantize(decimal.Decimal(1).scaleb(-digits), rounding=decimal.ROUND_HALF_UP):f}"
    return text[1:] if text.startswith("-") and decimal.Decimal(text) == 0 else text


def writes(value, places):
    """The number is exactly what its text with so many decimals says, as Number(value.toFixed(places)) === value."""
    return float(js_fixed(value, places)) == value


def two(value):
    """Seconds as the figure writes them, with two decimals."""
    return js_fixed(value, 2)


def hundredths(seconds):
    """Seconds written with two decimals, as whole hundredths, rounded as Math.round rounds."""
    return math.floor(seconds * 100 + 0.5)


def is_call(call):
    """A pair of seconds, each above 0 and written with two decimals, the first at most where the clock ends."""
    return isinstance(call, list) and len(call) == 2 and all(is_number(seconds) and writes(seconds, 2) and seconds > 0 for seconds in call) and call[0] <= CLOCK_END


def x_of(seconds):
    return X0 + seconds * PER_SECOND


def row_y(place):
    return ROW_TOP + place * ROW_STEP


def captions_of(trace):
    """The figure's seven captions of a trace, with the seconds each is on show, as buildTimeline writes them."""
    calls, shipped, rule, practice = trace["calls"], trace["shipped"], trace["rule"], trace["practice"]
    usual = sum(1 for call in calls if not call["secondSent"])
    one, other = ({"number": number, **calls[number - 1]} for number in trace["slow"])
    texts = [
        ("intro", f"{len(calls)} calls, one line each, as long as the first attempt takes. {usual} answer within {two(trace['delay'])} seconds; "
                  f"call {one['number']} takes {two(one['first'])}, and call {other['number']} takes {two(other['first'])}."),
        ("shipped", f"As shipped, a call waits up to {two(trace['timeout'])} seconds and then asks again. Call {one['number']} waits its {two(one['shipped'])} in full; "
                    f"call {other['number']} is dropped at {two(trace['timeout'])} and answered at {two(other['shipped'])}."),
        ("delay", f"The rule sets a delay where {int(trace['share'])} in a hundred first attempts have answered: {two(trace['delay'])} seconds."),
        ("hedge", f"A call without an answer by then asks a second replica, and takes the answer that comes first: call {one['number']} after {two(one['rule'])} seconds, "
                  f"call {other['number']} after {two(other['rule'])}."),
        ("tail", f"The usual call is not touched: the median stays {two(rule['median'])}. The 95th percentile falls from {two(shipped['p95'])} to {two(rule['p95'])}, "
                 f"and the slowest reply from {two(shipped['slowest'])} to {two(rule['slowest'])}."),
        ("cost", f"The price is one attempt: {rule['attempts']} for the {len(calls)} calls, where the timeout made {shipped['attempts']}."),
        ("practice", f"Practice variation: stop the attempt that lost. The {len(calls)} calls then cost {two(practice['stopped'])} replica seconds, not {two(practice['full'])}."),
    ]
    return [(kind, DURATION[kind], text) for kind, text in texts]


def foot_lines(trace):
    """The five lines at the foot of the finished picture, as drawScene writes them."""
    shipped, rule, practice = trace["shipped"], trace["rule"], trace["practice"]
    return [f"as shipped, a timeout of {two(trace['timeout'])}: median {two(shipped['median'])}, p95 {two(shipped['p95'])}, slowest {two(shipped['slowest'])}, {shipped['attempts']} attempts",
            f"with the rule, a delay of {two(trace['delay'])}: median {two(rule['median'])}, p95 {two(rule['p95'])}, slowest {two(rule['slowest'])}, {rule['attempts']} attempts",
            f"the median stays {two(rule['median'])}; the 95th percentile falls from {two(shipped['p95'])} to {two(rule['p95'])}, the slowest reply from {two(shipped['slowest'])} to {two(rule['slowest'])}",
            f"the price: {rule['attempts'] - shipped['attempts']} attempt more, {rule['attempts']} where the timeout made {shipped['attempts']}",
            f"practice: with the losing attempt stopped, {two(practice['stopped'])} replica seconds, not {two(practice['full'])}"]


def text_box(text, x, y, align="left"):
    """The box of a text of 10.5 px, measured as the audits measure text."""
    width = len(text) * CHAR
    left = x - width / 2 if align == "center" else (x - width if align == "right" else x)
    return {"left": left, "right": left + width, "top": y - ASCENT, "bottom": y + DESCENT}


def apart(one, other):
    """How far apart two boxes stand: less than 0 when they overlap."""
    return max(other["left"] - one["right"], one["left"] - other["right"], other["top"] - one["bottom"], one["top"] - other["bottom"])


def picture_of(trace):
    """The labels and the marks whose places the calls decide, where the drawing puts them: the labels of the timeout and
    of the delay, and the count of the sweep where it rests at the delay; the reply of each slow call, as shipped and
    with the rule; and the dotted lines of the timeout and of the delay."""
    calls, timeout, delay = trace["calls"], trace["timeout"], trace["delay"]
    count = f"{sum(1 for call in calls if call['first'] <= delay)} of {len(calls)} answered"
    labels = {"timeout": text_box(f"timeout {two(timeout)}", x_of(timeout) + 6, ROW_TOP - 12), "delay": text_box(f"delay {two(delay)}", x_of(delay) + 6, ROW_TOP - 12),
              "count": text_box(count, x_of(delay) + 6, ROW_TOP - 12)}
    marks = [{"number": number, "left": x_of(seconds), "right": x_of(seconds) + MARK, "top": row_y(number - 1) - 5, "bottom": row_y(number - 1) + 7}
             for number in trace["slow"] for seconds in (calls[number - 1]["shipped"], calls[number - 1]["rule"])]
    lines = [{"left": x_of(seconds), "right": x_of(seconds) + DOTTED, "top": ROW_TOP - 8, "bottom": AXIS_Y} for seconds in (timeout, delay)]
    return labels, marks, lines


def clash_of(trace):
    """The key of the first clash of the picture, in the model's order, or None."""
    labels, marks, lines = picture_of(trace)
    if apart(labels["count"], labels["timeout"]) < GAP:
        return "count"
    if any(apart(mark, line) < GAP for mark in marks for line in lines):
        return "mark-line"
    if any(apart(one, other) < GAP for place, one in enumerate(marks) for other in marks[place + 1:]):
        return "marks"
    return None


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, FIELDS):
        return "fields"
    timeout, share, calls = (data[name] for name in FIELDS)
    if not (is_number(timeout) and writes(timeout, 2) and timeout > 0 and text_box(f"timeout {js_fixed(timeout, 2)}", x_of(timeout) + 6, ROW_TOP - 12)["right"] <= RIGHT):
        return "timeout"
    if not (is_number(share) and float(share).is_integer() and 1 <= share <= 99):
        return "share"
    if not (isinstance(calls, list) and len(calls) == COUNT):
        return "calls"
    if not all(is_call(call) for call in calls):
        return "call"
    trace = derive_trace(data)
    rows, slow = trace["calls"], trace["slow"]
    if len(slow) != SLOW:
        return "slow"
    if (len(rows) - len(slow)) * 100 != share * len(rows):
        return "answered"
    one, other = ({"number": number, **rows[number - 1]} for number in slow)
    t, d = hundredths(timeout), hundredths(trace["delay"])
    if not hundredths(one["first"]) <= t < hundredths(other["first"]):
        return "dropped"
    if not all(d + hundredths(call["second"]) < hundredths(call["first"]) for call in (one, other)):
        return "second"
    if not hundredths(one["rule"]) <= hundredths(other["rule"]):
        return "order"
    if not hundredths(other["rule"]) <= t:
        return "solid"
    if not t + hundredths(other["second"]) <= hundredths(CLOCK_END):
        return "clock"
    return clash_of(trace)


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


GONE = "@gone@"
# Inputs at the edges of the limits: the same list, under the same names, as the node suite's. Each is the lesson's
# calls, the index shard's or the voice notes' with changes, a path and a value each (GONE takes the name away), or a
# whole input. Each is drawn (key None), or refused at the first limit it breaks.
LIMIT_CASES = json.loads(r"""[
  {"name": "an input without its timeout", "base": "lesson", "changes": [[["timeout"], "@gone@"]], "key": "fields"},
  {"name": "an input without its share", "base": "lesson", "changes": [[["share"], "@gone@"]], "key": "fields"},
  {"name": "an input without its calls", "base": "lesson", "changes": [[["calls"], "@gone@"]], "key": "fields"},
  {"name": "an input with a further field", "base": "lesson", "changes": [[["seed"], 1]], "key": "fields"},
  {"name": "an input with a delay in place of its share", "base": "lesson", "changes": [[["share"], "@gone@"], [["delay"], 0.44]], "key": "fields"},
  {"name": "an input that is a list", "base": null, "input": [], "key": "fields"},
  {"name": "an input that is null", "base": null, "input": null, "key": "fields"},
  {"name": "an input that is a number", "base": null, "input": 3.0, "key": "fields"},
  {"name": "an input that is text", "base": null, "input": "calls", "key": "fields"},
  {"name": "an input without its share and with a timeout of text, refused at the fields first", "base": "lesson", "changes": [[["share"], "@gone@"], [["timeout"], "3.00"]], "key": "fields"},
  {"name": "a timeout of 3.005", "base": "lesson", "changes": [[["timeout"], 3.005]], "key": "timeout"},
  {"name": "a timeout of the double after 3.0", "base": "lesson", "changes": [[["timeout"], 3.0000000000000004]], "key": "timeout"},
  {"name": "a timeout of text", "base": "lesson", "changes": [[["timeout"], "3.00"]], "key": "timeout"},
  {"name": "a timeout of true", "base": "lesson", "changes": [[["timeout"], true]], "key": "timeout"},
  {"name": "a timeout of null", "base": "lesson", "changes": [[["timeout"], null]], "key": "timeout"},
  {"name": "a timeout too large for a double", "base": "lesson", "changes": [[["timeout"], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "timeout"},
  {"name": "a timeout of 0", "base": "lesson", "changes": [[["timeout"], 0]], "key": "timeout"},
  {"name": "a timeout of minus zero", "base": "lesson", "changes": [[["timeout"], -0.0]], "key": "timeout"},
  {"name": "a timeout of -3.0", "base": "lesson", "changes": [[["timeout"], -3.0]], "key": "timeout"},
  {"name": "a timeout of 4.86, whose label would end past 872 px", "base": "lesson", "changes": [[["timeout"], 4.86]], "key": "timeout"},
  {"name": "a timeout of 10.5", "base": "lesson", "changes": [[["timeout"], 10.5]], "key": "timeout"},
  {"name": "a timeout of 4.85, whose label ends at 871.1 px", "base": "lesson", "changes": [[["timeout"], 4.85]], "key": null},
  {"name": "a timeout of 3, a whole number", "base": "lesson", "changes": [[["timeout"], 3]], "key": null},
  {"name": "a timeout of 4.86 and a share of 0, refused at the timeout first", "base": "lesson", "changes": [[["timeout"], 4.86], [["share"], 0]], "key": "timeout"},
  {"name": "a share of 0", "base": "lesson", "changes": [[["share"], 0]], "key": "share"},
  {"name": "a share of 100", "base": "lesson", "changes": [[["share"], 100]], "key": "share"},
  {"name": "a share of 90.5", "base": "lesson", "changes": [[["share"], 90.5]], "key": "share"},
  {"name": "a share of text", "base": "lesson", "changes": [[["share"], "90"]], "key": "share"},
  {"name": "a share of true", "base": "lesson", "changes": [[["share"], true]], "key": "share"},
  {"name": "a share of null", "base": "lesson", "changes": [[["share"], null]], "key": "share"},
  {"name": "a share too large for a double", "base": "lesson", "changes": [[["share"], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "share"},
  {"name": "a share of -90", "base": "lesson", "changes": [[["share"], -90]], "key": "share"},
  {"name": "a share of 90.0, written with a decimal", "base": "lesson", "changes": [[["share"], 90.0]], "key": null},
  {"name": "a share of 1, whose delay is the quickest call, with nineteen slow", "base": "lesson", "changes": [[["share"], 1]], "key": "slow"},
  {"name": "a share of 99, whose delay is the slowest call, with none slow", "base": "lesson", "changes": [[["share"], 99]], "key": "slow"},
  {"name": "a share of 85, whose delay leaves three calls slow", "base": "lesson", "changes": [[["share"], 85]], "key": "slow"},
  {"name": "a share of 91, whose delay leaves one call slow", "base": "lesson", "changes": [[["share"], 91]], "key": "slow"},
  {"name": "a share of 86, which sets the same delay", "base": "lesson", "changes": [[["share"], 86]], "key": "answered"},
  {"name": "a share of 89, which sets the same delay", "base": "lesson", "changes": [[["share"], 89]], "key": "answered"},
  {"name": "a share of 0 and nineteen calls, refused at the share first", "base": "lesson", "changes": [[["share"], 0], [["calls"], [[0.31, 0.36], [0.42, 0.29], [0.28, 0.33], [0.35, 0.41], [0.39, 0.3], [0.33, 0.38], [2.4, 0.34], [0.3, 0.35], [0.44, 0.31], [0.37, 0.4], [0.29, 0.32], [0.36, 0.37], [0.41, 0.28], [5.2, 0.41], [0.32, 0.36], [0.38, 0.3], [0.34, 0.43], [0.27, 0.35], [0.4, 0.33]]]], "key": "share"},
  {"name": "calls that are a record", "base": "lesson", "changes": [[["calls"], {"1": [0.31, 0.36]}]], "key": "calls"},
  {"name": "calls that are null", "base": "lesson", "changes": [[["calls"], null]], "key": "calls"},
  {"name": "calls that are text", "base": "lesson", "changes": [[["calls"], "0.31 0.36"]], "key": "calls"},
  {"name": "nineteen calls", "base": "lesson", "changes": [[["calls"], [[0.31, 0.36], [0.42, 0.29], [0.28, 0.33], [0.35, 0.41], [0.39, 0.3], [0.33, 0.38], [2.4, 0.34], [0.3, 0.35], [0.44, 0.31], [0.37, 0.4], [0.29, 0.32], [0.36, 0.37], [0.41, 0.28], [5.2, 0.41], [0.32, 0.36], [0.38, 0.3], [0.34, 0.43], [0.27, 0.35], [0.4, 0.33]]]], "key": "calls"},
  {"name": "twenty-one calls", "base": "lesson", "changes": [[["calls"], [[0.31, 0.36], [0.42, 0.29], [0.28, 0.33], [0.35, 0.41], [0.39, 0.3], [0.33, 0.38], [2.4, 0.34], [0.3, 0.35], [0.44, 0.31], [0.37, 0.4], [0.29, 0.32], [0.36, 0.37], [0.41, 0.28], [5.2, 0.41], [0.32, 0.36], [0.38, 0.3], [0.34, 0.43], [0.27, 0.35], [0.4, 0.33], [0.35, 0.31], [0.33, 0.35]]]], "key": "calls"},
  {"name": "no calls", "base": "lesson", "changes": [[["calls"], []]], "key": "calls"},
  {"name": "one call", "base": "lesson", "changes": [[["calls"], [[0.31, 0.36]]]], "key": "calls"},
  {"name": "nineteen calls, one of them null, refused at the count first", "base": "lesson", "changes": [[["calls"], [[0.31, 0.36], [0.42, 0.29], [0.28, 0.33], [0.35, 0.41], [0.39, 0.3], [0.33, 0.38], [2.4, 0.34], [0.3, 0.35], [0.44, 0.31], [0.37, 0.4], [0.29, 0.32], [0.36, 0.37], [0.41, 0.28], [5.2, 0.41], [0.32, 0.36], [0.38, 0.3], [0.34, 0.43], [0.27, 0.35], null]]], "key": "calls"},
  {"name": "a call of one number", "base": "lesson", "changes": [[["calls", 2], [0.28]]], "key": "call"},
  {"name": "a call of three numbers", "base": "lesson", "changes": [[["calls", 2], [0.28, 0.33, 0.3]]], "key": "call"},
  {"name": "a call that is a number", "base": "lesson", "changes": [[["calls", 2], 0.28]], "key": "call"},
  {"name": "a call that is null", "base": "lesson", "changes": [[["calls", 2], null]], "key": "call"},
  {"name": "a call that is a record", "base": "lesson", "changes": [[["calls", 2], {"first": 0.28, "second": 0.33}]], "key": "call"},
  {"name": "a first attempt of 0.285", "base": "lesson", "changes": [[["calls", 2, 0], 0.285]], "key": "call"},
  {"name": "a second attempt of 0.335", "base": "lesson", "changes": [[["calls", 2, 1], 0.335]], "key": "call"},
  {"name": "a first attempt of the double after 0.28", "base": "lesson", "changes": [[["calls", 2, 0], 0.2800000000000001]], "key": "call"},
  {"name": "a first attempt of 0", "base": "lesson", "changes": [[["calls", 2, 0], 0]], "key": "call"},
  {"name": "a second attempt of 0", "base": "lesson", "changes": [[["calls", 2, 1], 0]], "key": "call"},
  {"name": "a first attempt of -0.28", "base": "lesson", "changes": [[["calls", 2, 0], -0.28]], "key": "call"},
  {"name": "a first attempt of text", "base": "lesson", "changes": [[["calls", 2, 0], "0.28"]], "key": "call"},
  {"name": "a second attempt of true", "base": "lesson", "changes": [[["calls", 2, 1], true]], "key": "call"},
  {"name": "a first attempt too long for a double", "base": "lesson", "changes": [[["calls", 2, 0], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "call"},
  {"name": "a second attempt too long for a double", "base": "lesson", "changes": [[["calls", 2, 1], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "call"},
  {"name": "a first attempt of 5.41 for call 14, past the end of the clock", "base": "lesson", "changes": [[["calls", 13, 0], 5.41]], "key": "call"},
  {"name": "a first attempt of 5.40 for call 14, where the clock ends", "base": "lesson", "changes": [[["calls", 13, 0], 5.4]], "key": null},
  {"name": "a second attempt of 9.99 for call 1, which is never sent", "base": "lesson", "changes": [[["calls", 0, 1], 9.99]], "key": null},
  {"name": "a first attempt of 0.01 for call 1", "base": "lesson", "changes": [[["calls", 0, 0], 0.01]], "key": null},
  {"name": "a call of one number and another of text, refused at the earlier", "base": "lesson", "changes": [[["calls", 2], [0.28]], [["calls", 0, 0], "0.31"]], "key": "call"},
  {"name": "a call of one number in twenty-one calls, refused at the count first", "base": "lesson", "changes": [[["calls"], [[0.31, 0.36], [0.42, 0.29], [0.28], [0.35, 0.41], [0.39, 0.3], [0.33, 0.38], [2.4, 0.34], [0.3, 0.35], [0.44, 0.31], [0.37, 0.4], [0.29, 0.32], [0.36, 0.37], [0.41, 0.28], [5.2, 0.41], [0.32, 0.36], [0.38, 0.3], [0.34, 0.43], [0.27, 0.35], [0.4, 0.33], [0.35, 0.31], [0.33, 0.35]]]], "key": "calls"},
  {"name": "call 7 at 0.44, as long as call 9, with one call slow", "base": "lesson", "changes": [[["calls", 6, 0], 0.44]], "key": "slow"},
  {"name": "calls 7 and 14 at 0.44, with none slow", "base": "lesson", "changes": [[["calls", 6, 0], 0.44], [["calls", 13, 0], 0.44]], "key": "slow"},
  {"name": "twenty calls that each take 0.40", "base": null, "input": {"timeout": 3.0, "share": 90, "calls": [[0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3]]}, "key": "slow"},
  {"name": "call 7 at 0.44 and a share of 86, refused at the slow calls first", "base": "lesson", "changes": [[["calls", 6, 0], 0.44], [["share"], 86]], "key": "slow"},
  {"name": "a share of 86 and a timeout of 2.00, refused at the share of the answered first", "base": "lesson", "changes": [[["share"], 86], [["timeout"], 2.0]], "key": "answered"},
  {"name": "a timeout of 2.39, below call 7", "base": "lesson", "changes": [[["timeout"], 2.39]], "key": "dropped"},
  {"name": "a timeout of 2.00, below both slow calls", "base": "lesson", "changes": [[["timeout"], 2.0]], "key": "dropped"},
  {"name": "a timeout of 0.01", "base": "lesson", "changes": [[["timeout"], 0.01]], "key": "dropped"},
  {"name": "the lesson's calls in the reverse order, call 7 the one beyond the timeout", "base": "lesson", "changes": [[["calls"], [[0.35, 0.31], [0.4, 0.33], [0.27, 0.35], [0.34, 0.43], [0.38, 0.3], [0.32, 0.36], [5.2, 0.41], [0.41, 0.28], [0.36, 0.37], [0.29, 0.32], [0.37, 0.4], [0.44, 0.31], [0.3, 0.35], [2.4, 0.34], [0.33, 0.38], [0.39, 0.3], [0.35, 0.41], [0.28, 0.33], [0.42, 0.29], [0.31, 0.36]]]], "key": "dropped"},
  {"name": "the index shard's calls in the reverse order", "base": "shard", "changes": [[["calls"], [[0.85, 0.62], [0.63, 0.69], [0.72, 0.65], [5.05, 0.74], [0.91, 0.71], [0.55, 0.68], [0.79, 0.6], [0.67, 0.75], [0.96, 0.63], [0.61, 0.72], [0.88, 0.67], [0.74, 0.59], [0.52, 0.7], [0.83, 0.64], [0.69, 0.73], [0.77, 0.69], [2.85, 0.61], [0.58, 0.62], [0.71, 0.66], [0.64, 0.58]]]], "key": "dropped"},
  {"name": "calls 7 and 14 swapped", "base": "lesson", "changes": [[["calls"], [[0.31, 0.36], [0.42, 0.29], [0.28, 0.33], [0.35, 0.41], [0.39, 0.3], [0.33, 0.38], [5.2, 0.41], [0.3, 0.35], [0.44, 0.31], [0.37, 0.4], [0.29, 0.32], [0.36, 0.37], [0.41, 0.28], [2.4, 0.34], [0.32, 0.36], [0.38, 0.3], [0.34, 0.43], [0.27, 0.35], [0.4, 0.33], [0.35, 0.31]]]], "key": "dropped"},
  {"name": "a timeout of 4.80 for the voice notes, as long as call 12, with both slow calls within it", "base": "notes", "changes": [[["timeout"], 4.8]], "key": "dropped"},
  {"name": "a timeout of 4.79 for the voice notes, 0.01 below call 12", "base": "notes", "changes": [[["timeout"], 4.79]], "key": null},
  {"name": "a timeout of 2.39 and a second attempt of 1.96 for call 7, refused at the timeout's calls first", "base": "lesson", "changes": [[["timeout"], 2.39], [["calls", 6, 1], 1.96]], "key": "dropped"},
  {"name": "a second attempt of 1.96 for call 7, answering at 2.40 with its first", "base": "lesson", "changes": [[["calls", 6, 1], 1.96]], "key": "second"},
  {"name": "a second attempt of 4.76 for call 14, answering at 5.20 with its first", "base": "lesson", "changes": [[["calls", 13, 1], 4.76]], "key": "second"},
  {"name": "a second attempt of 4.22 for call 12 of the voice notes, answering at 4.80 with its first", "base": "notes", "changes": [[["calls", 11, 1], 4.22]], "key": "second"},
  {"name": "a second attempt of 4.21 for call 12 of the voice notes, answering at 4.79, after the timeout", "base": "notes", "changes": [[["calls", 11, 1], 4.21]], "key": "solid"},
  {"name": "a second attempt of 1.89 for call 4 of the index shard, refused at the second attempt before the order", "base": "shard", "changes": [[["calls", 3, 1], 1.89]], "key": "second"},
  {"name": "second attempts of 1.89 for calls 4 and 17 of the index shard, call 4 answering with its first", "base": "shard", "changes": [[["calls", 3, 1], 1.89], [["calls", 16, 1], 1.89]], "key": "second"},
  {"name": "second attempts of 1.88 for calls 4 and 17 of the index shard, call 4 answering 0.01 before its first", "base": "shard", "changes": [[["calls", 3, 1], 1.88], [["calls", 16, 1], 1.88]], "key": "marks"},
  {"name": "second attempts of 1.87 for calls 4 and 17 of the index shard, call 4 answering 0.02 before its first", "base": "shard", "changes": [[["calls", 3, 1], 1.87], [["calls", 16, 1], 1.87]], "key": null},
  {"name": "a second attempt of 0.42 for call 7, answering after call 14", "base": "lesson", "changes": [[["calls", 6, 1], 0.42]], "key": "order"},
  {"name": "a second attempt of 0.41 for call 7, answering with call 14", "base": "lesson", "changes": [[["calls", 6, 1], 0.41]], "key": null},
  {"name": "a second attempt of 0.48 for call 11 of the voice notes, answering after call 12", "base": "notes", "changes": [[["calls", 10, 1], 0.48]], "key": "order"},
  {"name": "a second attempt of 0.47 for call 11 of the voice notes, answering with call 12 on the next line", "base": "notes", "changes": [[["calls", 10, 1], 0.47]], "key": "marks"},
  {"name": "a second attempt of 0.46 for call 11 of the voice notes, answering 0.01 before call 12 on the next line", "base": "notes", "changes": [[["calls", 10, 1], 0.46]], "key": "marks"},
  {"name": "a second attempt of 0.45 for call 11 of the voice notes, answering 0.02 before call 12 on the next line", "base": "notes", "changes": [[["calls", 10, 1], 0.45]], "key": null},
  {"name": "a second attempt of 2.57 for call 14, answering at 3.01, after the timeout and off the clock as shipped, refused at the timeout first", "base": "lesson", "changes": [[["calls", 13, 1], 2.57]], "key": "solid"},
  {"name": "a timeout of 2.90 and a second attempt of 2.47 for call 14, answering at 2.91", "base": "lesson", "changes": [[["timeout"], 2.9], [["calls", 13, 1], 2.47]], "key": "solid"},
  {"name": "a timeout of 2.90 and a second attempt of 2.46 for call 14, answering at the timeout", "base": "lesson", "changes": [[["timeout"], 2.9], [["calls", 13, 1], 2.46]], "key": "mark-line"},
  {"name": "a timeout of 2.90 and a second attempt of 2.45 for call 14, answering 0.01 before the timeout", "base": "lesson", "changes": [[["timeout"], 2.9], [["calls", 13, 1], 2.45]], "key": "mark-line"},
  {"name": "a timeout of 2.90 and a second attempt of 2.44 for call 14, answering 0.02 before the timeout", "base": "lesson", "changes": [[["timeout"], 2.9], [["calls", 13, 1], 2.44]], "key": null},
  {"name": "a second attempt of 2.40 for call 14, answered as shipped at 5.40, where the clock ends", "base": "lesson", "changes": [[["calls", 13, 1], 2.4]], "key": null},
  {"name": "a second attempt of 2.41 for call 14, answered as shipped at 5.41", "base": "lesson", "changes": [[["calls", 13, 1], 2.41]], "key": "clock"},
  {"name": "a timeout of 4.85 for the index shard, call 17 answered as shipped at 5.59", "base": "shard", "changes": [[["timeout"], 4.85]], "key": "clock"},
  {"name": "eighteen calls of 4.10 and a timeout of 4.80, call 9 answered off the clock, refused there before the count meets the label of the timeout", "base": null, "input": {"timeout": 4.8, "share": 90, "calls": [[4.1, 0.3], [4.1, 0.3], [4.5, 0.3], [4.1, 0.3], [4.1, 0.3], [4.1, 0.3], [4.1, 0.3], [4.1, 0.3], [5.3, 0.65], [4.1, 0.3], [4.1, 0.3], [4.1, 0.3], [4.1, 0.3], [4.1, 0.3], [4.1, 0.3], [4.1, 0.3], [4.1, 0.3], [4.1, 0.3], [4.1, 0.3], [4.1, 0.3]]}, "key": "clock"},
  {"name": "call 7 at 1.00 and a timeout of 1.16, whose label the count comes within 0.9 px of", "base": "lesson", "changes": [[["calls", 6, 0], 1.0], [["timeout"], 1.16]], "key": "count"},
  {"name": "call 7 at 1.00 and a timeout of 1.17, whose label stands 2.4 px clear of the count", "base": "lesson", "changes": [[["calls", 6, 0], 1.0], [["timeout"], 1.17]], "key": null},
  {"name": "call 7 at 1.16 and a timeout of 1.16, refused at the count before the reply on the dotted line", "base": "lesson", "changes": [[["calls", 6, 0], 1.16], [["timeout"], 1.16]], "key": "count"},
  {"name": "a timeout of 2.40, on which call 7 is answered as shipped", "base": "lesson", "changes": [[["timeout"], 2.4]], "key": "mark-line"},
  {"name": "a timeout of 2.41, 0.01 after call 7 is answered as shipped", "base": "lesson", "changes": [[["timeout"], 2.41]], "key": "mark-line"},
  {"name": "a timeout of 2.42, 0.02 after call 7 is answered as shipped", "base": "lesson", "changes": [[["timeout"], 2.42]], "key": null},
  {"name": "a second attempt of 0.01 for call 7, answering 0.01 after the delay", "base": "lesson", "changes": [[["calls", 6, 1], 0.01]], "key": "mark-line"},
  {"name": "a second attempt of 0.02 for call 7, answering 0.02 after the delay", "base": "lesson", "changes": [[["calls", 6, 1], 0.02]], "key": null},
  {"name": "second attempts of 0.01 for calls 7 and 14", "base": "lesson", "changes": [[["calls", 6, 1], 0.01], [["calls", 13, 1], 0.01]], "key": "mark-line"},
  {"name": "second attempts of 0.02 for calls 7 and 14, call 14 answered as shipped 0.02 after the timeout", "base": "lesson", "changes": [[["calls", 6, 1], 0.02], [["calls", 13, 1], 0.02]], "key": null},
  {"name": "a timeout of 2.40 and second attempts of 1.95 for calls 7 and 14, refused at the dotted line before the replies of call 7 meet", "base": "lesson", "changes": [[["timeout"], 2.4], [["calls", 6, 1], 1.95], [["calls", 13, 1], 1.95]], "key": "mark-line"},
  {"name": "the slow calls 7 and 8, on neighboring lines", "base": "lesson", "changes": [[["calls", 7], [5.2, 0.41]], [["calls", 13], [0.3, 0.35]]], "key": null},
  {"name": "the slow calls 7 and 8, answered together with the rule on neighboring lines", "base": "lesson", "changes": [[["calls", 7], [5.2, 0.41]], [["calls", 13], [0.3, 0.35]], [["calls", 7, 1], 0.34]], "key": "marks"},
  {"name": "the slow calls 7 and 8, call 8 answered 0.01 after call 7 with the rule", "base": "lesson", "changes": [[["calls", 7], [5.2, 0.41]], [["calls", 13], [0.3, 0.35]], [["calls", 7, 1], 0.35]], "key": "marks"},
  {"name": "the slow calls 7 and 8, call 8 answered 0.02 after call 7 with the rule", "base": "lesson", "changes": [[["calls", 7], [5.2, 0.41]], [["calls", 13], [0.3, 0.35]], [["calls", 7, 1], 0.36]], "key": null},
  {"name": "a second attempt of 1.60 for call 12 of the voice notes, answering 0.02 before call 11 as shipped, on the line above", "base": "notes", "changes": [[["calls", 11, 1], 1.6]], "key": null},
  {"name": "a second attempt of 1.61 for call 12 of the voice notes, answering 0.01 before call 11 as shipped", "base": "notes", "changes": [[["calls", 11, 1], 1.61]], "key": "marks"},
  {"name": "a second attempt of 1.62 for call 12 of the voice notes, answering with call 11 as shipped", "base": "notes", "changes": [[["calls", 11, 1], 1.62]], "key": "marks"},
  {"name": "a second attempt of 1.63 for call 12 of the voice notes, answering 0.01 after call 11 as shipped", "base": "notes", "changes": [[["calls", 11, 1], 1.63]], "key": "marks"},
  {"name": "a second attempt of 1.64 for call 12 of the voice notes, answering 0.02 after call 11 as shipped", "base": "notes", "changes": [[["calls", 11, 1], 1.64]], "key": null}
]""")


def input_of(case):
    """The input of an edge case: its base with its changes made, or its whole input."""
    if case["base"] is None:
        return copy.deepcopy(case["input"])
    lesson = json.loads((FIXTURES / "calls.json").read_text(encoding="utf-8"))
    shard, notes = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    data = copy.deepcopy({"lesson": lesson, "shard": shard, "notes": notes}[case["base"]])
    for path, value in case["changes"]:
        holder = data
        for part in path[:-1]:
            holder = holder[part]
        if value == GONE:
            del holder[path[-1]]
        else:
            holder[path[-1]] = copy.deepcopy(value)
    return data


def limit_cases():
    """Each edge input with its name and the limits it is refused at: the first it breaks, or none."""
    return [(case["name"], input_of(case), [case["key"]] if case["key"] else []) for case in LIMIT_CASES]


class AnimationFixtures(unittest.TestCase):
    def test_calls_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "calls.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"timeout": TIMEOUT, "share": SHARE, "calls": [list(call) for call in CALLS]})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


PUBLISHED_CAPTIONS = [
    "20 calls, one line each, as long as the first attempt takes. 18 answer within 0.44 seconds; call 7 takes 2.40, and call 14 takes 5.20.",
    "As shipped, a call waits up to 3.00 seconds and then asks again. Call 7 waits its 2.40 in full; call 14 is dropped at 3.00 and answered at 3.41.",
    "The rule sets a delay where 90 in a hundred first attempts have answered: 0.44 seconds.",
    "A call without an answer by then asks a second replica, and takes the answer that comes first: call 7 after 0.78 seconds, call 14 after 0.85.",
    "The usual call is not touched: the median stays 0.35. The 95th percentile falls from 2.40 to 0.78, and the slowest reply from 3.41 to 0.85.",
    "The price is one attempt: 22 for the 20 calls, where the timeout made 21.",
    "Practice variation: stop the attempt that lost. The 20 calls then cost 8.69 replica seconds, not 14.66.",
]

# The sweep of the count tests, the same in both suites: the lesson's twenty calls with every timeout from 0.01 to 4.90
# seconds in hundredths; with the first attempts of calls 7 and 14 each from 0.45 to 5.40 in steps of 0.15; with the
# second attempts of calls 7 and 14 each from 0.01 to 2.41 in steps of 0.08; with the two slow calls, of 2.40 and 5.20,
# at every pair of places in either order, the eighteen others keeping their order; and with every share from 1 to 99.
SWEEP_CALLS = [[0.31, 0.36], [0.42, 0.29], [0.28, 0.33], [0.35, 0.41], [0.39, 0.3], [0.33, 0.38], [2.4, 0.34], [0.3, 0.35], [0.44, 0.31], [0.37, 0.4],
               [0.29, 0.32], [0.36, 0.37], [0.41, 0.28], [5.2, 0.41], [0.32, 0.36], [0.38, 0.3], [0.34, 0.43], [0.27, 0.35], [0.4, 0.33], [0.35, 0.31]]
SWEEP_USUAL = [call for call in SWEEP_CALLS if call[0] < 1]


def sweep_input(timeout, share, calls):
    """A set of calls of the sweep: its timeout, its share and a copy of its calls."""
    return {"timeout": timeout, "share": share, "calls": [list(call) for call in calls]}


def sweep_with(seven, fourteen):
    """The lesson's calls, with calls 7 and 14 made anew from what they were."""
    return [seven(call) if place == 6 else (fourteen(call) if place == 13 else call) for place, call in enumerate(SWEEP_CALLS)]


def sweep_inputs():
    """Every set of calls of the sweep, with its kind and what it is."""
    for t in range(1, 491):
        yield "timeouts", f"a timeout of {t / 100:.2f}", sweep_input(t / 100, 90, SWEEP_CALLS)
    for a in range(45, 541, 15):
        for b in range(45, 541, 15):
            yield "firsts", f"calls 7 and 14 at {a / 100:.2f} and {b / 100:.2f}", sweep_input(3, 90, sweep_with(lambda call: [a / 100, call[1]], lambda call: [b / 100, call[1]]))
    for a in range(1, 242, 8):
        for b in range(1, 242, 8):
            yield "seconds", f"second attempts of {a / 100:.2f} and {b / 100:.2f} for calls 7 and 14", sweep_input(3, 90, sweep_with(lambda call: [call[0], a / 100], lambda call: [call[0], b / 100]))
    for one in range(20):
        for other in range(one + 1, 20):
            for early, late in (([2.4, 0.34], [5.2, 0.41]), ([5.2, 0.41], [2.4, 0.34])):
                usual = iter(SWEEP_USUAL)
                calls = [early if place == one else (late if place == other else next(usual)) for place in range(20)]
                yield "places", f"calls {one + 1} and {other + 1} at {early[0]:.2f} and {late[0]:.2f}", sweep_input(3, 90, calls)
    for share in range(1, 100):
        yield "shares", f"a share of {share}", sweep_input(3, share, SWEEP_CALLS)


def hundredths_of(value):
    """Seconds as the whole number of hundredths their writing names: 2.4 is 240 hundredths, and 0.05 is 5. The limits
    hold each to two decimals, so its shortest writing has no more; from 1e16 up every number is whole, where Python
    writes it with an exponent."""
    if value >= 1e16:
        return int(value) * 100
    whole, _, part = str(value).partition(".")
    return int(whole) * 100 + int(part.ljust(2, "0"))


def written_of(units):
    """Whole hundredths written back as seconds with two decimals, with no rounding at all."""
    return f"{units // 100}.{units % 100:02d}"


def rank_of(values, share):
    """The smallest of the values with at least `share` in a hundred of them at or below it, found by counting."""
    ordered = sorted(values)
    return next(value for value in ordered if sum(1 for other in ordered if other <= value) * 100 >= share * len(ordered))


def worked_out(data):
    """Everything the figure shows of a set of calls, worked out another way, in whole hundredths: the delay, where the
    share of first attempts has answered; the calls slower than it; each reply as shipped (the first attempt if it ends
    by the timeout, or else the timeout and a second attempt) and with the rule (the first attempt if it ends by the
    delay, or else whichever of it and a second attempt sent at the delay answers first); the median, the 95th
    percentile, the slowest reply and the attempts both ways; and the replica seconds of the practice: with the losing
    attempt stopped at the reply, with both run to their end, and with one attempt for each call."""
    timeout = hundredths_of(data["timeout"])
    calls = [{"number": place + 1, "place": place, "first": hundredths_of(first), "second": hundredths_of(second)} for place, (first, second) in enumerate(data["calls"])]
    delay = rank_of([call["first"] for call in calls], data["share"])

    def shipped_of(call):
        return call["first"] if call["first"] <= timeout else timeout + call["second"]

    def rule_of(call):
        return call["first"] if call["first"] <= delay else min(call["first"], delay + call["second"])

    def numbers_of(seconds, attempts):
        return {"median": rank_of(seconds, 50), "p95": rank_of(seconds, 95), "slowest": max(seconds), "attempts": attempts}

    slow = [call for call in calls if call["first"] > delay]
    return {"timeout": timeout, "share": data["share"], "delay": delay, "calls": calls, "slow": slow, "usual": len(calls) - len(slow),
            "shipped_of": shipped_of, "rule_of": rule_of,
            "shipped": numbers_of([shipped_of(call) for call in calls], len(calls) + sum(1 for call in calls if call["first"] > timeout)),
            "rule": numbers_of([rule_of(call) for call in calls], len(calls) + len(slow)),
            "practice": {"stopped": sum(call["first"] if call["first"] <= delay else 2 * rule_of(call) - delay for call in calls),
                         "full": sum(call["first"] + (call["second"] if call["first"] > delay else 0) for call in calls),
                         "single": sum(call["first"] for call in calls)}}


# The clock, written here again: 150 px a second from 62 px, and the line of each call 12.4 px below the one before,
# from 60 px; the clock runs to 5.40.
def x_at(units):
    return 62 + (units / 100) * 150


def line_at(place):
    return 60 + place * 12.4


def box_at(text, x, y):
    """A text of 10.5 px, set from its left, as the audits measure it: 6.3 px a character, from 8.19 px above its
    baseline to 2.31 below."""
    return {"left": x, "right": x + len(text) * 6.3, "top": y - 8.19, "bottom": y + 2.31}


def gap_of(one, other):
    """How far apart two boxes stand, across or up and down, whichever is more: below 0 when they overlap."""
    return max(other["left"] - one["right"], one["left"] - other["right"], other["top"] - one["bottom"], one["top"] - other["bottom"])


def picture_for(worked):
    """The labels and marks whose places the calls decide, worked out here: the labels of the timeout and of the delay,
    and the count of the sweep at rest, 6 px right of their dotted lines and 12 px above the first call; each reply of a
    slow call, as shipped and with the rule, 2 px wide from 5 px above its line to 7 below; and the dotted lines, 1 px
    wide, from 8 px above the first call down to the clock."""
    def label(text, units):
        return box_at(text, x_at(units) + 6, 48)

    labels = {"timeout": label(f"timeout {written_of(worked['timeout'])}", worked["timeout"]), "delay": label(f"delay {written_of(worked['delay'])}", worked["delay"]),
              "count": label(f"{worked['usual']} of {len(worked['calls'])} answered", worked["delay"])}
    marks = [{"number": call["number"], "left": x_at(units), "right": x_at(units) + 2, "top": line_at(call["place"]) - 5, "bottom": line_at(call["place"]) + 7}
             for call in worked["slow"] for units in (worked["shipped_of"](call), worked["rule_of"](call))]
    lines = [{"left": x_at(units), "right": x_at(units) + 1, "top": 52, "bottom": 308} for units in (worked["timeout"], worked["delay"])]
    return {"labels": labels, "marks": marks, "lines": lines}


def conditions(data):
    """What must hold for the figure to draw a set of calls, each with what depends on it, worked out another way: from
    what worked_out finds, and from the picture that gives. Each is asked only once those before it hold."""
    found = {}

    def w():
        if not found:
            found["worked"] = worked_out(data)
        return found["worked"]

    def picture():
        return picture_for(w())

    def written(value):
        return is_number(value) and (value >= 1e16 or re.fullmatch(r"\d+(\.\d{1,2})?", str(value)) is not None)

    def record(value):
        return isinstance(value, dict) and len(value) == 3 and all(name in value for name in ("timeout", "share", "calls"))

    return [
        ("exactly a timeout, a share and the calls", lambda: record(data)),
        ("a timeout above 0 written with two decimals, as the captions write it, its label ending within 872 px, 28 px from the right edge",
         lambda: written(data["timeout"]) and data["timeout"] > 0 and box_at(f"timeout {written_of(hundredths_of(data['timeout']))}", x_at(hundredths_of(data["timeout"])) + 6, 48)["right"] <= 872),
        ("a share that is a whole number from 1 to 99", lambda: is_number(data["share"]) and data["share"] in range(1, 100)),
        ("twenty calls, as the title counts them", lambda: isinstance(data["calls"], list) and len(data["calls"]) == 20),
        ("each call a pair of seconds above 0 written with two decimals, its first attempt ending by 5.40, where the clock ends",
         lambda: all(isinstance(call, list) and len(call) == 2 and all(written(seconds) and seconds > 0 for seconds in call) and hundredths_of(call[0]) <= 540 for call in data["calls"])),
        ("two calls slower than the delay, as the captions follow two", lambda: len(w()["slow"]) == 2),
        ("as many in a hundred first attempts answered by the delay as the share, as the caption says", lambda: w()["usual"] * 100 == data["share"] * len(w()["calls"])),
        ("the first of the two slow calls ends by the timeout and the later goes on past it, as the caption says", lambda: w()["slow"][0]["first"] <= w()["timeout"] < w()["slow"][1]["first"]),
        ("a second attempt sent at the delay answers each slow call before its first attempt", lambda: all(w()["delay"] + call["second"] < call["first"] for call in w()["slow"])),
        ("with the rule the first of the two is answered no later than the other", lambda: w()["rule_of"](w()["slow"][0]) <= w()["rule_of"](w()["slow"][1])),
        ("with the rule the later slow call is answered by the timeout, where its line stays solid", lambda: w()["rule_of"](w()["slow"][1]) <= w()["timeout"]),
        ("as shipped the later slow call is answered by 5.40, where the clock ends", lambda: w()["timeout"] + w()["slow"][1]["second"] <= 540),
        ("the count of the sweep at the delay at least 1 px clear of the label of the timeout", lambda: gap_of(picture()["labels"]["count"], picture()["labels"]["timeout"]) >= 1),
        ("every reply of a slow call at least 1 px clear of both dotted lines", lambda: all(gap_of(mark, line) >= 1 for mark in picture()["marks"] for line in picture()["lines"])),
        ("every two replies of the slow calls at least 1 px apart", lambda: all(gap_of(one, other) >= 1 for place, one in enumerate(picture()["marks"]) for other in picture()["marks"][place + 1:])),
    ]


def drawable(data):
    """Whether every condition holds of a set of calls, asked in their order."""
    return all(holds() for _, holds in conditions(data))


def captions_worked_out(worked):
    """The seven captions, written from what worked_out finds."""
    one, other = worked["slow"]
    shipped_of, rule_of, shipped, rule, practice = worked["shipped_of"], worked["rule_of"], worked["shipped"], worked["rule"], worked["practice"]
    s = written_of
    count = len(worked["calls"])
    return [
        f"{count} calls, one line each, as long as the first attempt takes. {worked['usual']} answer within {s(worked['delay'])} seconds; call {one['number']} takes {s(one['first'])}, and call {other['number']} takes {s(other['first'])}.",
        f"As shipped, a call waits up to {s(worked['timeout'])} seconds and then asks again. Call {one['number']} waits its {s(shipped_of(one))} in full; call {other['number']} is dropped at {s(worked['timeout'])} and answered at {s(shipped_of(other))}.",
        f"The rule sets a delay where {int(worked['share'])} in a hundred first attempts have answered: {s(worked['delay'])} seconds.",
        f"A call without an answer by then asks a second replica, and takes the answer that comes first: call {one['number']} after {s(rule_of(one))} seconds, call {other['number']} after {s(rule_of(other))}.",
        f"The usual call is not touched: the median stays {s(rule['median'])}. The 95th percentile falls from {s(shipped['p95'])} to {s(rule['p95'])}, and the slowest reply from {s(shipped['slowest'])} to {s(rule['slowest'])}.",
        f"The price is one attempt: {rule['attempts']} for the {count} calls, where the timeout made {shipped['attempts']}.",
        f"Practice variation: stop the attempt that lost. The {count} calls then cost {s(practice['stopped'])} replica seconds, not {s(practice['full'])}.",
    ]


def foot_worked_out(worked):
    """The five lines at the foot of the finished picture, written from what worked_out finds."""
    shipped, rule, practice = worked["shipped"], worked["rule"], worked["practice"]
    s = written_of
    return [f"as shipped, a timeout of {s(worked['timeout'])}: median {s(shipped['median'])}, p95 {s(shipped['p95'])}, slowest {s(shipped['slowest'])}, {shipped['attempts']} attempts",
            f"with the rule, a delay of {s(worked['delay'])}: median {s(rule['median'])}, p95 {s(rule['p95'])}, slowest {s(rule['slowest'])}, {rule['attempts']} attempts",
            f"the median stays {s(rule['median'])}; the 95th percentile falls from {s(shipped['p95'])} to {s(rule['p95'])}, the slowest reply from {s(shipped['slowest'])} to {s(rule['slowest'])}",
            f"the price: {rule['attempts'] - shipped['attempts']} attempt more, {rule['attempts']} where the timeout made {shipped['attempts']}",
            f"practice: with the losing attempt stopped, {s(practice['stopped'])} replica seconds, not {s(practice['full'])}"]


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further sets of twenty calls, and turns away any calls it could not draw
    truthfully. These pin both further sets to the lesson's functions, and the limits to their edges."""

    def trace_holds(self, trace, data, what):
        """The trace is what worked_out finds: the same calls, each with its reply both ways, the same delay and slow
        calls, the same numbers both ways, and the same replica seconds of the practice, all in whole hundredths."""
        worked = worked_out(data)

        def numbers(found):
            return {"median": found["median"] / 100, "p95": found["p95"] / 100, "slowest": found["slowest"] / 100, "attempts": found["attempts"]}

        self.assertEqual(sorted(trace), ["calls", "delay", "practice", "rule", "share", "shipped", "slow", "timeout"], what)
        self.assertEqual((trace["timeout"], trace["share"], trace["delay"]), (data["timeout"], data["share"], worked["delay"] / 100), what)
        self.assertEqual(trace["calls"], [{"first": call["first"] / 100, "second": call["second"] / 100, "secondSent": call["first"] > worked["delay"],
                                           "shipped": worked["shipped_of"](call) / 100, "rule": worked["rule_of"](call) / 100} for call in worked["calls"]], what)
        self.assertEqual(trace["slow"], [call["number"] for call in worked["slow"]], what)
        self.assertEqual((trace["shipped"], trace["rule"]), (numbers(worked["shipped"]), numbers(worked["rule"])), what)
        self.assertEqual(trace["practice"], {name: value / 100 for name, value in worked["practice"].items()}, what)

    def claims_hold(self, data, trace, what):
        """What the captions say of a set of calls, checked another way: the trace is what worked_out finds, every
        condition holds of it, and what the captions go on to say follows from them: the usual calls are not touched, so
        the median stays; the tail is the two slow calls both ways, and it falls; only the later slow call is dropped as
        shipped, so the price of the rule is one attempt; the first slow call is waited for in full, and a second attempt
        answers each; and stopping the attempt that lost saves replica seconds."""
        self.trace_holds(trace, data, what)
        for claim, holds in conditions(data):
            self.assertTrue(holds(), f"{what}: {claim}")
        worked = worked_out(data)
        one, other = worked["slow"]
        shipped_of, rule_of, shipped, rule = worked["shipped_of"], worked["rule_of"], worked["shipped"], worked["rule"]
        self.assertTrue(all(shipped_of(call) == call["first"] == rule_of(call) for call in worked["calls"] if call["first"] <= worked["delay"]), f"{what}: the usual calls are not touched")
        self.assertEqual(shipped["median"], rule["median"], f"{what}: the median stays")
        self.assertEqual([shipped["p95"], shipped["slowest"], rule["p95"], rule["slowest"]], [shipped_of(one), shipped_of(other), rule_of(one), rule_of(other)], f"{what}: the tail is the two slow calls")
        self.assertTrue(rule["p95"] < shipped["p95"] and rule["slowest"] < shipped["slowest"], f"{what}: the tail falls")
        self.assertEqual([call["number"] for call in worked["calls"] if call["first"] > worked["timeout"]], [other["number"]], f"{what}: only call {other['number']} is dropped")
        self.assertEqual(rule["attempts"] - shipped["attempts"], 1, f"{what}: the price is one attempt")
        self.assertEqual([shipped_of(one), rule_of(one), rule_of(other)], [one["first"], worked["delay"] + one["second"], worked["delay"] + other["second"]], what)
        self.assertLess(worked["practice"]["stopped"], worked["practice"]["full"], f"{what}: stopping the attempt that lost saves replica seconds")
        self.assertEqual([caption for _, _, caption in captions_of(trace)], captions_worked_out(worked), what)
        self.assertEqual(foot_lines(trace), foot_worked_out(worked), what)

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further sets of twenty calls (alternate-inputs.json): a retrieval
        service that asks one shard of a vector index for the nearest chunks of each query, whose calls 4 and 17 are
        slow, with a timeout of 3.50 seconds; then a transcription service that sends each voice note to one replica of a
        speech model, whose calls 11 and 12 are slow, on neighboring lines, with a timeout of 2.50. Each trace
        (alternate-traces.json) is what the real functions give on the calls, and the captions say what was found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = own_calls()
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own calls are traced as before")
        for data, trace, what in zip([own, *inputs], [derive_trace(), *traces], ["the lesson", "the index shard", "the voice notes"]):
            self.assertEqual(list(data), FIELDS, what)
            self.assertEqual(limits_broken(data), [], what)
            self.claims_hold(data, trace, what)
            # The real functions, called as the lesson calls them: the delay is the nearest rank of the first attempts at
            # the share, found again by counting; each reply is the first answer among the events of its call, or what
            # the timeout gives; the attempts count a second one for each call past the limit; and the practice stops
            # the losing attempt at the reply.
            calls, timeout, share = data["calls"], data["timeout"], data["share"]
            firsts = [first for first, second in calls]
            delay = percentile(firsts, share)
            self.assertEqual([delay, percentile(firsts, 50), percentile(firsts, 95), percentile(firsts, 100)], [rank_of(firsts, share), rank_of(firsts, 50), rank_of(firsts, 95), max(firsts)], what)
            self.assertEqual([percentile(firsts, p) for p in range(101)], [percentile_another_way(firsts, p) for p in range(101)], what)
            old, old_attempts = replies(calls, waited_shipped, timeout)
            new, new_attempts = replies(calls, waited, delay)
            for (first, second), shipped, reply in zip(calls, old, new):
                self.assertAlmostEqual(reply, reply_another_way(first, second, delay), msg=(what, first, second))
                self.assertAlmostEqual(shipped, shipped_another_way(first, second, timeout), msg=(what, first, second))
                self.assertAlmostEqual(practice_answer.work(first, second, delay), work_another_way(first, second, delay), msg=(what, first, second))
            self.assertEqual((old_attempts, new_attempts), (21, 22), what)
        every = [derive_trace(), *traces]
        features = [(trace["timeout"], trace["delay"], " ".join(map(str, trace["slow"])), trace["calls"][trace["slow"][0] - 1]["first"], trace["calls"][trace["slow"][1] - 1]["first"],
                     trace["shipped"]["median"], trace["shipped"]["p95"], trace["shipped"]["slowest"], trace["rule"]["p95"], trace["rule"]["slowest"],
                     trace["practice"]["stopped"], trace["practice"]["full"]) for trace in every]
        for one in range(3):
            for other in range(one + 1, 3):
                for which, value in enumerate(features[one]):
                    self.assertNotEqual(value, features[other][which], f"each further input is another set of calls than the lesson's: {one}, {other}, {which}")
        # The lesson's calls 7 and 14, far apart; the index shard's calls 4 and 17; and the voice notes' calls 11 and 12,
        # on neighboring lines.
        self.assertEqual([(trace["timeout"], trace["delay"], trace["slow"], trace["shipped"], trace["rule"], trace["practice"]) for trace in every], [
            (3.0, 0.44, [7, 14], {"median": 0.35, "p95": 2.4, "slowest": 3.41, "attempts": 21}, {"median": 0.35, "p95": 0.78, "slowest": 0.85, "attempts": 22}, {"stopped": 8.69, "full": 14.66, "single": 13.91}),
            (3.5, 0.96, [4, 17], {"median": 0.72, "p95": 2.85, "slowest": 4.24, "attempts": 21}, {"median": 0.72, "p95": 1.57, "slowest": 1.7, "attempts": 22}, {"stopped": 17.67, "full": 22.3, "single": 20.95}),
            (2.5, 0.58, [11, 12], {"median": 0.39, "p95": 2.2, "slowest": 2.97, "attempts": 21}, {"median": 0.39, "p95": 0.91, "slowest": 1.05, "attempts": 22}, {"stopped": 9.79, "full": 14.83, "single": 14.03})])
        self.assertEqual([caption for _, _, caption in captions_of(derive_trace())], PUBLISHED_CAPTIONS, "the lesson's own captions are as before")
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        for trace in traces:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. Every limit refuses an input first, and a
        condition worked out here fails exactly where a limit does."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (126, 126))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
                self.assertEqual(drawable(data), not keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 20)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS), "every limit refuses an input first")
        # Where the two languages part, the limits refuse the input in both, or both draw it alike. JSON's 3 is a whole
        # number in Python and the same number as 3.0 in JavaScript, and its 90.0 is the share 90 in both; True is the
        # number 1 in Python and no number in JavaScript; a whole number too large for a double is Infinity in
        # JavaScript; and minus zero is no timeout above 0 in either.
        by_name = {name: data for name, data, _ in cases}
        self.assertEqual((True == 1, 3.0 == 3, 90.0 == 90), (True, True, True))
        for name, key in (("a timeout of 3, a whole number", None), ("a timeout of true", "timeout"), ("a timeout too large for a double", "timeout"), ("a timeout of minus zero", "timeout"),
                          ("a share of true", "share"), ("a share too large for a double", "share"), ("a share of 90.0, written with a decimal", None),
                          ("a second attempt of true", "call"), ("a first attempt too long for a double", "call"), ("a second attempt too long for a double", "call")):
            self.assertEqual(limits_broken(by_name[name]), [key] if key else [], name)
        self.assertEqual(derive_trace(by_name["a timeout of 3, a whole number"]), derive_trace(own_calls()), "a timeout of 3 is the lesson's own")
        self.assertEqual(derive_trace(by_name["a share of 90.0, written with a decimal"]), derive_trace(own_calls()), "and so is a share of 90.0")
        # The clock runs from 0.00 at 62 px to 5.40 at 872, 150 px a second, and the calls' lines from 60 px, 12.4 px
        # apart. The label of the timeout, 12 characters, ends at 871.1 for a timeout of 4.85 but at 872.6 for 4.86. The
        # count at the delay, 17 characters, is 107.1 px long, so the label of the timeout stands 2.4 px clear of it 0.73
        # seconds after the delay, and 0.9 px from it 0.72 after. A reply is marked 2 px wide and 12 tall, from 5 px above
        # its call's line, so the replies of two calls on neighboring lines stand 0.4 px apart up and down, and are held
        # apart across: a reply 0.02 seconds from another, 3 px along the clock, stands 1 px clear of it, and one 0.01
        # seconds away overlaps it. The longest line at the foot, of the tail, has 103 characters, which end at 676.9, as
        # every number it writes is under ten seconds.
        self.assertEqual((COUNT, SLOW, CHAR, ASCENT, DESCENT, GAP, MARK, DOTTED, RIGHT, LEFT, X0, PER_SECOND, ROW_STEP), (20, 2, 6.3, 8.19, 2.31, 1, 2, 1, 872, 28, 62, 150, 12.4))
        self.assertEqual((round(x_at(540), 6), round(x_of(CLOCK_END), 6), line_at(19) == row_y(19)), (872.0, 872.0, True))
        self.assertEqual([round(x_at(485) + 6 + 12 * CHAR, 6), round(x_at(486) + 6 + 12 * CHAR, 6)], [871.1, 872.6])
        self.assertEqual([round((x_at(44 + 73) + 6) - (x_at(44) + 6 + 17 * CHAR), 6), round((x_at(44 + 72) + 6) - (x_at(44) + 6 + 17 * CHAR), 6)], [2.4, 0.9])
        self.assertEqual([round(line_at(1) - 5 - (line_at(0) + 7), 6), round(x_at(2) - (x_at(0) + 2), 6), round(x_at(1) - (x_at(0) + 2), 6)], [0.4, 1.0, -0.5])
        longest = "the median stays 0.00; the 95th percentile falls from 0.00 to 0.00, the slowest reply from 0.00 to 0.00"
        self.assertEqual((len(longest), round(LEFT + len(longest) * CHAR, 6)), (103, 676.9))
        for name, data in drawn.items():
            with self.subTest(name):
                trace = derive_trace(data)
                self.claims_hold(data, trace, name)
                self.assertTrue(all(len(caption) / seconds <= 60 for _, seconds, caption in captions_of(trace)), name)

    def test_every_count_the_limits_allow_is_drawn_and_every_other_is_refused(self):
        """Every timeout from 0.01 to 4.90 for the lesson's calls; the first attempts of calls 7 and 14 each from 0.45 to
        5.40 in steps of 0.15, and their second attempts each from 0.01 to 2.41 in steps of 0.08; the two slow calls at
        every pair of places, in either order; and every share from 1 to 99: the limits draw exactly those every
        condition holds of, worked out here, 244 timeouts, 224 pairs of first attempts, 420 pairs of
        second attempts, 190 pairs of places and 1 share, and refuse every other. The captions of each are
        read at 60 characters a second at most. The node suite holds the model to the same counts."""
        kinds = ("timeouts", "firsts", "seconds", "places", "shares")
        allowed = dict.fromkeys(kinds, 0)
        swept = dict.fromkeys(kinds, 0)
        fastest = 0
        longest = dict.fromkeys(("shipped", "rule", "tail", "cost", "practice"), 0)
        for kind, what, data in sweep_inputs():
            swept[kind] += 1
            allow = drawable(data)
            self.assertEqual(limits_broken(data) == [], allow, what)
            if allow:
                allowed[kind] += 1
                trace = derive_trace(data)
                self.claims_hold(data, trace, what)
                fastest = max([fastest] + [len(caption) / seconds for _, seconds, caption in captions_of(trace)])
                for kind_of_line, line in zip(longest, foot_worked_out(worked_out(data))):
                    longest[kind_of_line] = max(longest[kind_of_line], len(line))
        self.assertEqual(swept, {"timeouts": 490, "firsts": 1156, "seconds": 961, "places": 380, "shares": 99})
        self.assertEqual((allowed, longest), ({"timeouts": 244, "firsts": 224, "seconds": 420, "places": 190, "shares": 1},
                                              {"shipped": 79, "rule": 80, "tail": 103, "cost": 55, "practice": 75}),
                         "the counts allowed, and the longest lines at the foot in the sweep")
        self.assertLessEqual(fastest, 60)


def own_calls():
    """The lesson's own calls, as the fixture holds them."""
    return json.loads((FIXTURES / "calls.json").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
