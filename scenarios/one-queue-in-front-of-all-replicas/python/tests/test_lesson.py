"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every replica and every wait
is compared with one queue written another way, which a clock drives second
by second and which never looks ahead (lesson_support.py). The seeded property
checks and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, idle_while_waiting, queue_by_the_clock, run_alone, run_source_alone
from one_queue import practice_answer, starter
from one_queue.solution import REPLICAS, REQUESTS, first_free, in_turn, serve, told, waits

SHIPPED = [(0, 0), (1, 0), (2, 0), (0, 24), (1, 0), (2, 0), (0, 21), (1, 0), (2, 24), (0, 18), (1, 0), (2, 21)]
QUEUED = [(0, 0), (1, 0), (2, 0), (1, 0), (2, 0), (1, 0), (2, 0), (2, 1), (2, 2), (2, 3), (2, 4), (2, 5)]
LATE = [(0, 0), (1, 0), (1, 1), (1, 2), (1, 3), (2, 2), (1, 2), (1, 3), (1, 4), (1, 5), (1, 6), (1, 7)]


def busy_at(requests, served, second):
    """How many replicas are at work in a second, from the result alone."""
    return sum(1 for (arrives, needs), (replica, wait) in zip(requests, served) if arrives + wait <= second < arrives + wait + needs)


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_requests_and_three_replicas(self):
        self.assertEqual(REQUESTS, [(0, 30), (2, 3), (4, 3), (6, 3), (8, 3), (10, 30), (12, 3), (14, 3), (16, 3), (18, 3), (20, 3), (22, 3)])
        self.assertEqual([REPLICAS, len(REQUESTS), [needs for arrives, needs in REQUESTS].count(30), [needs for arrives, needs in REQUESTS].count(3)], [3, 12, 2, 10])
        self.assertEqual([arrives for arrives, needs in REQUESTS], list(range(0, 24, 2)), "one request every two seconds, in the order of arrival")
        self.assertTrue(all(type(arrives) is int and type(needs) is int for arrives, needs in REQUESTS), "whole seconds")

    def test_min_with_a_key_gives_the_first_of_the_lowest_and_a_function_is_a_value(self):
        free_at = [30, 5, 7]
        self.assertEqual([min(range(3), key=lambda replica: free_at[replica]), min(range(3), key=lambda replica: [5, 2, 2][replica]), min(range(1), key=lambda replica: [9][replica])], [1, 1, 0],
                         "min with a key gives the place of the lowest value, and of several the first")
        zeros = [0] * 3
        zeros[1] = 8
        self.assertEqual([zeros, [0] * 0, 7 % 3, 0 % 3, 3 % 3, max(6, 5), max(4, 30)], [[0, 8, 0], [], 1, 0, 0, 6, 30])
        seen = []
        for turn, (arrives, needs) in enumerate([(0, 30), (2, 3)]):
            seen.append((turn, arrives, needs))
        choose = first_free
        replica, wait = (1, 24)
        self.assertEqual([seen, choose(0, [4, 1]), replica, wait, f"{9.0:<11.2f}|", f"{'in turn':<11}|", f"{24:<14}|"], [[(0, 0, 30), (1, 2, 3)], 1, 1, 24, "9.00       |", "in turn    |", "24            |"])

    def test_in_turn_gives_the_replicas_their_requests_one_after_another(self):
        self.assertEqual([in_turn(turn, [0, 0, 0]) for turn in range(7)], [0, 1, 2, 0, 1, 2, 0])
        self.assertEqual([in_turn(3, [99, 0, 0]), in_turn(4, [0, 0]), in_turn(5, [7])], [0, 0, 0], "it does not look at what a replica is doing")

    def test_first_free_names_the_replica_that_is_free_first(self):
        self.assertEqual([first_free(0, [30, 5, 7]), first_free(0, [30, 9, 7]), first_free(0, [3, 9, 7]), first_free(0, [8])], [1, 2, 0, 0])
        self.assertEqual([first_free(0, [5, 5, 5]), first_free(0, [9, 4, 4]), first_free(7, [9, 4, 4])], [0, 1, 1], "of several the lowest number, and the turn does not matter")

    def test_what_shipped_makes_a_short_request_wait_behind_a_long_one(self):
        served = serve(REQUESTS, REPLICAS, in_turn)
        self.assertEqual(served, SHIPPED)
        self.assertEqual([waits(served), sum(waits(served)), max(waits(served)), sum(waits(served)) / 12], [[0, 0, 0, 24, 0, 0, 21, 0, 24, 18, 0, 21], 108, 24, 9.0])
        self.assertEqual([busy_at(REQUESTS, served, 6), busy_at(REQUESTS, served, 12), busy_at(REQUESTS, served, 18)], [2, 2, 2], "when the fourth, the seventh, and the tenth request arrive, one replica is idle")
        self.assertEqual(idle_while_waiting(REQUESTS, served, REPLICAS), 30, "in 30 seconds a request waits while a replica stands idle")
        self.assertEqual([replica for replica, wait in served].count(1), 4, "replica 1 gets four short requests, and none of them waits")

    def test_one_queue_gives_each_request_to_the_replica_that_is_free_first(self):
        served = serve(REQUESTS, REPLICAS, first_free)
        self.assertEqual(served, QUEUED)
        self.assertEqual(served, queue_by_the_clock(REQUESTS, [0, 0, 0]), "the same replicas and the same waits as a queue that a clock drives")
        self.assertEqual([waits(served), sum(waits(served)), max(waits(served)), sum(waits(served)) / 12], [[0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 4, 5], 15, 5, 1.25])
        self.assertEqual(idle_while_waiting(REQUESTS, served, REPLICAS), 0)

    def test_from_one_queue_a_request_waits_only_while_every_replica_is_at_work(self):
        cases = [(REQUESTS, 3), (REQUESTS, 2), (REQUESTS, 1), ([(0, 5), (0, 5), (0, 5), (1, 2), (1, 2)], 2), ([(0, 9), (1, 1), (1, 1), (1, 1), (5, 4), (5, 4)], 3)]
        for requests, replicas in cases:
            served = serve(requests, replicas, first_free)
            self.assertEqual(served, queue_by_the_clock(requests, [0] * replicas), (requests, replicas))
            starts = [arrives + wait for (arrives, needs), (replica, wait) in zip(requests, served)]
            self.assertEqual(starts, sorted(starts), "the requests start in the order they arrived")
            for (arrives, needs), (replica, wait) in zip(requests, served):
                for second in range(arrives, arrives + wait):
                    self.assertEqual(busy_at(requests, served, second), replicas, "every replica is at work in every second of a wait")
            for one in range(replicas):
                mine = sorted((arrives + wait, arrives + wait + needs) for (arrives, needs), (replica, wait) in zip(requests, served) if replica == one)
                self.assertTrue(all(first[1] <= second[0] for first, second in zip(mine, mine[1:])), "a replica works on one request at a time")

    def test_the_number_of_replicas_decides_what_there_is_to_choose(self):
        self.assertEqual(serve(REQUESTS, 1, in_turn), serve(REQUESTS, 1, first_free), "with one replica there is nothing to choose")
        self.assertEqual(waits(serve(REQUESTS, 1, first_free))[:4], [0, 28, 29, 30])
        self.assertEqual([max(waits(serve(REQUESTS, 12, in_turn))), max(waits(serve(REQUESTS, 12, first_free))), max(waits(serve(REQUESTS, 4, first_free)))], [0, 0, 0], "with enough replicas nobody waits either way")
        self.assertEqual([serve([], 3, first_free), serve([(5, 2)], 3, first_free), serve([(5, 2)], 3, in_turn)], [[], [(0, 0)], [(0, 0)]])
        self.assertEqual(serve([(0, 4), (0, 4), (0, 4), (0, 4)], 2, first_free), [(0, 0), (1, 0), (0, 4), (1, 4)], "four at once for two replicas: two wait for the first two")

    def test_one_queue_has_its_limits(self):
        self.assertEqual(waits(serve([(0, 30), (0, 30), (0, 30), (1, 3)], 3, first_free)), [0, 0, 0, 29], "when every replica holds a long generation, a short request waits for the first to end")
        served = serve(REQUESTS, REPLICAS, first_free)
        self.assertEqual([replica for replica, wait in served][6:], [2, 2, 2, 2, 2, 2], "two replicas hold the long requests, and the third takes all the rest")
        self.assertEqual(waits(served)[6:], [0, 1, 2, 3, 4, 5], "three seconds of work every two seconds: the line grows by a second with each request")
        self.assertEqual(waits(serve([(0, 30), (2, 3), (2, 3)], 2, first_free)), [0, 0, 3], "the queue is in the order of arrival: nothing is let ahead because it is short")

    def test_waits_and_told_put_a_result_into_a_list_and_into_words(self):
        self.assertEqual([waits([(0, 0), (2, 24), (1, 5)]), waits([]), told((0, 24)), told((2, 0))], [[0, 24, 5], [], "replica 0, waits 24", "replica 2, waits 0"])

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(REQUESTS)
        requests = list(REQUESTS)
        served = serve(requests, REPLICAS, first_free)
        served.append("changed")
        free_at = [30, 5, 7]
        first_free(0, free_at)
        in_turn(0, free_at)
        self.assertEqual([REQUESTS, requests, free_at, serve(requests, REPLICAS, first_free)], [before, before, [30, 5, 7], QUEUED], "every call builds a new list")


