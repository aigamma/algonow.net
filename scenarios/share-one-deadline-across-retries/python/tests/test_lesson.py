"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every run is compared with a
request walked through time one tick after another (lesson_support.py). The
seeded property checks and the measurement of what shipped live beside this
file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone, walked
from shared_deadline import practice_answer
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


def derive_trace():
    """Everything the animation needs, from the real functions: the settings,
    and for every request its run as shipped, with the deadline, and with the
    practice answer's reserve, each with its outcome, when it ended, and its
    attempts, whether the answer came in time and how much work came after
    the deadline, then the totals and the three counts the practice file
    prints. The animation's JavaScript port must reproduce this exactly."""
    reserve = practice_answer.RESERVE
    requests = []
    totals = {"inTimeShipped": 0, "inTimeShared": 0, "lateShipped": 0, "lateShared": 0}
    practice = {"fallbacks": 0, "nothing": 0, "lost": 0}
    for name, attempts in REQUESTS.items():
        shipped = run_shipped(attempts)
        shared = run_with_deadline(attempts, DEADLINE)
        kept = practice_answer.run_with_fallback(attempts, DEADLINE, reserve)
        requests.append({
            "name": name,
            "shipped": {**shown(shipped), "inTime": in_time(shipped, DEADLINE), "late": late_work(shipped, DEADLINE)},
            "shared": {**shown(shared), "inTime": in_time(shared, DEADLINE), "late": late_work(shared, DEADLINE)},
            "fallback": shown(kept),
        })
        totals["inTimeShipped"] += in_time(shipped, DEADLINE)
        totals["inTimeShared"] += in_time(shared, DEADLINE)
        totals["lateShipped"] += late_work(shipped, DEADLINE)
        totals["lateShared"] += late_work(shared, DEADLINE)
        practice["fallbacks"] += kept["outcome"] == "fallback"
        practice["nothing"] += shared["outcome"] == "gave up"
        practice["lost"] += shared["outcome"] == "answered" and kept["outcome"] == "fallback"
    return {"timeout": ATTEMPT_TIMEOUT, "firstWait": FIRST_WAIT, "deadline": DEADLINE, "reserve": reserve, "requests": requests, "totals": totals, "practice": practice}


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


if __name__ == "__main__":
    unittest.main()
