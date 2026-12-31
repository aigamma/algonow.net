"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every run is compared with a
request walked through time one tick after another (lesson_support.py). The
last pin the page's animation, its further inputs and the limits of what it
can draw. The seeded property checks and the measurement of what shipped live
beside this file in test_measurements.py."""
import contextlib
import copy
import json
import math
import re
import unittest

from lesson_support import FIXTURES, PACKAGE, TICK, expected, run_alone, run_source_alone, walked
from shared_deadline import practice_answer, solution
from shared_deadline.solution import ATTEMPT_TIMEOUT, DEADLINE, FIRST_WAIT, REQUESTS, in_time, late_work, run_shipped, run_with_deadline

OUT = "timed out"


def walk(attempts, deadline=None):
    return walked(attempts, ATTEMPT_TIMEOUT, FIRST_WAIT, deadline)


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_four_requests_of_at_most_four_attempts(self):
        self.assertEqual((ATTEMPT_TIMEOUT, FIRST_WAIT, DEADLINE), (2000, 200, 3000))
        self.assertEqual(list(REQUESTS), ["healthy", "slow, then fast", "slow twice, then fast", "down"])
        for name, attempts in REQUESTS.items():
            self.assertTrue(1 <= len(attempts) <= 4, name)
            self.assertTrue(all(isinstance(needed, int) and needed > 0 for needed in attempts), "whole milliseconds")
        self.assertEqual([len(attempts) for attempts in REQUESTS.values()], [1, 2, 3, 4])
        self.assertTrue(all(needed > ATTEMPT_TIMEOUT for needed in REQUESTS["down"]), "no attempt of the request that is down can answer")

    def test_the_four_requests_as_shipped(self):
        self.assertEqual(run_shipped(REQUESTS["healthy"]), {"outcome": "answered", "elapsed": 600, "log": [(0, 600, "answered")]})
        self.assertEqual(run_shipped(REQUESTS["slow, then fast"]), {"outcome": "answered", "elapsed": 2900, "log": [(0, 2000, OUT), (2200, 2900, "answered")]})
        self.assertEqual(run_shipped(REQUESTS["slow twice, then fast"]),
                         {"outcome": "answered", "elapsed": 5100, "log": [(0, 2000, OUT), (2200, 4200, OUT), (4600, 5100, "answered")]})
        self.assertEqual(run_shipped(REQUESTS["down"]),
                         {"outcome": "gave up", "elapsed": 9400, "log": [(0, 2000, OUT), (2200, 4200, OUT), (4600, 6600, OUT), (7400, 9400, OUT)]})

    def test_the_four_requests_with_the_deadline(self):
        self.assertEqual(run_with_deadline(REQUESTS["healthy"], DEADLINE), {"outcome": "answered", "elapsed": 600, "log": [(0, 600, "answered")]})
        self.assertEqual(run_with_deadline(REQUESTS["slow, then fast"], DEADLINE), {"outcome": "answered", "elapsed": 2900, "log": [(0, 2000, OUT), (2200, 2900, "answered")]})
        cut = {"outcome": "gave up", "elapsed": 3000, "log": [(0, 2000, OUT), (2200, 3000, OUT)]}
        self.assertEqual(run_with_deadline(REQUESTS["slow twice, then fast"], DEADLINE), cut)
        self.assertEqual(run_with_deadline(REQUESTS["down"], DEADLINE), cut)

    def test_every_run_equals_a_request_walked_through_time(self):
        for attempts in REQUESTS.values():
            self.assertEqual(run_shipped(attempts), walk(attempts))
            for deadline in (-50, 0, 50, 600, 2000, 2100, 2200, 2250, 2900, 3000, 4200, 5100, 9400, 20000):
                self.assertEqual(run_with_deadline(attempts, deadline), walk(attempts, deadline), (attempts, deadline))

    def test_an_attempt_gets_no_more_time_than_is_left(self):
        self.assertEqual(run_with_deadline([5000, 800], 3000), {"outcome": "answered", "elapsed": 3000, "log": [(0, 2000, OUT), (2200, 3000, "answered")]},
                         "the second attempt has 800 ms, and an answer that takes 800 ms arrives")
        self.assertEqual(run_with_deadline([5000, 850], 3000), {"outcome": "gave up", "elapsed": 3000, "log": [(0, 2000, OUT), (2200, 3000, OUT)]})
        self.assertEqual(run_with_deadline([600], 500), {"outcome": "gave up", "elapsed": 500, "log": [(0, 500, OUT)]}, "a deadline below the timeout cuts the first attempt")
        self.assertEqual(run_with_deadline([600], 600)["outcome"], "answered")
        self.assertEqual(run_with_deadline([5000, 100], 2250)["log"][-1], (2200, 2250, OUT), "an attempt of 50 ms is still made")
        self.assertEqual(run_with_deadline([2000], 9000), {"outcome": "answered", "elapsed": 2000, "log": [(0, 2000, "answered")]}, "with time to spare an attempt has its full timeout")
        self.assertEqual(run_with_deadline([2050], 9000), {"outcome": "gave up", "elapsed": 2000, "log": [(0, 2000, OUT)]})

    def test_a_wait_is_cut_to_what_is_left_and_no_attempt_starts_after_it(self):
        self.assertEqual(run_with_deadline([5000, 700], 2100), {"outcome": "gave up", "elapsed": 2100, "log": [(0, 2000, OUT)]}, "100 ms of the wait fit, and nothing after it")
        self.assertEqual(run_with_deadline([5000, 700], 2200), {"outcome": "gave up", "elapsed": 2200, "log": [(0, 2000, OUT)]}, "the wait ends at the deadline, so no attempt starts")
        self.assertEqual(run_with_deadline([5000, 50], 2250), {"outcome": "answered", "elapsed": 2250, "log": [(0, 2000, OUT), (2200, 2250, "answered")]})
        slow = [5000, 5000, 5000, 500]
        self.assertEqual((run_with_deadline(slow, 7400)["elapsed"], len(run_with_deadline(slow, 7400)["log"])), (7400, 3), "the third wait of 800 ms ends at the deadline")
        self.assertEqual(run_with_deadline(slow, 9400), {"outcome": "answered", "elapsed": 7900, "log": [(0, 2000, OUT), (2200, 4200, OUT), (4600, 6600, OUT), (7400, 7900, "answered")]})

    def test_the_waits_double_and_there_is_none_after_the_last_attempt(self):
        self.assertEqual([entry[0] for entry in run_shipped([60000] * 6)["log"]], [0, 2200, 4600, 7400, 11000, 16200], "waits of 200, 400, 800, 1,600, and 3,200 ms")
        self.assertEqual(run_shipped([60000] * 6)["elapsed"], 18200)
        self.assertEqual((run_shipped([2050])["elapsed"], run_shipped([5000, 5000])["elapsed"]), (2000, 4200))
        self.assertEqual((run_with_deadline([2050], 9000)["elapsed"], run_with_deadline([5000, 5000], 9000)["elapsed"]), (2000, 4200))
        self.assertEqual((run_shipped([2000])["outcome"], run_shipped([2050])["outcome"]), ("answered", "gave up"), "an answer exactly at the timeout still arrives")

    def test_a_request_that_cannot_be_answered_in_time_gives_up_at_the_deadline(self):
        for name in ("slow twice, then fast", "down"):
            run = run_with_deadline(REQUESTS[name], DEADLINE)
            self.assertEqual((run["outcome"], run["elapsed"], len(run["log"])), ("gave up", DEADLINE, 2), name)
            self.assertFalse(in_time(run, DEADLINE), "giving up is not an answer, even inside the deadline")
        self.assertEqual(run_shipped(REQUESTS["down"])["outcome"], "gave up")

    def test_a_deadline_that_has_passed_makes_no_attempt(self):
        for deadline in (0, -50, -3000):
            for attempts in REQUESTS.values():
                self.assertEqual(run_with_deadline(attempts, deadline), {"outcome": "gave up", "elapsed": 0, "log": []})
        self.assertEqual(run_with_deadline([], DEADLINE), {"outcome": "gave up", "elapsed": 0, "log": []}, "and neither does a request without attempts")
        self.assertEqual(run_shipped([]), {"outcome": "gave up", "elapsed": 0, "log": []})

    def test_with_a_deadline_far_away_the_two_functions_agree(self):
        for attempts in list(REQUESTS.values()) + [[2000], [2050], [5000, 5000], [60000] * 6, []]:
            self.assertEqual(run_with_deadline(attempts, 10 ** 9), run_shipped(attempts), attempts)

    def test_in_time_and_the_work_after_the_deadline(self):
        shipped = [run_shipped(attempts) for attempts in REQUESTS.values()]
        shared = [run_with_deadline(attempts, DEADLINE) for attempts in REQUESTS.values()]
        self.assertEqual([in_time(run, DEADLINE) for run in shipped], [True, True, False, False], "an answer at 5,100 ms is not in time")
        self.assertEqual([in_time(run, DEADLINE) for run in shared], [True, True, False, False])
        self.assertTrue(in_time(run_with_deadline([5000, 800], 3000), 3000), "an answer exactly at the deadline is in time")
        self.assertEqual([late_work(run, DEADLINE) for run in shipped], [0, 0, 1700, 5200])
        self.assertEqual([late_work(run, DEADLINE) for run in shared], [0, 0, 0, 0])
        self.assertEqual(late_work({"log": [(2200, 4200, OUT)]}, 3000), 1200, "an attempt that runs across the deadline counts from the deadline on")
        down = run_shipped(REQUESTS["down"])
        self.assertEqual([late_work(down, deadline) for deadline in (0, 2000, 2100, 4600, 9400, 99999)], [8000, 6000, 6000, 4000, 0, 0], "the waits are not work")
        self.assertEqual(late_work({"log": []}, 3000), 0)

    def test_whole_milliseconds_keep_the_arithmetic_exact(self):
        self.assertEqual(repr(3.0 - 2.2), "0.7999999999999998", "in seconds, what is left after 2.2 of 3 is a hair under 0.8")
        self.assertFalse(0.8 <= 3.0 - 2.2, "so an answer that takes 0.8 seconds would be refused")
        self.assertEqual(3000 - 2200, 800)
        self.assertEqual(run_with_deadline([5000, 800], 3000)["outcome"], "answered", "in milliseconds it arrives, exactly at the deadline")
        for attempts in REQUESTS.values():
            for run in (run_shipped(attempts), run_with_deadline(attempts, DEADLINE)):
                self.assertTrue(type(run["elapsed"]) is int and all(type(value) is int for start, end, _ in run["log"] for value in (start, end)))

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(REQUESTS)
        for attempts in REQUESTS.values():
            run_shipped(attempts)
            run = run_with_deadline(attempts, DEADLINE)
            kept = copy.deepcopy(run)
            in_time(run, DEADLINE)
            late_work(run, DEADLINE)
            practice_answer.run_with_fallback(attempts, DEADLINE, practice_answer.RESERVE)
            self.assertEqual(run, kept)
        self.assertEqual(REQUESTS, before)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its run_with_fallback replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def run_with_fallback(attempts, deadline, reserve):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: with the model down, the request ends with a fallback at 3,000 ms; got gave up at 3,000 ms\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_names_a_fallback_and_leaves_no_room_for_it(self):
        no_room = '''def run_with_fallback(attempts, deadline, reserve):
    run = run_with_deadline(attempts, deadline)
    if run["outcome"] == "answered":
        return run
    return {"outcome": "fallback", "elapsed": run["elapsed"], "log": run["log"]}'''
        self.assertEqual(self.first_line_of(no_room), "NOT OK: every attempt has to end by 2,700 ms to leave room for the fallback; one ends at 3,000 ms")

    def test_starter_check_catches_a_version_that_always_falls_back(self):
        always = '''def run_with_fallback(attempts, deadline, reserve):
    run = run_with_deadline(attempts, deadline - reserve)
    return {"outcome": "fallback", "elapsed": run["elapsed"] + reserve, "log": run["log"]}'''
        self.assertEqual(self.first_line_of(always), "NOT OK: a request that is answered at once needs no fallback; got fallback at 900 ms")

    def test_starter_check_catches_a_version_that_holds_the_fallback_until_the_deadline(self):
        held = '''def run_with_fallback(attempts, deadline, reserve):
    run = run_with_deadline(attempts, deadline - reserve)
    if run["outcome"] == "answered":
        return run
    return {"outcome": "fallback", "elapsed": deadline, "log": run["log"]}'''
        self.assertEqual(self.first_line_of(held), "NOT OK: with a deadline of 12,000 ms the four attempts are used up at 9,400 ms, and the fallback follows at 9,700 ms; got 12,000 ms")

    def test_a_version_that_changes_the_result_in_place_also_prints_the_expected_output(self):
        other = '''def run_with_fallback(attempts, deadline, reserve):
    run = run_with_deadline(attempts, deadline - reserve)
    if run["outcome"] != "answered":
        run["outcome"] = "fallback"
        run["elapsed"] += reserve
    return run'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_leaves_room_for_the_fallback_inside_the_deadline(self):
        with_fallback, reserve = practice_answer.run_with_fallback, practice_answer.RESERVE
        self.assertEqual(reserve, 300)
        short = [(0, 2000, OUT), (2200, 2700, OUT)]
        self.assertEqual(with_fallback(REQUESTS["healthy"], DEADLINE, reserve), {"outcome": "answered", "elapsed": 600, "log": [(0, 600, "answered")]})
        for name in ("slow, then fast", "slow twice, then fast", "down"):
            self.assertEqual(with_fallback(REQUESTS[name], DEADLINE, reserve), {"outcome": "fallback", "elapsed": 3000, "log": short}, name)
        self.assertEqual(with_fallback([5000, 500], DEADLINE, reserve), {"outcome": "answered", "elapsed": 2700, "log": [(0, 2000, OUT), (2200, 2700, "answered")]},
                         "an answer that fits into the shorter deadline is still a real answer")
        self.assertEqual(with_fallback([5000, 550], DEADLINE, reserve)["outcome"], "fallback")
        early = with_fallback(REQUESTS["down"], 12000, reserve)
        self.assertEqual((early["outcome"], early["elapsed"], len(early["log"])), ("fallback", 9700, 4), "when the attempts are used up early, the fallback follows at once")
        self.assertEqual(with_fallback(REQUESTS["down"], DEADLINE, 0), {"outcome": "fallback", "elapsed": 3000, "log": [(0, 2000, OUT), (2200, 3000, OUT)]})
        self.assertEqual(with_fallback(REQUESTS["down"], DEADLINE, DEADLINE), {"outcome": "fallback", "elapsed": 3000, "log": []}, "a reserve as long as the deadline leaves no time for an attempt")
        for attempts in REQUESTS.values():
            for deadline in (600, 2000, 2700, 3000, 5000, 12000):
                run = walk(attempts, deadline - reserve)
                want = run if run["outcome"] == "answered" else {"outcome": "fallback", "elapsed": run["elapsed"] + reserve, "log": run["log"]}
                self.assertEqual(with_fallback(attempts, deadline, reserve), want, (attempts, deadline))
                self.assertLessEqual(want["elapsed"], deadline)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def run_with_fallback"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "ATTEMPT_TIMEOUT = 2000", "RESERVE = 300"), segment(text, "ATTEMPT_TIMEOUT = 2000", "def run_shipped("), "the practice has the settings and the requests of the worked example")
        self.assertEqual(segment(starter, "def run_with_deadline(", "def run_with_fallback"), segment(text, "def run_with_deadline(", "def in_time("), "and its run_with_deadline, unchanged")


def shown(run):
    """One run as the animation needs it: JSON has no tuples, so the log
    becomes a list of lists."""
    return {"outcome": run["outcome"], "elapsed": run["elapsed"], "log": [list(entry) for entry in run["log"]]}


@contextlib.contextmanager
def settings(timeout, first_wait):
    """The lesson's functions read the timeout of an attempt and the first
    wait from their modules. For the length of a call these are set to the
    input's, in solution.py and in the practice answer, and put back after,
    so that a further input runs through the very same functions."""
    modules = (solution, practice_answer)
    saved = [(module.ATTEMPT_TIMEOUT, module.FIRST_WAIT) for module in modules]
    try:
        for module in modules:
            module.ATTEMPT_TIMEOUT, module.FIRST_WAIT = timeout, first_wait
        yield
    finally:
        for module, (timeout_was, wait_was) in zip(modules, saved):
            module.ATTEMPT_TIMEOUT, module.FIRST_WAIT = timeout_was, wait_was


def lesson_data():
    """The lesson's input, as requests.json holds it."""
    return {"timeout": ATTEMPT_TIMEOUT, "firstWait": FIRST_WAIT, "deadline": DEADLINE, "reserve": practice_answer.RESERVE,
            "requests": [{"name": name, "attempts": attempts} for name, attempts in REQUESTS.items()]}


