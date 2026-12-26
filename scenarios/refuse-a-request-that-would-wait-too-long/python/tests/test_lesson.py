"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every run is compared with
the same replica run another way, by a clock that is stepped a quarter of a
second at a time with the line of waiting requests kept as a list
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone, stepped
from load_shedding import practice_answer
from load_shedding.solution import ARRIVALS, PATIENCE, SERVICE, busy_until, cell, in_time, run, run_shipped

SHIPPED = [2.0, 4.0, 6.0, 8.0, 10.0, 12.0, 14.0, 16.0, 18.0, 20.0, 22.0, 24.0]
RULE = [2.0, 4.0, 6.0, None, None, None, 8.0, None, None, None, 10.0, None]
HINTS = [1.5, 1.0, 0.5, 1.5, 1.0, 0.5, 1.5]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_requests_four_times_faster_than_the_replica(self):
        self.assertEqual(ARRIVALS, [place * 0.5 for place in range(12)])
        self.assertEqual([SERVICE, PATIENCE], [2.0, 5.0])
        self.assertEqual(SERVICE / (ARRIVALS[1] - ARRIVALS[0]), 4.0, "a request every half second, and two seconds for each: four times what the replica can do")
        self.assertEqual(ARRIVALS, sorted(ARRIVALS))

    def test_max_picks_the_later_moment_and_none_stands_for_no_answer(self):
        self.assertEqual([max(1.5, 6.0), max(7.0, 6.0)], [6.0, 7.0], "a request starts when it has arrived and the replica is free")
        answered = [2.0, None, 8.0, None]
        self.assertEqual(answered.count(None), 2)
        self.assertEqual([moment is not None for moment in answered], [True, False, True, False])
        self.assertIs(None == 0.0, False, "no answer is not an answer at the moment zero")
        seen = []
        for number in range(4):
            if number == 1:
                continue
            seen.append(number)
        self.assertEqual(seen, [0, 2, 3])
        self.assertEqual(f"{8.0:4.1f}|{24.0:4.1f}|{1.5:.1f}|{'x':<5}|{7:>3}|", " 8.0|24.0|1.5|x    |  7|")
        self.assertEqual(ARRIVALS[-1], 5.5)

    def test_what_shipped_answers_every_request_in_its_turn(self):
        self.assertEqual(run_shipped(ARRIVALS, SERVICE), SHIPPED)
        self.assertEqual(run_shipped([0.0, 10.0], 2.0), [2.0, 12.0], "a request that finds the replica idle starts at once")
        self.assertEqual(run_shipped([0.0, 0.0, 0.0], 2.0), [2.0, 4.0, 6.0], "three at the same moment are answered one after another")
        self.assertEqual(run_shipped([1.0], 0.5), [1.5])
        self.assertEqual(run_shipped([], 2.0), [])

    def test_the_rule_refuses_a_request_whose_answer_could_not_come_in_time(self):
        self.assertEqual(run(ARRIVALS, SERVICE, PATIENCE), RULE)
        self.assertEqual(run([1.0], 2.0, 5.0), [3.0])
        self.assertEqual(run([0.0, 0.0, 0.0, 0.0], 2.0, 5.0), [2.0, 4.0, None, None], "the third would be answered after 6 seconds")
        self.assertEqual(run([0.0, 0.0, 1.0], 2.0, 5.0), [2.0, 4.0, 6.0], "an answer at the very moment the caller would leave still counts")
        self.assertEqual(run([0.0, 0.0, 1.0], 2.0, 4.75), [2.0, 4.0, None], "a quarter of a second less patience, and it is refused")
        self.assertEqual(run(ARRIVALS, SERVICE, 100.0), SHIPPED, "with endless patience nothing is refused")
        self.assertEqual(run(ARRIVALS, SERVICE, 1.5), [None] * 12, "when one answer takes longer than a caller waits, every request is refused")
        self.assertEqual(run([], 2.0, 5.0), [])

    def test_both_ways_are_what_a_stepped_clock_gives(self):
        cases = [ARRIVALS, [0.0, 0.0, 0.0, 0.0], [0.0, 10.0, 10.25, 10.5, 11.0, 14.0], [0.5, 0.5, 2.5, 4.5, 4.75, 5.0, 9.0], [3.0], []]
        for arrivals in cases:
            for service, patience in ((2.0, 5.0), (2.0, 2.0), (1.0, 5.0), (0.5, 0.75), (3.0, 4.0)):
                self.assertEqual(run_shipped(arrivals, service), stepped(arrivals, service), (arrivals, service))
                self.assertEqual(run(arrivals, service, patience), stepped(arrivals, service, patience), (arrivals, service, patience))

    def test_in_time_counts_the_answers_that_a_caller_still_waited_for(self):
        self.assertEqual([in_time(ARRIVALS, SHIPPED, PATIENCE), in_time(ARRIVALS, RULE, PATIENCE)], [3, 5])
        self.assertEqual(in_time([1.0], [6.0], 5.0), 1, "an answer at the very moment the caller would leave counts")
        self.assertEqual(in_time([1.0], [6.25], 5.0), 0)
        self.assertEqual(in_time([1.0, 2.0], [None, None], 5.0), 0, "a request that was refused was not answered")
        self.assertEqual(in_time([], [], 5.0), 0)

    def test_busy_until_is_the_last_answer(self):
        self.assertEqual([busy_until(SHIPPED), busy_until(RULE)], [24.0, 10.0])
        self.assertEqual([busy_until([]), busy_until([None, None]), busy_until([4.0, None, 2.0])], [0.0, 0.0, 4.0])

    def test_with_the_rule_no_answer_comes_too_late_and_nobody_waits_for_the_refused(self):
        for patience in (2.0, 3.5, 5.0, 8.0):
            answered = run(ARRIVALS, SERVICE, patience)
            kept = [ARRIVALS[place] for place in range(12) if answered[place] is not None]
            self.assertEqual(in_time(ARRIVALS, answered, patience), len(kept), f"every request that is accepted is answered in time ({patience})")
            self.assertEqual([moment for moment in answered if moment is not None], run_shipped(kept, SERVICE), "the accepted ones are answered as if the refused had never come")
        self.assertEqual([SHIPPED[place] - ARRIVALS[place] for place in range(4)], [2.0, 3.5, 5.0, 6.5], "as shipped the wait grows by a second and a half with every request")

    def test_cell_writes_what_happened_to_one_request(self):
        self.assertEqual(cell(1.0, 6.0, 5.0), "answered at  6.0")
        self.assertEqual(cell(1.5, 8.0, 5.0), "answered at  8.0, too late")
        self.assertEqual(cell(5.5, 24.0, 5.0), "answered at 24.0, too late")
        self.assertEqual(cell(1.5, None, 5.0), "refused at 1.5")

    def test_the_two_ways_on_the_twelve_requests(self):
        old, new = run_shipped(ARRIVALS, SERVICE), run(ARRIVALS, SERVICE, PATIENCE)
        late = [place + 1 for place in range(12) if old[place] - ARRIVALS[place] > PATIENCE]
        self.assertEqual(late, [4, 5, 6, 7, 8, 9, 10, 11, 12], "as shipped everything after the third request is answered too late")
        self.assertEqual(len(late) * SERVICE, 18.0, "eighteen seconds of work for answers that nobody waited for")
        self.assertEqual([place + 1 for place in range(12) if new[place] is None], [4, 5, 6, 8, 9, 10, 12])
        self.assertEqual([place + 1 for place in range(12) if new[place] is not None], [1, 2, 3, 7, 11])
        self.assertEqual(busy_until(old) - busy_until(new), 14.0, "and the replica is free fourteen seconds sooner")

    def test_inputs_are_not_modified_and_every_call_returns_a_new_list(self):
        before = copy.deepcopy(ARRIVALS)
        one, two = run(ARRIVALS, SERVICE, PATIENCE), run(ARRIVALS, SERVICE, PATIENCE)
        run_shipped(ARRIVALS, SERVICE)
        self.assertEqual(ARRIVALS, before)
        self.assertEqual(one, two)
        self.assertIsNot(one, two)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its retry_after replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def retry_after(arrive, free_at, service, patience):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def version(self, expression):
        return f"def retry_after(arrive, free_at, service, patience):\n    return {expression}"

    WHEN = "NOT OK: request 4 arrives at 1.5 while the replica is busy until 6.0; a request is accepted when it waits at most 3.0 seconds for the replica, which is from 3.0 on: come back in 1.5; got "
    NEVER_LESS = "NOT OK: a request that would be accepted now has nothing to wait for: 0.0, and never less; got "

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), self.WHEN + "1.0\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_can_give_less_than_nothing(self):
        self.assertEqual(self.first_line_of(self.version("free_at - (patience - service) - arrive")), self.NEVER_LESS + "-3.0")

    def test_starter_check_catches_a_version_that_waits_until_the_replica_is_free(self):
        self.assertEqual(self.first_line_of(self.version("max(free_at - arrive, 0.0)")), self.WHEN + "4.5", "three seconds longer than the caller has to stay away")

    def test_starter_check_catches_a_version_that_forgets_the_service_time(self):
        self.assertEqual(self.first_line_of(self.version("max(free_at - patience - arrive, 0.0)")), self.WHEN + "0.0", "the caller would come back at once, and be refused again")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def retry_after(arrive, free_at, service, patience):
    wait = 0.0
    while max(arrive + wait, free_at) + service - (arrive + wait) > patience:
        wait += 0.25
    return wait'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_the_moment_from_which_a_request_would_be_accepted(self):
        retry_after, turned_away = practice_answer.retry_after, practice_answer.refused
        self.assertEqual([practice_answer.ARRIVALS, practice_answer.SERVICE, practice_answer.PATIENCE], [ARRIVALS, SERVICE, PATIENCE], "the practice has the requests of the worked example")
        away = turned_away(ARRIVALS, SERVICE, PATIENCE)
        self.assertEqual([number for number, arrive, free_at in away], [place + 1 for place in range(12) if RULE[place] is None], "the practice refuses the requests that the worked example refuses")
        self.assertEqual([(arrive, free_at) for number, arrive, free_at in away], [(1.5, 6.0), (2.0, 6.0), (2.5, 6.0), (3.5, 8.0), (4.0, 8.0), (4.5, 8.0), (5.5, 10.0)])
        self.assertEqual([retry_after(arrive, free_at, SERVICE, PATIENCE) for number, arrive, free_at in away], HINTS)
        for number, arrive, free_at in away:
            back = arrive + retry_after(arrive, free_at, SERVICE, PATIENCE)
            self.assertLessEqual(max(back, free_at) + SERVICE - back, PATIENCE, "a caller that comes back then is accepted, if nobody else has come")
            early = back - 0.25
            self.assertGreater(max(early, free_at) + SERVICE - early, PATIENCE, "and a quarter of a second sooner it is not")
        self.assertEqual([retry_after(0.0, 0.0, 2.0, 5.0), retry_after(9.0, 6.0, 2.0, 5.0), retry_after(3.0, 6.0, 2.0, 5.0)], [0.0, 0.0, 0.0])
        self.assertEqual(retry_after(0.0, 6.0, 2.0, 2.0), 6.0, "with no patience to spare, the caller has to wait until the replica is free")
        self.assertEqual(turned_away([], SERVICE, PATIENCE), [])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def retry_after(arrive, free_at, service, patience):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "SERVICE = 2.0", "def refused("), segment(text, "SERVICE = 2.0", "def run_shipped("), "the practice has the requests of the worked example")
        self.assertIn('    """Your change goes here. As shipped every caller is told one second."""\n    return 1.0\n', starter)
        self.assertIn("        if start + service - arrive > patience:\n", segment(starter, "def refused(", "def retry_after("), "its refused has the test of the worked rule")