class PracticeVariation(unittest.TestCase):
    LOOP = '''    served = []
    for turn, (arrives, needs) in enumerate(requests):
        replica = choose(turn, free_at)
        start = max(arrives, free_at[replica])
        free_at[replica] = start + needs
        served.append((replica, start - arrives))
    return served'''

    def edited_starter(self, body):
        """The starter with its serve replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def serve(requests, ready_at, choose):")
        end = source.index("def waits(served):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: at the second 4 the new replica is not ready, so the third request goes to replica 1 and waits a second; got (2, 0)\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual(starter.serve(REQUESTS, [0, 0, 12], first_free), QUEUED, "as shipped every replica is taken to be free from the start")

    def test_starter_check_catches_a_version_that_looks_at_the_seconds_only_when_work_starts(self):
        body = '''def serve(requests, ready_at, choose):
    free_at = [0] * len(ready_at)
    served = []
    for turn, (arrives, needs) in enumerate(requests):
        replica = choose(turn, free_at)
        start = max(arrives, free_at[replica], ready_at[replica])
        free_at[replica] = start + needs
        served.append((replica, start - arrives))
    return served'''
        self.assertEqual(self.first_line_of(body), "NOT OK: at the second 4 the new replica is not ready, so the third request goes to replica 1 and waits a second; got (2, 8)")

    def test_starter_check_catches_a_version_that_changes_the_list_it_is_handed(self):
        body = '''def serve(requests, ready_at, choose):
    free_at = ready_at
''' + self.LOOP
        self.assertEqual(self.first_line_of(body), "NOT OK: the list that is handed in must not be changed: it holds when the replicas are ready; got [30, 32, 42]")

    def test_starter_check_catches_a_version_that_puts_the_seconds_in_order(self):
        body = '''def serve(requests, ready_at, choose):
    free_at = sorted(ready_at)
''' + self.LOOP
        self.assertEqual(self.first_line_of(body), "NOT OK: the replicas keep their numbers: when replica 0 is the new one, the first request goes to replica 1; got (0, 0)")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def serve(requests, ready_at, choose):
    free_at = []
    for second in ready_at:
        free_at.append(second)
    served = []
    for turn in range(len(requests)):
        arrives = requests[turn][0]
        replica = choose(turn, free_at)
        wait = 0
        if free_at[replica] > arrives:
            wait = free_at[replica] - arrives
        free_at[replica] = arrives + wait + requests[turn][1]
        served.append((replica, wait))
    return served'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_holds_a_replica_back_until_it_is_ready(self):
        answer = practice_answer.serve
        self.assertEqual([practice_answer.REQUESTS, practice_answer.READY_AT], [REQUESTS, [0, 0, 12]], "the practice has the requests of the worked example")
        self.assertEqual([answer(REQUESTS, [0, 0, 12], first_free), answer(REQUESTS, [0, 0, 0], first_free), answer(REQUESTS, [0, 0, 0], in_turn)], [LATE, QUEUED, SHIPPED])
        self.assertEqual([sum(waits(LATE)), max(waits(LATE)), round(sum(waits(LATE)) / 12, 2)], [35, 7, 2.92])
        for ready_at in ([0, 0, 12], [12, 0, 0], [0, 12, 0], [5, 5, 5], [0, 0, 0], [40, 40, 0], [0], [3, 0], [0, 0, 0, 100]):
            given = list(ready_at)
            self.assertEqual(answer(REQUESTS, given, first_free), queue_by_the_clock(REQUESTS, ready_at), ready_at)
            self.assertEqual(given, ready_at, "the list that is handed in is not changed")
        self.assertEqual([answer(REQUESTS, [12, 0, 0], first_free)[0], answer(REQUESTS, [5, 5, 5], first_free)[0], answer(REQUESTS, [0, 0, 100], first_free)], [(1, 0), (0, 5), serve(REQUESTS, 2, first_free)],
                         "a replica that is not ready in time takes nothing, and the others work as if they were alone")
        self.assertEqual(answer(REQUESTS, [0, 0, 12], in_turn)[2], (2, 8), "in turn a request is handed to a replica that is not ready, and waits for it")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def serve(requests, ready_at, choose):"))
        self.assertEqual(segment(answer, "def waits(served):"), segment(source, "def waits(served):"))
        self.assertEqual(segment(source, "# (the second a request arrives", "def serve("), segment(text, "# (the second a request arrives", "def serve("), "the practice has the requests and the two ways to choose of the worked example")
        self.assertEqual(segment(source, "def waits(served):", 'if __name__ == "__main__":'), segment(text, "def waits(served):", 'if __name__ == "__main__":'))
        self.assertIn("    free_at = [0] * len(ready_at)\n", source)
        self.assertEqual(segment(source, "    served = []", "def waits(served):"), segment(text, "    served = []", "def waits(served):"), "as shipped the practice serves as the worked example does")


def rows(served, requests):
    """A result as the animation needs it: for each request its replica,
    its wait, and the seconds at which its work starts and ends."""
    out = []
    for (arrives, needs), (replica, wait) in zip(requests, served):
        out.append({"replica": replica, "wait": wait, "start": arrives + wait, "end": arrives + wait + needs})
    return out


def totals(served):
    all_waits = waits(served)
    return {"mean": round(sum(all_waits) / len(all_waits), 6), "longest": max(all_waits), "sum": sum(all_waits)}


def derive_trace():
    """Everything the animation shows, from the real functions: the
    requests, and for each way to choose the replica, the wait, the start
    and the end of every request, with the mean, the longest, and the sum
    of the waits; and the practice variation."""
    shipped = serve(REQUESTS, REPLICAS, in_turn)
    queued = serve(REQUESTS, REPLICAS, first_free)
    late = practice_answer.serve(REQUESTS, practice_answer.READY_AT, first_free)
    return {"replicas": REPLICAS, "requests": [list(request) for request in REQUESTS],
            "inTurn": {"rows": rows(shipped, REQUESTS), "totals": totals(shipped)},
            "oneQueue": {"rows": rows(queued, REQUESTS), "totals": totals(queued)},
            "practice": {"readyAt": practice_answer.READY_AT, "rows": rows(late, REQUESTS), "totals": totals(late)}}


class AnimationFixtures(unittest.TestCase):
    def test_requests_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "requests.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"replicas": REPLICAS, "requests": [list(request) for request in REQUESTS], "readyAt": practice_answer.READY_AT})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([trace["inTurn"]["totals"], trace["oneQueue"]["totals"], trace["practice"]["totals"]],
                         [{"mean": 9.0, "longest": 24, "sum": 108}, {"mean": 1.25, "longest": 5, "sum": 15}, {"mean": 2.916667, "longest": 7, "sum": 35}])


if __name__ == "__main__":
    unittest.main()