def derive_trace(data=None):
    """Everything the animation needs, from the real functions: the settings,
    and for every request its run as shipped, with the deadline, and with the
    practice answer's reserve, each with its outcome, when it ended, and its
    attempts, whether the answer came in time and how much work came after
    the deadline, then the totals and the three counts the practice file
    prints. The animation's JavaScript port must reproduce this exactly. With
    no input it traces the lesson's requests; any other input of the same
    shape runs through the same functions, with its settings set in their
    modules for the call."""
    data = lesson_data() if data is None else normalized(data)
    deadline, reserve = data["deadline"], data["reserve"]
    requests = []
    totals = {"inTimeShipped": 0, "inTimeShared": 0, "lateShipped": 0, "lateShared": 0}
    practice = {"fallbacks": 0, "nothing": 0, "lost": 0}
    with settings(data["timeout"], data["firstWait"]):
        for request in data["requests"]:
            attempts = request["attempts"]
            shipped = solution.run_shipped(attempts)
            shared = solution.run_with_deadline(attempts, deadline)
            kept = practice_answer.run_with_fallback(attempts, deadline, reserve)
            requests.append({
                "name": request["name"],
                "shipped": {**shown(shipped), "inTime": solution.in_time(shipped, deadline), "late": solution.late_work(shipped, deadline)},
                "shared": {**shown(shared), "inTime": solution.in_time(shared, deadline), "late": solution.late_work(shared, deadline)},
                "fallback": shown(kept),
            })
            totals["inTimeShipped"] += solution.in_time(shipped, deadline)
            totals["inTimeShared"] += solution.in_time(shared, deadline)
            totals["lateShipped"] += solution.late_work(shipped, deadline)
            totals["lateShared"] += solution.late_work(shared, deadline)
            practice["fallbacks"] += kept["outcome"] == "fallback"
            practice["nothing"] += shared["outcome"] == "gave up"
            practice["lost"] += shared["outcome"] == "answered" and kept["outcome"] == "fallback"
    return {"timeout": data["timeout"], "firstWait": data["firstWait"], "deadline": deadline, "reserve": reserve, "requests": requests, "totals": totals, "practice": practice}