def derive_trace():
    """Everything the animation shows, from the real functions: for every
    request when it arrives and when it is answered both ways, the totals
    both ways, and the practice variation."""
    old, new = run_shipped(ARRIVALS, SERVICE), run(ARRIVALS, SERVICE, PATIENCE)
    hints = [practice_answer.retry_after(arrive, free_at, SERVICE, PATIENCE) for number, arrive, free_at in practice_answer.refused(ARRIVALS, SERVICE, PATIENCE)]
    return {
        "service": SERVICE,
        "patience": PATIENCE,
        "requests": [{"arrive": ARRIVALS[place], "shipped": old[place], "late": old[place] - ARRIVALS[place] > PATIENCE, "rule": new[place]} for place in range(len(ARRIVALS))],
        "shipped": {"inTime": in_time(ARRIVALS, old, PATIENCE), "late": len(ARRIVALS) - in_time(ARRIVALS, old, PATIENCE), "busyUntil": busy_until(old)},
        "rule": {"inTime": in_time(ARRIVALS, new, PATIENCE), "refused": new.count(None), "busyUntil": busy_until(new)},
        "practice": {"hints": hints, "early": sum(1 for hint in hints if hint > 1.0), "late": sum(1 for hint in hints if hint < 1.0)},
    }


class AnimationFixtures(unittest.TestCase):
    def test_arrivals_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "arrivals.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"service": SERVICE, "patience": PATIENCE, "arrivals": ARRIVALS})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
