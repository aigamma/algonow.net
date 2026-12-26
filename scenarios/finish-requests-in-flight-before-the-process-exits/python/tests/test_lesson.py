"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every outcome and every exit
is compared with a process that is played second by second
(lesson_support.py). The seeded deploys and the measurement of what shipped
live beside this file in test_measurements.py."""
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, played, run_alone, run_source_alone
from drain_first import practice_answer, starter
from drain_first.solution import GRACE, REQUESTS, STOP, at_once, cut_off, drained, exit_second

SHIPPED = ["finished", "finished", "cut off at 20", "finished", "cut off at 20", "cut off at 20", "sent elsewhere", "sent elsewhere"]
DRAINED = ["finished", "finished", "finished", "finished", "finished", "cut off at 50", "sent elsewhere", "sent elsewhere"]
WITH_NOTICE = ["finished", "finished", "finished", "finished", "finished", "cut off at 50", "finished", "sent elsewhere"]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_eight_requests_a_signal_at_second_20_and_30_seconds_of_grace(self):
        self.assertEqual([len(REQUESTS), REQUESTS == sorted(REQUESTS), STOP, GRACE, [request for request in REQUESTS if request[0] < STOP < request[0] + request[1]], [request for request in REQUESTS if request[0] >= STOP]],
                         [8, True, 20, 30, [(9, 20), (16, 30), (18, 60)], [(22, 6), (26, 10)]], "three requests are in flight at the signal, and two arrive after it")
        self.assertEqual([arrives + takes for arrives, takes in REQUESTS], [12, 13, 29, 18, 46, 78, 28, 36])

    def test_two_names_from_a_pair_and_a_number_kept_between_two_limits(self):
        arrives, takes = (9, 20)
        outcomes = ["finished"]
        outcomes.append("cut off at 20")
        self.assertEqual([arrives, takes, arrives + takes, min(29, 50), min(78, 50), max(20, min(78, 50)), max(20, min(12, 50)), f"cut off at {20 + 30}", "cut off at 50".startswith("cut off"), "finished".startswith("cut off"), outcomes[-1], outcomes.count("finished")],
                         [9, 20, 29, 29, 50, 50, 20, "cut off at 50", True, False, "cut off at 20", 1], "min holds a number down to a limit, and max holds it up to one")
        self.assertEqual([f"{9:<9}{20:<7}{29:<6}{'finished':<16}|", [(a, b, c) for a, b, c in zip([1, 2], "xy", [True, False])]], ["9        20     29    finished        |", [(1, "x", True), (2, "y", False)]])

    def test_what_shipped_cuts_off_every_request_that_is_in_flight_at_the_signal(self):
        self.assertEqual([at_once(request, STOP) for request in REQUESTS], SHIPPED)
        self.assertEqual([at_once((20, 5), 20), at_once((19, 1), 20), at_once((19, 2), 20), at_once((0, 20), 20), at_once((0, 21), 20), at_once((0, 5), 0)], ["sent elsewhere", "finished", "cut off at 20", "finished", "cut off at 20", "sent elsewhere"],
                         "a request that arrives at the second of the signal is sent elsewhere, and one that ends at that second has finished")

    def test_drained_lets_a_request_in_flight_finish_when_it_ends_within_the_grace(self):
        self.assertEqual([drained(request, STOP, GRACE) for request in REQUESTS], DRAINED)
        self.assertEqual([drained((0, 50), 20, 30), drained((0, 51), 20, 30), drained((19, 31), 20, 30), drained((19, 32), 20, 30), drained((20, 1), 20, 30), drained((49, 1), 20, 30), drained((18, 60), 20, 1000)], ["finished", "cut off at 50", "finished", "cut off at 50", "sent elsewhere", "sent elsewhere", "finished"],
                         "a request that ends at the last second of the grace has finished")
        for request in REQUESTS + [(0, 20), (19, 1), (20, 1), (0, 1000)]:
            self.assertEqual(drained(request, STOP, 0), at_once(request, STOP), "with no grace a drain is what shipped")

    def test_exit_second_is_the_end_of_the_last_request_in_flight_and_the_end_of_the_grace_at_the_latest(self):
        self.assertEqual([exit_second(REQUESTS, STOP, grace) for grace in (0, 5, 9, 10, 26, 30, 57, 58, 59, 1000)], [20, 25, 29, 30, 46, 50, 77, 78, 78, 78])
        self.assertEqual([exit_second([], 20, 30), exit_second([(0, 5), (3, 10)], 20, 30), exit_second([(25, 100)], 20, 30), exit_second([(19, 1)], 20, 30), exit_second([(19, 2)], 20, 30), exit_second([(0, 10 ** 9)], 20, 30)], [20, 20, 20, 20, 21, 50],
                         "nothing in flight, or only requests that arrive after the signal: the process exits at the signal; a request that never ends holds it to the end of the grace")

    def test_cut_off_counts_the_requests_that_were_cut_off(self):
        self.assertEqual([cut_off(SHIPPED), cut_off(DRAINED), cut_off([]), cut_off(["finished", "sent elsewhere", "refused"]), cut_off(["cut off at 20", "cut off at 50"])], [3, 1, 0, 0, 2])

    def test_the_outcomes_and_the_exit_are_those_of_a_process_played_second_by_second(self):
        for stop in (0, 5, 12, 13, 20, 29, 46, 100):
            for grace in (0, 1, 5, 10, 26, 30, 58, 200):
                self.assertEqual(([drained(request, stop, grace) for request in REQUESTS], exit_second(REQUESTS, stop, grace)), played(REQUESTS, stop, grace), (stop, grace))
            self.assertEqual([at_once(request, stop) for request in REQUESTS], played(REQUESTS, stop, 0)[0], stop)

    def test_as_shipped_three_requests_are_cut_off_and_with_a_drain_one(self):
        shipped = [at_once(request, STOP) for request in REQUESTS]
        ruled = [drained(request, STOP, GRACE) for request in REQUESTS]
        self.assertEqual([cut_off(shipped), cut_off(ruled), exit_second(REQUESTS, STOP, 0), exit_second(REQUESTS, STOP, GRACE), [request for request, outcome in zip(REQUESTS, ruled) if outcome.startswith("cut off")]], [3, 1, 20, 50, [(18, 60)]])

    def test_a_drain_changes_only_requests_that_were_cut_off_and_more_grace_never_cuts_more(self):
        before = None
        for grace in (0, 5, 10, 30, 60, 120):
            ruled = [drained(request, STOP, grace) for request in REQUESTS]
            for request, outcome in zip(REQUESTS, ruled):
                if outcome != at_once(request, STOP):
                    self.assertTrue(at_once(request, STOP).startswith("cut off") and outcome in ("finished", f"cut off at {STOP + grace}"), (request, grace))
            if before is not None:
                self.assertLessEqual(cut_off(ruled), before)
            before = cut_off(ruled)
        self.assertEqual([cut_off([drained(request, STOP, grace) for request in REQUESTS]) for grace in (0, 8, 9, 25, 26, 57, 58)], [3, 3, 2, 2, 1, 1, 0])

    def test_the_rule_has_its_limits(self):
        self.assertEqual([drained((18, 60), STOP, GRACE), (STOP + GRACE) - 18, STOP - 18], ["cut off at 50", 32, 2], "a request that needs longer than the grace is cut all the same, after 32 seconds of work where it was 2")
        self.assertEqual([exit_second([(19, 10 ** 9)], STOP, GRACE), exit_second([(19, 10 ** 9), (0, 5)], STOP, 3600)], [50, 3620], "a request that never ends holds the process for the whole grace, however long that is")
        self.assertEqual([drained((20, 1), STOP, GRACE), drained((21, 1), STOP, GRACE)], ["sent elsewhere", "sent elsewhere"], "the file takes it that the balancer sends nothing more from the second of the signal on")

    def test_inputs_are_not_modified(self):
        before = list(REQUESTS)
        requests = list(REQUESTS)
        for request in requests:
            at_once(request, STOP)
            drained(request, STOP, GRACE)
        exit_second(requests, STOP, GRACE)
        outcomes = [drained(request, STOP, GRACE) for request in requests]
        cut_off(outcomes)
        self.assertEqual([requests, REQUESTS, outcomes], [before, before, DRAINED])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its drained replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def drained(request, stop, grace, notice):")
        end = source.index("def cut_off(outcomes):")
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a request that arrives 2 seconds after the signal is taken: 'finished'; got 'refused'\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        shipped = [starter.drained(request, starter.STOP, starter.GRACE, starter.NOTICE) for request in starter.REQUESTS]
        self.assertEqual([shipped, shipped.count("refused"), shipped == played(starter.REQUESTS, starter.STOP, starter.GRACE, notice=starter.NOTICE, refuse=True)[0]], [DRAINED[:6] + ["refused", "sent elsewhere"], 1, True],
                         "as shipped the request that arrives 2 seconds after the signal is refused")

    def test_starter_check_catches_a_version_that_takes_requests_only_in_the_first_second_after_the_signal(self):
        body = '''def drained(request, stop, grace, notice):
    arrives, takes = request
    if arrives >= stop + notice:
        return "sent elsewhere"
    if arrives > stop + 1:
        return "refused"
    if arrives + takes <= stop + grace:
        return "finished"
    return f"cut off at {stop + grace}"'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a request that arrives 2 seconds after the signal is taken: 'finished'; got 'refused'")

    def test_starter_check_catches_a_version_that_takes_a_request_at_the_end_of_the_notice(self):
        body = '''def drained(request, stop, grace, notice):
    arrives, takes = request
    if arrives > stop + notice:
        return "sent elsewhere"
    if arrives + takes <= stop + grace:
        return "finished"
    return f"cut off at {stop + grace}"'''
        self.assertEqual(self.first_line_of(body), "NOT OK: at 5 seconds the balancer has stopped sending: 'sent elsewhere'; got 'finished'")

    def test_starter_check_catches_a_version_that_gives_a_late_request_a_grace_of_its_own(self):
        body = '''def drained(request, stop, grace, notice):
    arrives, takes = request
    if arrives >= stop + notice:
        return "sent elsewhere"
    if arrives >= stop:
        return "finished" if takes <= grace + notice else f"cut off at {arrives + grace}"
    if arrives + takes <= stop + grace:
        return "finished"
    return f"cut off at {stop + grace}"'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the grace counts from the signal for every request: 'cut off at 50'; got 'cut off at 54'")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def drained(request, stop, grace, notice):
    arrives, takes = request
    taken = arrives < stop + notice
    last = stop + grace
    if not taken:
        return "sent elsewhere"
    return "finished" if arrives + takes <= last else "cut off at " + str(last)'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_takes_a_request_that_arrives_while_the_balancer_still_sends(self):
        take = practice_answer.drained
        self.assertEqual([practice_answer.REQUESTS, practice_answer.STOP, practice_answer.GRACE, practice_answer.NOTICE, starter.REQUESTS, starter.NOTICE], [REQUESTS, STOP, GRACE, 5, REQUESTS, 5], "the practice has the requests, the signal, and the grace of the worked example")
        outcomes = [take(request, STOP, GRACE, 5) for request in REQUESTS]
        self.assertEqual([outcomes, outcomes.count("refused"), practice_answer.cut_off(outcomes)], [WITH_NOTICE, 0, 1])
        self.assertEqual([take((22, 6), 20, 30, 5), take((24, 26), 20, 30, 5), take((24, 27), 20, 30, 5), take((25, 1), 20, 30, 5), take((20, 1), 20, 30, 5), take((20, 1), 20, 30, 0), take((19, 1), 20, 30, 5), take((24, 40), 20, 30, 5)],
                         ["finished", "finished", "cut off at 50", "sent elsewhere", "finished", "sent elsewhere", "finished", "cut off at 50"], "with no notice it is the rule of the worked example")
        for notice in (0, 1, 5, 10):
            for grace in (10, 30, 100):
                self.assertEqual([take(request, STOP, grace, notice) for request in REQUESTS], played(REQUESTS, STOP, grace, notice=notice)[0], (notice, grace))
        for request in REQUESTS:
            self.assertEqual(take(request, STOP, GRACE, 0), drained(request, STOP, GRACE))

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def drained(request, stop, grace, notice):"))
        self.assertEqual(segment(answer, "def cut_off(outcomes):"), segment(source, "def cut_off(outcomes):"))
        self.assertEqual(segment(source, "REQUESTS = [", "NOTICE = "), segment(text, "REQUESTS = [", "\n\ndef at_once(").rstrip("\n") + "\n", "the practice has the requests, the signal, and the grace of the worked example")
        self.assertEqual(segment(source, "def cut_off(outcomes):", 'if __name__ == "__main__":'), segment(text, "def cut_off(outcomes):", 'if __name__ == "__main__":'), "and its count of cut requests")
        self.assertIn('    if arrives >= stop:\n        return "refused"\n', source)


def derive_trace():
    """Everything the animation shows, from the real functions: each request
    with its end and what happens to it both ways, the second of the exit
    both ways, how many requests are cut off, and the practice variation."""
    rows = []
    for request in REQUESTS:
        arrives, takes = request
        rows.append({"arrives": arrives, "takes": takes, "ends": arrives + takes, "shipped": at_once(request, STOP), "drained": drained(request, STOP, GRACE)})
    answered = [practice_answer.drained(request, practice_answer.STOP, practice_answer.GRACE, practice_answer.NOTICE) for request in practice_answer.REQUESTS]
    as_shipped = [starter.drained(request, starter.STOP, starter.GRACE, starter.NOTICE) for request in starter.REQUESTS]
    return {"stop": STOP, "grace": GRACE, "rows": rows, "exitShipped": exit_second(REQUESTS, STOP, 0), "exitDrained": exit_second(REQUESTS, STOP, GRACE),
            "cutShipped": cut_off([row["shipped"] for row in rows]), "cutDrained": cut_off([row["drained"] for row in rows]),
            "practice": {"notice": practice_answer.NOTICE, "outcomes": answered, "refused": answered.count("refused"), "cut": practice_answer.cut_off(answered), "shipped": {"refused": as_shipped.count("refused"), "cut": starter.cut_off(as_shipped)}}}


class AnimationFixtures(unittest.TestCase):
    def test_requests_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "requests.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"requests": [list(request) for request in REQUESTS], "stop": STOP, "grace": GRACE, "notice": practice_answer.NOTICE})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([[row["shipped"] for row in trace["rows"]], [row["drained"] for row in trace["rows"]], [row["ends"] for row in trace["rows"]], trace["exitShipped"], trace["exitDrained"], trace["cutShipped"], trace["cutDrained"]],
                         [SHIPPED, DRAINED, [12, 13, 29, 18, 46, 78, 28, 36], 20, 50, 3, 1])
        self.assertEqual([trace["stop"], trace["grace"], trace["practice"]], [20, 30, {"notice": 5, "outcomes": WITH_NOTICE, "refused": 0, "cut": 1, "shipped": {"refused": 1, "cut": 1}}])


if __name__ == "__main__":
    unittest.main()