# The limits of the figure, as sharedDeadlineModel.js turns away an input it could not draw truthfully, in the
# model's order. The node suite checks the model's reasons; these keys say which limit an input breaks first.
PREFIX = "these requests cannot be drawn truthfully: "
FIELDS = ["timeout", "firstWait", "deadline", "reserve", "requests"]
REQUEST_FIELDS = ["name", "attempts"]
REQUEST_COUNT = 4
ATTEMPTS_MAX = 4
MS_MAX = 99999
NAME_MAX = 26
PAD = 4
REST = 0.1
PACE = 60
CHAR = 6.3
CLOCK = 3000
AXIS_X, AXIS_END = 156, 700
NAME = re.compile(r"[!-~]+(?: [!-~]+)*")
DURATION = {"intro": 4.4, "healthy": 3.4, "second": 4.8, "late": 4.6, "cut": 4.2, "down": 4.8, "totals": 4.2, "practice": 4.6}
PLAN = [{"shipped": ("healthy", 0.5), "shared": ("healthy", 1.6)}, {"shipped": ("second", 0.5), "shared": ("second", 2.4)},
        {"shipped": ("late", 0.5), "shared": ("cut", 0.5)}, {"shipped": ("down", 0.5), "shared": ("down", 0.5)}]
LIMITS = ["fields", "settings", "requests", "names", "name length", "distinct names", "attempts", "second starts", "deadline cuts", "reserve",
          "healthy", "second", "third", "down", "clock", "outline", "numbers", "captions pace"]
FURTHER_CAPTIONS = [
    [
        "A request has 3,600 ms before its caller stops waiting. One attempt may take 2,500 ms, and after an attempt that times out the client waits 100 ms, then twice as long each time.",
        "A healthy request is answered after 700 ms. One attempt, either way: the deadline changes nothing here.",
        "The first attempt times out at 2,500 ms. After a wait of 100 ms, 1,000 ms are left, so with the deadline the second attempt may take 1,000 ms where it had 2,500 as shipped. It needs 500, and the answer is the same.",
        "As shipped, the third request is answered at 6,500 ms, when its caller has been gone for 2,900 ms. Its attempts spent 2,700 ms working after the deadline.",
        "With the deadline, the second attempt is cut at 3,600 ms, and no third attempt starts. The request gives up when its caller does.",
        "With the model down, the request as shipped makes 3 attempts and gives up at 7,800 ms, with 4,000 ms of work after the deadline. With the deadline it stops at 3,600 ms.",
        "For the 4 requests: 2 answers in time either way, and 6,700 ms of work after the deadline as shipped against 0 ms with the deadline.",
        "Practice variation: keep 250 ms for a fallback answer. The attempts then share 3,350 ms, and 2 requests end with a fallback where 2 ended with nothing. 0 of them had a real answer without the reserve.",
    ],
    [
        "A request has 4,000 ms before its caller stops waiting. One attempt may take 2,200 ms, and after an attempt that times out the client waits 250 ms, then twice as long each time.",
        "A healthy request is answered after 800 ms. One attempt, either way: the deadline changes nothing here.",
        "The first attempt times out at 2,200 ms. After a wait of 250 ms, 1,550 ms are left, so with the deadline the second attempt may take 1,550 ms where it had 2,200 as shipped. It needs 700, and the answer is the same.",
        "As shipped, the third request is answered at 9,550 ms, when its caller has been gone for 5,550 ms. Its attempts spent 4,050 ms working after the deadline.",
        "With the deadline, the second attempt is cut at 4,000 ms, and no third attempt starts. The request gives up when its caller does.",
        "With the model down, the request as shipped makes 4 attempts and gives up at 10,550 ms, with 5,050 ms of work after the deadline. With the deadline it stops at 4,000 ms.",
        "For the 4 requests: 2 answers in time either way, and 9,100 ms of work after the deadline as shipped against 0 ms with the deadline.",
        "Practice variation: keep 1,000 ms for a fallback answer. The attempts then share 3,000 ms, and 3 requests end with a fallback where 2 ended with nothing. 1 of them had a real answer without the reserve.",
    ],
]


def is_int(value):
    """A whole number as JavaScript reads JSON: 5.0 is the number 5, and true is not a number."""
    return (isinstance(value, int) and not isinstance(value, bool)) or (isinstance(value, float) and value.is_integer())


def normalized(value):
    """The input as JavaScript reads it: a number written 5.0 is the number 5."""
    if isinstance(value, float) and value.is_integer():
        return int(value)
    if isinstance(value, list):
        return [normalized(item) for item in value]
    if isinstance(value, dict):
        return {key: normalized(item) for key, item in value.items()}
    return value


def whole(value):
    return is_int(value) and 1 <= value <= MS_MAX


def keyed(value, keys):
    return isinstance(value, dict) and len(value) == len(keys) and all(key in value for key in keys)


def fmt(ms):
    return f"{ms:,}"


def captions_of(trace):
    """The eight captions the model writes from a trace, each with its step and the seconds it lasts."""
    healthy, second, third, down = trace["requests"]
    first_try, second_try = second["shared"]["log"]
    deadline, timeout, reserve = trace["deadline"], trace["timeout"], trace["reserve"]
    totals, practice = trace["totals"], trace["practice"]
    texts = [
        ("intro", f"A request has {fmt(deadline)} ms before its caller stops waiting. One attempt may take {fmt(timeout)} ms, and after an attempt "
                  f"that times out the client waits {fmt(trace['firstWait'])} ms, then twice as long each time."),
        ("healthy", f"A healthy request is answered after {fmt(healthy['shipped']['elapsed'])} ms. One attempt, either way: the deadline changes nothing here."),
        ("second", f"The first attempt times out at {fmt(first_try[1])} ms. After a wait of {fmt(second_try[0] - first_try[1])} ms, {fmt(deadline - second_try[0])} ms "
                   f"are left, so with the deadline the second attempt may take {fmt(deadline - second_try[0])} ms where it had {fmt(timeout)} as shipped. "
                   f"It needs {fmt(second_try[1] - second_try[0])}, and the answer is the same."),
        ("late", f"As shipped, the third request is answered at {fmt(third['shipped']['elapsed'])} ms, when its caller has been gone for "
                 f"{fmt(third['shipped']['elapsed'] - deadline)} ms. Its attempts spent {fmt(third['shipped']['late'])} ms working after the deadline."),
        ("cut", f"With the deadline, the second attempt is cut at {fmt(third['shared']['elapsed'])} ms, and no third attempt starts. The request gives up when its caller does."),
        ("down", f"With the model down, the request as shipped makes {len(down['shipped']['log'])} attempts and gives up at {fmt(down['shipped']['elapsed'])} ms, "
                 f"with {fmt(down['shipped']['late'])} ms of work after the deadline. With the deadline it stops at {fmt(down['shared']['elapsed'])} ms."),
        ("totals", f"For the {len(trace['requests'])} requests: {totals['inTimeShared']} answers in time either way, and {fmt(totals['lateShipped'])} ms of work "
                   f"after the deadline as shipped against {fmt(totals['lateShared'])} ms with the deadline."),
        ("practice", f"Practice variation: keep {fmt(reserve)} ms for a fallback answer. The attempts then share {fmt(deadline - reserve)} ms, and "
                     f"{practice['fallbacks']} requests end with a fallback where {practice['nothing']} ended with nothing. {practice['lost']} of them had a real "
                     f"answer without the reserve."),
    ]
    return [(kind, DURATION[kind], caption) for kind, caption in texts]


def layout_of(run, trace, shares):
    """How the model draws one run: for each attempt the time it was allowed, as shipped the full timeout and with the
    deadline no more than what was left, and its parts before and after the deadline."""
    deadline, timeout = trace["deadline"], trace["timeout"]
    out = []
    for start, end, _ in run["log"]:
        parts = []
        if min(end, deadline) > start:
            parts.append((start, min(end, deadline)))
        if end > max(start, deadline):
            parts.append((max(start, deadline), end))
        out.append({"window_end": min(start + timeout, deadline) if shares else start + timeout, "parts": parts})
    return out


def clock_most(index, side):
    """The longest run the steps can play at CLOCK ms a second and have its result in, a rest before what comes after
    it: the run with the deadline in the same step, or the end of the step. JavaScript's Math.round is floor(x + 0.5)."""
    kind, start = PLAN[index][side]
    other_kind, other_start = PLAN[index]["shared"]
    before = side == "shipped" and other_kind == kind and other_start > start
    due = other_start - 0.3 - REST if before else DURATION[kind] - REST
    return math.floor((due - start - 0.4) * CLOCK + 0.5)


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, FIELDS):
        return "fields"
    if not all(whole(data[key]) for key in FIELDS[:4]):
        return "settings"
    data = normalized(data)
    timeout, first_wait, deadline, reserve, requests = (data[key] for key in FIELDS)
    if not (isinstance(requests, list) and len(requests) == REQUEST_COUNT and all(keyed(request, REQUEST_FIELDS) for request in requests)):
        return "requests"
    names = [request["name"] for request in requests]
    if not all(isinstance(name, str) and NAME.fullmatch(name) for name in names):
        return "names"
    if any(len(name) > NAME_MAX for name in names):
        return "name length"
    if len(set(names)) != REQUEST_COUNT:
        return "distinct names"
    tries = [request["attempts"] for request in requests]
    if not all(isinstance(attempts, list) and 1 <= len(attempts) <= ATTEMPTS_MAX and all(whole(needed) for needed in attempts) for attempts in tries):
        return "attempts"
    if timeout + first_wait >= deadline:
        return "second starts"
    left = deadline - timeout - first_wait
    if left >= timeout:
        return "deadline cuts"
    if reserve >= deadline:
        return "reserve"
    healthy, second, third, down = tries
    if not (len(healthy) == 1 and healthy[0] <= timeout):
        return "healthy"
    if not (len(second) == 2 and second[0] > timeout and second[1] <= left):
        return "second"
    if not (len(third) >= 3 and all(needed > timeout for needed in third[:-1]) and third[-1] <= timeout):
        return "third"
    if not (len(down) >= 2 and all(needed > timeout for needed in down)):
        return "down"
    trace = derive_trace(data)
    runs = [(index, side, request[side]) for index, request in enumerate(trace["requests"]) for side in ("shipped", "shared")]
    if any(run["elapsed"] > clock_most(index, side) for index, side, run in runs):
        return "clock"
    axis = max(max(request["shipped"]["elapsed"], request["shared"]["elapsed"]) for request in trace["requests"])
    layouts = [layout_of(run, trace, side == "shared") for _, side, run in runs]
    if max(attempt["window_end"] for layout in layouts for attempt in layout) > axis:
        return "outline"
    scale = (AXIS_END - AXIS_X) / axis
    for layout in layouts:
        for attempt in layout:
            for start, end in attempt["parts"]:
                if (end - start) * scale - len(fmt(end - start)) * CHAR < 2 * PAD:
                    return "numbers"
    if any(len(caption) / seconds > PACE for _, seconds, caption in captions_of(trace)):
        return "captions pace"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


GONE = object()


def lesson_input():
    return json.loads((FIXTURES / "requests.json").read_text(encoding="utf-8"))


def changed(data, changes):
    """The input with changes made: a change sets the value at a path of names and places, or with GONE takes the name away."""
    for path, value in changes:
        holder = data
        for part in path[:-1]:
            holder = holder[part]
        if value is GONE:
            del holder[path[-1]]
        else:
            holder[path[-1]] = value
    return data


def edited(*changes):
    return changed(lesson_input(), changes)


def tried(*changes):
    """The lesson's input with the attempts of requests changed: each change is a request's place and its attempts."""
    return edited(*[(("requests", place, "attempts"), attempts) for place, attempts in changes])


def set_to(timeout, first_wait, deadline, *changes):
    """The lesson's input with other settings, and the attempts of requests changed as tried() changes them."""
    return changed(tried(*changes), [(("timeout",), timeout), (("firstWait",), first_wait), (("deadline",), deadline)])


def limit_cases():
    """The inputs at the edges of the figure's limits, each with the keys of the limits it breaks: the first, or none.
    The node suite builds the same inputs and checks the model refuses each at the first key, with its reason."""
    requests = lesson_input()["requests"]
    down = [60000, 60000, 60000, 60000]
    longest = ["a cached answer, very fast", "one cold start, then warm!", "two cold starts, then warm", "the provider is down again"]
    return [
        ("the lesson's requests", lesson_input(), []),
        ("the lesson's requests with every number written with a decimal point", json.loads(re.sub(r"(\d)([,\]}])", r"\1.0\2", json.dumps(lesson_input()))), []),
        # The input and its settings.
        ("an input without a reserve", edited((("reserve",), GONE)), ["fields"]),
        ("an input with a further field", edited((("gateway",), "chat")), ["fields"]),
        ("an input with a further field in place of the reserve", edited((("reserve",), GONE), (("fallback",), 300)), ["fields"]),
        ("the requests alone, without the settings", lesson_input()["requests"], ["fields"]),
        ("no input at all", None, ["fields"]),
        ("a timeout of 0 ms", edited((("timeout",), 0)), ["settings"]),
        ("a first wait of 200.5 ms", edited((("firstWait",), 200.5)), ["settings"]),
        ("a deadline of 100,000 ms", edited((("deadline",), 100000)), ["settings"]),
        ("a deadline written as text", edited((("deadline",), "3000")), ["settings"]),
        ("a reserve of true", edited((("reserve",), True)), ["settings"]),
        ("a timeout of null", edited((("timeout",), None)), ["settings"]),
        ("a reserve of -300 ms", edited((("reserve",), -300)), ["settings"]),
        # The requests and their names.
        ("three requests", edited((("requests",), requests[:3])), ["requests"]),
        ("five requests", edited((("requests",), requests + [{"name": "slow once more", "attempts": [5000, 700]}])), ["requests"]),
        ("a request without its attempts", edited((("requests", 0, "attempts"), GONE)), ["requests"]),
        ("a request with a further field", edited((("requests", 1, "region"), "eu")), ["requests"]),
        ("the requests as a record of names", edited((("requests",), {request["name"]: request["attempts"] for request in requests})), ["requests"]),
        ("a request written as a list", edited((("requests", 2), ["slow twice, then fast", [5000, 5000, 500]])), ["requests"]),
        ("an empty name", edited((("requests", 0, "name"), "")), ["names"]),
        ("a name with two spaces in a row", edited((("requests", 1, "name"), "slow,  then fast")), ["names"]),
        ("a name that ends in a space", edited((("requests", 3, "name"), "down ")), ["names"]),
        ("a name with a tab", edited((("requests", 3, "name"), "model\tdown")), ["names"]),
        ("a name with an accent", edited((("requests", 0, "name"), "r\u00e9ponse")), ["names"]),
        ("a name that is a number", edited((("requests", 0, "name"), 7)), ["names"]),
        ("a name of 26 characters", edited((("requests", 2, "name"), "slow twice, and then fast!")), []),
        ("a name of 27 characters", edited((("requests", 2, "name"), "slow twice, and then fast!!")), ["name length"]),
        ("every name of 26 characters", changed(lesson_input(), [(("requests", place, "name"), name) for place, name in enumerate(longest)]), []),
        ("two requests of the same name", edited((("requests", 3, "name"), "healthy")), ["distinct names"]),
        ("names that differ only in case", edited((("requests", 3, "name"), "Healthy")), []),
        # The attempts.
        ("a request without attempts", tried((0, [])), ["attempts"]),
        ("a request of five attempts", tried((3, down + [60000])), ["attempts"]),
        ("an attempt of 0 ms", tried((1, [5000, 0])), ["attempts"]),
        ("an attempt of 100,000 ms", tried((3, [100000, 60000, 60000, 60000])), ["attempts"]),
        ("an attempt of 99,999 ms", tried((3, [99999, 60000, 60000, 60000])), []),
        ("an attempt of 600.5 ms", tried((0, [600.5])), ["attempts"]),
        ("an attempt written as text", tried((0, ["600"])), ["attempts"]),
        ("an attempt of true", tried((0, [True])), ["attempts"]),
        ("attempts written as a number", tried((0, 600)), ["attempts"]),
        ("attempts written as text", tried((0, "600")), ["attempts"]),
        # The settings, as the captions tell them.
        ("a wait that ends at the deadline", edited((("firstWait",), 1000)), ["second starts"]),
        ("a wait that ends 1 ms before the deadline", edited((("firstWait",), 999)), ["second"]),
        ("a deadline that leaves the second attempt all its timeout", edited((("deadline",), 4200)), ["deadline cuts"]),
        ("a deadline that leaves the second attempt 1 ms less than its timeout", edited((("deadline",), 4199)), ["numbers"]),
        ("a reserve as long as the deadline", edited((("reserve",), 3000)), ["reserve"]),
        ("a reserve 1 ms short of the deadline", edited((("reserve",), 2999)), []),
        ("a reserve of 1 ms", edited((("reserve",), 1)), []),
        # The four requests, as the captions tell them.
        ("a healthy request of two attempts", tried((0, [600, 600])), ["healthy"]),
        ("a healthy request whose attempt times out", tried((0, [2001])), ["healthy"]),
        ("a second request answered at once", tried((1, [700])), ["second"]),
        ("a second request whose first attempt answers", tried((1, [2000, 700])), ["second"]),
        ("a second request that needs 1 ms more than is left", tried((1, [5000, 801])), ["second"]),
        ("a second request that needs all that is left", tried((1, [5000, 800])), []),
        ("a second request with an attempt it never makes", tried((1, [5000, 700, 700])), ["second"]),
        ("a second request of three attempts", tried((1, [5000, 5000, 700])), ["second"]),
        ("a third request answered on its second attempt", tried((2, [5000, 500])), ["third"]),
        ("a third request whose second attempt answers", tried((2, [5000, 500, 500])), ["third"]),
        ("a third request whose second attempt takes all its timeout", tried((2, [5000, 2000, 500])), ["third"]),
        ("a third request whose last attempt times out", tried((2, [5000, 5000, 2001])), ["third"]),
        ("a third request whose last attempt takes all its timeout", tried((2, [5000, 5000, 2000])), []),
        ("a third request answered on its fourth attempt", tried((2, [5000, 5000, 5000, 500])), []),
        ("a model down for one attempt", tried((3, [60000])), ["down"]),
        ("a model that answers the last attempt", tried((3, [60000, 60000, 60000, 2000])), ["down"]),
        ("a model down for three attempts", tried((3, [60000, 60000, 60000])), []),
        # The runs, as the steps play them.
        ("a healthy request answered at its timeout", set_to(900, 200, 1500, (0, [900]), (1, [5000, 300]), (2, [5000, 5000, 500])), []),
        ("a healthy request answered at 900 ms", tried((0, [900])), []),
        ("a healthy request answered at 901 ms", tried((0, [901])), ["clock"]),
        ("a second request answered at 3,300 ms", set_to(2400, 200, 3500, (2, [5000, 5000, 600])), []),
        ("a second request answered at 3,301 ms", set_to(2400, 200, 3500, (1, [5000, 701]), (2, [5000, 5000, 600])), ["clock"]),
        ("a third request answered at 10,800 ms", set_to(2000, 400, 3000, (1, [5000, 600]), (2, [5000, 5000, 5000, 2000])), []),
        ("a third request answered at 10,807 ms", set_to(2000, 401, 3001, (1, [5000, 600]), (2, [5000, 5000, 5000, 2000])), ["clock"]),
        ("a model given up at 11,400 ms", set_to(2500, 200, 3300, (1, [5000, 600]), (2, [5000, 5000, 600])), []),
        ("a model given up at 11,407 ms", set_to(2500, 201, 3300, (1, [5000, 599]), (2, [5000, 5000, 600])), ["clock"]),
        # The figure.
        ("a model down for two attempts", tried((3, [60000, 60000])), ["outline"]),
        ("a third request answered on its fourth attempt and a model down for three", tried((2, [5000, 5000, 5000, 500]), (3, [60000, 60000, 60000])), ["outline"]),
        ("an outline that ends where the axis does", tried((2, [5000, 5000, 2000]), (3, [60000, 60000])), []),
        ("an outline 1 ms past the axis", tried((2, [5000, 5000, 1999]), (3, [60000, 60000])), ["outline"]),
        ("a healthy request of 465 ms", tried((0, [465])), []),
        ("a healthy request of 464 ms", tried((0, [464])), ["numbers"]),
        ("a second attempt of 50 ms", tried((1, [5000, 50])), ["numbers"]),
    ]


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on requests.json and replays
    expected-trace.json; both are pinned to the lesson files here, so the
    picture cannot drift."""

    def test_requests_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "requests.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"timeout": ATTEMPT_TIMEOUT, "firstWait": FIRST_WAIT, "deadline": DEADLINE, "reserve": practice_answer.RESERVE,
                                   "requests": [{"name": name, "attempts": attempts} for name, attempts in REQUESTS.items()]})

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual(trace["totals"], {"inTimeShipped": 2, "inTimeShared": 2, "lateShipped": 6900, "lateShared": 0})
        self.assertEqual(trace["practice"], {"fallbacks": 3, "nothing": 2, "lost": 1})
        self.assertEqual([(entry["shipped"]["elapsed"], entry["shared"]["elapsed"], entry["fallback"]["elapsed"]) for entry in trace["requests"]],
                         [(600, 600, 600), (2900, 2900, 3000), (5100, 3000, 3000), (9400, 3000, 3000)])
        for entry in trace["requests"]:
            for side in ("shipped", "shared", "fallback"):
                for start, end, result in entry[side]["log"]:
                    self.assertTrue(0 <= start < end and result in ("answered", OUT))


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further inputs, and turns away any input it could not draw truthfully.
    These pin both further inputs to the lesson's functions, and the limits to their edges."""

    def claims_hold(self, data, trace, what):
        """What the captions say of an input, checked against its requests walked through time apart from the trace
        (lesson_support.walked, every number of the input scaled so that one tick of the walk is one millisecond or a
        whole number of them): the healthy request is answered by its one attempt, the same either way; the second
        request's first attempt times out at the timeout, after the first wait less than an attempt may take is left,
        and its second attempt answers in that, the same as shipped; as shipped the third request is answered after
        the deadline, with work after it, and with the deadline its second attempt is cut there and no third starts;
        every attempt of the model that is down times out, two or more as shipped, which gives up after the deadline
        with work after it, and with the deadline stops there; two answers in time either way; and with the reserve
        the two that ended with nothing end with a fallback, every attempt over by the deadline less the reserve."""
        data = normalized(data)
        timeout, first_wait, deadline, reserve = data["timeout"], data["firstWait"], data["deadline"], data["reserve"]
        attempts_of = [request["attempts"] for request in data["requests"]]
        scale = TICK // math.gcd(TICK, math.gcd(timeout, first_wait, deadline, reserve, *(needed for attempts in attempts_of for needed in attempts)))

        def walk(attempts, until=None):
            run = walked([needed * scale for needed in attempts], timeout * scale, first_wait * scale, None if until is None else until * scale)
            return {"outcome": run["outcome"], "elapsed": run["elapsed"] // scale, "log": [(start // scale, end // scale, result) for start, end, result in run["log"]]}

        def late(run):
            return sum(max(0, end - max(start, deadline)) for start, end, _ in run["log"])

        runs = [(walk(attempts), walk(attempts, deadline), walk(attempts, deadline - reserve)) for attempts in attempts_of]
        (healthy, healthy_cut, _), (second, second_cut, _), (third, third_cut, _), (down, down_cut, _) = runs
        self.assertTrue(healthy["outcome"] == "answered" and len(healthy["log"]) == 1 and healthy_cut == healthy, f"{what}: the healthy request is answered by its one attempt, the same either way")
        left = deadline - timeout - first_wait
        self.assertTrue(0 < left < timeout, f"{what}: after the first attempt and its wait less than an attempt may take is left")
        self.assertEqual(second_cut["log"], [(0, timeout, OUT), (timeout + first_wait, timeout + first_wait + attempts_of[1][1], "answered")], what)
        self.assertEqual(second, second_cut, f"{what}: the answer is the same as shipped")
        self.assertTrue(third["outcome"] == "answered" and third["elapsed"] > deadline and late(third) > 0 and third["log"][1][1] > deadline, f"{what}: the third request is late as shipped")
        self.assertEqual(third_cut, {"outcome": "gave up", "elapsed": deadline, "log": [(0, timeout, OUT), (timeout + first_wait, deadline, OUT)]}, f"{what}: and cut at the deadline with it")
        self.assertTrue(len(down["log"]) == len(attempts_of[3]) >= 2 and all(result == OUT for _, _, result in down["log"]), f"{what}: every attempt of the model that is down times out")
        self.assertTrue(down["outcome"] == "gave up" and down["elapsed"] > deadline and late(down) > 0, what)
        self.assertEqual((down_cut["outcome"], down_cut["elapsed"]), ("gave up", deadline), what)
        for side in (0, 1):
            self.assertEqual([run[side]["outcome"] == "answered" and run[side]["elapsed"] <= deadline for run in runs], [True, True, False, False], f"{what}: two answers in time either way")
        self.assertTrue(all(kept["outcome"] == "gave up" for _, _, kept in runs[2:]), f"{what}: the two that ended with nothing end with a fallback")
        for _, _, kept in runs:
            self.assertTrue(all(end <= deadline - reserve for _, end, _ in kept["log"]), what)
        for (walked_shipped, walked_cut, walked_kept), entry in zip(runs, trace["requests"]):
            self.assertEqual(shown(walked_shipped), {key: entry["shipped"][key] for key in ("outcome", "elapsed", "log")}, what)
            self.assertEqual(shown(walked_cut), {key: entry["shared"][key] for key in ("outcome", "elapsed", "log")}, what)
            self.assertEqual((entry["shipped"]["late"], entry["shared"]["late"]), (late(walked_shipped), 0), what)
            self.assertEqual(entry["fallback"]["log"], shown(walked_kept)["log"], what)

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further inputs (alternate-inputs.json): a translation API, whose
        caller waits 3.6 seconds and whose attempts may take 2.5 seconds each, and a voice assistant, whose caller
        waits 4 seconds and whose attempts may take 2.2 seconds each. Each trace (alternate-traces.json) is what the
        real functions give with the input's settings, every run is the one found by walking the request through
        time, and the captions say what was measured."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = json.loads((FIXTURES / "requests.json").read_text(encoding="utf-8"))
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own requests are traced as before")
        lesson_settings = (solution.ATTEMPT_TIMEOUT, solution.FIRST_WAIT, practice_answer.ATTEMPT_TIMEOUT, practice_answer.FIRST_WAIT)
        self.assertEqual(lesson_settings, (2000, 200, 2000, 200), "and the lesson's settings are put back after each")
        with self.assertRaises(TypeError):
            derive_trace({**inputs[0], "requests": [{"name": "text", "attempts": ["600"]}]})
        self.assertEqual((solution.ATTEMPT_TIMEOUT, solution.FIRST_WAIT, practice_answer.ATTEMPT_TIMEOUT, practice_answer.FIRST_WAIT), lesson_settings, "even after an error")
        for data, trace in zip([own, *inputs], [derive_trace(), *traces]):
            self.assertEqual(limits_broken(data), [])
            self.claims_hold(data, trace, data["requests"][0]["name"])
        self.assertEqual([[(len(entry["shipped"]["log"]), entry["shipped"]["elapsed"], entry["shipped"]["late"], entry["shared"]["outcome"], entry["shared"]["elapsed"],
                            entry["fallback"]["outcome"]) for entry in trace["requests"]] for trace in traces],
                         [[(1, 700, 0, "answered", 700, "answered"), (2, 3100, 0, "answered", 3100, "answered"), (3, 6500, 2700, "gave up", 3600, "fallback"), (3, 7800, 4000, "gave up", 3600, "fallback")],
                          [(1, 800, 0, "answered", 800, "answered"), (2, 3150, 0, "answered", 3150, "fallback"), (4, 9550, 4050, "gave up", 4000, "fallback"), (4, 10550, 5050, "gave up", 4000, "fallback")]])
        self.assertEqual([(trace["totals"], trace["practice"]) for trace in traces],
                         [({"inTimeShipped": 2, "inTimeShared": 2, "lateShipped": 6700, "lateShared": 0}, {"fallbacks": 2, "nothing": 2, "lost": 0}),
                          ({"inTimeShipped": 2, "inTimeShared": 2, "lateShipped": 9100, "lateShared": 0}, {"fallbacks": 3, "nothing": 2, "lost": 1})])
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        self.assertEqual(captions_of(derive_trace())[2][2], "The first attempt times out at 2,000 ms. After a wait of 200 ms, 800 ms are left, so with the deadline the second "
                                                            "attempt may take 800 ms where it had 2,000 as shipped. It needs 700, and the answer is the same.", "the lesson's own caption is as before")
        for trace in traces:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. One limit stands behind the others and refuses
        nothing they let through, as the next test shows."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (81, 81))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 19)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS) - {"captions pace"}, "every limit but one refuses an input first")
        # Numbers written 2000.0 are the lesson's, as JavaScript reads them.
        self.assertEqual(derive_trace(drawn["the lesson's requests with every number written with a decimal point"]), derive_trace())
        # Where the two languages part, the limits refuse the input in both: Python's True is the number 1, but true is
        # no number in JavaScript. JavaScript's Math.round rounds a half up, where Python's round goes to the even
        # number, so the clocks of the steps are found the way JavaScript rounds.
        self.assertEqual((True == 1, isinstance(True, int), round(0.5), math.floor(0.5 + 0.5)), (True, True, 0, 1))
        self.assertEqual([clock_most(index, side) for index in range(4) for side in ("shipped", "shared")], [900, 3900, 3300, 5700, 10800, 9600, 11400, 11400])
        for name, data in drawn.items():
            with self.subTest(name):
                self.claims_hold(data, derive_trace(data), name)

    def test_the_limit_that_stands_behind_the_others_refuses_nothing_they_let_through(self):
        """The model checks that no caption is read faster than 60 characters a second, and that cannot refuse an
        input the other limits let through. Every number a caption writes is a count of at most four requests or
        attempts, or a number of milliseconds of at most 22,800: no run lasts more than 11,400 ms by the clocks the
        steps play, and the work after the deadline of all four requests is at most twice that. So no number has more
        than six characters, and the words around them are the lesson's for every input. With every number written in
        six characters the captions would be read at no more than 47.61 characters a second, the practice's the
        fastest, then the second step's at 46.67."""
        number = re.compile(r"\d{1,3}(?:,\d{3})*")
        own = captions_of(derive_trace())
        paces = {kind: len(number.sub("n" * 6, caption)) / seconds for kind, seconds, caption in own}
        self.assertEqual(max(paces, key=paces.get), "practice")
        self.assertEqual((round(paces["practice"], 2), round(paces["second"], 2)), (47.61, 46.67))
        words = [number.sub("n" * 6, caption) for _, _, caption in own]
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        for name, data in [*[(data["requests"][0]["name"], data) for data in inputs], *[(name, data) for name, data, keys in limit_cases() if not keys]]:
            captions = captions_of(derive_trace(data))
            self.assertEqual([number.sub("n" * 6, caption) for _, _, caption in captions], words, f"{name}: the words are the lesson's")
            for _, seconds, caption in captions:
                self.assertTrue(all(len(found) <= 6 for found in number.findall(caption)), name)
                self.assertLessEqual(len(caption) / seconds, paces["practice"] + 1e-9, name)


if __name__ == "__main__":
    unittest.main()
