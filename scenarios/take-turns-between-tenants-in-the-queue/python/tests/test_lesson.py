"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every order of service is
compared with one made another way, with a line for each tenant and a key of
two parts (lesson_support.py). The seeded property checks and the measurement
of what shipped live beside this file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, first_come_another_way, run_alone, run_source_alone, turns_another_way
from fair_turns import practice_answer, starter
from fair_turns.solution import REQUESTS, first_come, serve, take_turns, told, waits_of

SHIPPED = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
FAIR = [0, 3, 5, 6, 7, 8, 9, 10, 1, 2, 4]
LOADS = [REQUESTS, [(0, "a"), (0, "b"), (0, "a"), (0, "b"), (0, "c")], [(0, "a"), (0, "a"), (0, "a"), (1, "b"), (1, "c"), (2, "b"), (9, "a"), (9, "c")], [(3, "a"), (3, "b"), (3, "a")], [(0, "a")], []]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_eleven_requests_of_three_tenants(self):
        tenants = [tenant for arrives, tenant in REQUESTS]
        self.assertEqual([len(REQUESTS), tenants.count("acme"), tenants.count("bolt"), tenants.count("core"), [arrives for arrives, tenant in REQUESTS]], [11, 8, 2, 1, [0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 4]])
        self.assertEqual(REQUESTS[:8], [(0, "acme")] * 8, "the batch job: eight requests in the tick 0, before anybody else")

    def test_pop_takes_an_item_out_of_a_list_and_an_empty_list_counts_as_false(self):
        waiting = [(0, "acme", 0), (1, "bolt", 8), (2, "core", 9)]
        arrives, tenant, number = waiting.pop(1)
        slots = [None] * 3
        slots[2] = 7
        last = {"acme": 0}
        ticks = 0
        line = ["a", "b"]
        while ticks < 1 or line:
            line.pop(0)
            ticks += 1
        waits = {}
        for name, wait in [("acme", 0), ("bolt", 7), ("acme", 3)]:
            waits.setdefault(name, []).append(wait)
        self.assertEqual([arrives, tenant, number, waiting, slots, last.get("acme", -1), last.get("bolt", -1), ticks, bool([]), bool([0]), [3, 1, 2].index(1), waits],
                         [1, "bolt", 8, [(0, "acme", 0), (2, "core", 9)], [None, None, 7], 0, -1, 2, False, True, 1, {"acme": [0, 3], "bolt": [7]}],
                         "pop takes the item at a place out of the list and hands it back; the loop goes on while the list holds something")
        self.assertEqual([f"{48 / 11:.1f}", f"{'acme':<8}|", f"{6.0:.1f}, {10}"], ["4.4", "acme    |", "6.0, 10"])

    def test_first_come_always_names_the_request_that_came_first(self):
        self.assertEqual([first_come([(0, "acme", 0), (1, "bolt", 8)], {}), first_come([(4, "bolt", 10)], {"bolt": 1}), first_come([(0, "acme", 5), (0, "acme", 6)], {"acme": 9})], [0, 0, 0])

    def test_take_turns_names_the_first_request_of_the_tenant_that_was_served_longest_ago(self):
        waiting = [(0, "acme", 1), (0, "acme", 2), (1, "bolt", 8), (4, "bolt", 10), (2, "core", 9)]
        self.assertEqual([take_turns(waiting, {}), take_turns(waiting, {"acme": 0}), take_turns(waiting, {"acme": 0, "bolt": 1}), take_turns(waiting, {"acme": 3, "bolt": 1, "core": 2}), take_turns(waiting, {"acme": 3, "bolt": 4, "core": 2})],
                         [0, 2, 4, 2, 4], "a tenant that was never served goes first, and of two such tenants the one whose request came first")
        self.assertEqual([take_turns([(0, "acme", 1)], {"acme": 5}), take_turns([(0, "acme", 1), (0, "acme", 2)], {"acme": 5}), take_turns([(3, "bolt", 4), (3, "bolt", 5), (3, "acme", 6)], {"acme": 2, "bolt": 1})], [0, 0, 0],
                         "of the requests of one tenant, the one that came first")
        self.assertEqual(take_turns([(0, "acme", 1), (1, "bolt", 8)], {"acme": 7, "bolt": 3}), 1)

    def test_what_shipped_serves_in_the_order_of_arrival(self):
        served = serve(REQUESTS, first_come)
        self.assertEqual([served, served == first_come_another_way(REQUESTS)], [SHIPPED, True])
        self.assertEqual(waits_of(REQUESTS, served), {"acme": [0, 1, 2, 3, 4, 5, 6, 7], "bolt": [7, 6], "core": [7]}, "the two small tenants wait behind all eight requests of the batch job")

    def test_by_turns_a_tenant_with_one_request_is_served_in_the_tick_it_arrives(self):
        served = serve(REQUESTS, take_turns)
        self.assertEqual([served, served == turns_another_way(REQUESTS)], [FAIR, True])
        self.assertEqual(waits_of(REQUESTS, served), {"acme": [0, 3, 5, 6, 7, 8, 9, 10], "bolt": [0, 0], "core": [0]})
        self.assertEqual([REQUESTS[served.index(tick)][1] for tick in range(11)], ["acme", "bolt", "core", "acme", "bolt", "acme", "acme", "acme", "acme", "acme", "acme"], "who is served in each tick")

    def test_every_request_is_served_once_and_never_before_it_arrives(self):
        for requests in LOADS:
            shipped = serve(requests, first_come)
            fair = serve(requests, take_turns)
            self.assertEqual([shipped, fair], [first_come_another_way(requests), turns_another_way(requests)], requests)
            for served in (shipped, fair):
                self.assertTrue(len(set(served)) == len(requests) and all(tick >= arrives for tick, (arrives, tenant) in zip(served, requests)), "one request in a tick, and none before it arrives")
            self.assertEqual([sorted(fair), sum(fair)], [sorted(shipped), sum(shipped)], "the same ticks are used both ways, so the waiting in all is the same")
            for tenant in {tenant for arrives, tenant in requests}:
                mine = [tick for tick, (arrives, other) in zip(fair, requests) if other == tenant]
                self.assertEqual(mine, sorted(mine), "the requests of one tenant are served in the order they came")

    def test_a_tick_with_nothing_waiting_is_idle(self):
        self.assertEqual([serve([(0, "a"), (5, "b")], take_turns), serve([(3, "a"), (3, "b"), (3, "a")], take_turns), serve([], take_turns), serve([(2, "a")], first_come)], [[0, 5], [3, 4, 5], [], [2]])

    def test_waits_of_groups_the_waits_by_tenant_and_told_puts_them_into_words(self):
        self.assertEqual([waits_of([(0, "a"), (1, "b"), (1, "a")], [0, 2, 1]), waits_of([], []), told([0, 3, 6]), told([7]), told([7, 6])], [{"a": [0, 0], "b": [1]}, {}, "3.0, 6", "7.0, 7", "6.5, 7"])
        self.assertEqual(list(waits_of(REQUESTS, SHIPPED)), ["acme", "bolt", "core"], "the tenants in the order they first came")

    def test_the_turns_have_their_limits(self):
        before = waits_of(REQUESTS, serve(REQUESTS, first_come))
        after = waits_of(REQUESTS, serve(REQUESTS, take_turns))
        self.assertEqual([max(before["acme"]), max(after["acme"]), sum(before["acme"]) / 8, sum(after["acme"]) / 8], [7, 10, 3.5, 6.0], "the batch job pays: its last request is served three ticks later")
        split = [(0, "acme"), (0, "acme-2")] * 4 + REQUESTS[8:]
        self.assertEqual(waits_of(split, serve(split, take_turns))["bolt"], [1, 2], "a customer who sends under two names gets two turns, and the others wait: a turn belongs to a name, whoever stands behind it")
        many = [(0, "acme")] * 3 + [(0, f"t{number}") for number in range(6)]
        self.assertEqual(waits_of(many, serve(many, take_turns))["acme"], [0, 7, 8], "with many tenants in the line, a tenant waits a whole round for each of its turns")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(REQUESTS)
        requests = list(REQUESTS)
        served = serve(requests, take_turns)
        served.append("changed")
        waiting = [(0, "acme", 0), (1, "bolt", 8)]
        last = {"acme": 0}
        take_turns(waiting, last)
        first_come(waiting, last)
        waits_of(requests, FAIR)["acme"].append(99)
        self.assertEqual([REQUESTS, requests, waiting, last, serve(requests, take_turns)], [before, before, [(0, "acme", 0), (1, "bolt", 8)], {"acme": 0}, FAIR], "a chooser only looks, and serve builds new lists")


class PracticeVariation(unittest.TestCase):
    FIVE = [(0, "acme", 0), (0, "acme", 1), (0, "acme", 2), (0, "acme", 3), (0, "acme", 4)]

    def edited_starter(self, body):
        """The starter with its admit replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def admit(waiting, tenant, cap):")
        end = source.index("def serve(requests, choose, cap):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a tenant with 5 requests waiting gets the next one refused; got True\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual(starter.serve(REQUESTS, take_turns, 5), (FAIR, []), "as shipped every request is let in, and the order is the one of the worked example")

    def test_starter_check_catches_a_version_that_counts_the_requests_of_everybody(self):
        body = '''def admit(waiting, tenant, cap):
    return len(waiting) < cap'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the requests of other tenants do not count: bolt has nothing waiting; got False")

    def test_starter_check_catches_a_version_that_refuses_one_request_too_early(self):
        body = '''def admit(waiting, tenant, cap):
    count = 0
    for arrives, other, number in waiting:
        if other == tenant:
            count += 1
    return count < cap - 1'''
        self.assertEqual(self.first_line_of(body), "NOT OK: with 4 requests waiting, the fifth is let in; got False")

    def test_starter_check_catches_a_version_that_lets_one_request_too_many_in(self):
        body = '''def admit(waiting, tenant, cap):
    count = 0
    for arrives, other, number in waiting:
        if other == tenant:
            count += 1
    return count <= cap'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a tenant with 5 requests waiting gets the next one refused; got True")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def admit(waiting, tenant, cap):
    tenants = [other for arrives, other, number in waiting]
    return tenants.count(tenant) < cap'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_lets_a_tenant_have_no_more_than_the_cap_waiting(self):
        admit = practice_answer.admit
        self.assertEqual([practice_answer.REQUESTS, practice_answer.CAP], [REQUESTS, 5], "the practice has the requests of the worked example")
        self.assertEqual([admit(self.FIVE, "acme", 5), admit(self.FIVE, "bolt", 5), admit(self.FIVE[:4], "acme", 5), admit([], "acme", 5), admit([], "acme", 0), admit(self.FIVE, "acme", 6), admit(self.FIVE + [(1, "bolt", 8)], "bolt", 1)],
                         [False, True, True, True, False, True, False])
        self.assertEqual(practice_answer.serve(REQUESTS, take_turns, 5), ([0, 3, 5, 6, 7, None, None, None, 1, 2, 4], [5, 6, 7]), "three requests of the batch job are refused, and nobody else is touched")
        for cap in (8, 11, 100):
            self.assertEqual(practice_answer.serve(REQUESTS, take_turns, cap), (FAIR, []), "a cap that nobody reaches changes nothing")
            self.assertEqual(practice_answer.serve(REQUESTS, first_come, cap), (serve(REQUESTS, first_come), []))
        self.assertEqual([practice_answer.serve(REQUESTS, take_turns, 0), practice_answer.serve([(0, "a"), (1, "a"), (2, "a")], take_turns, 1), practice_answer.serve([(0, "a"), (0, "a"), (1, "a")], take_turns, 1)],
                         [([None] * 11, list(range(11))), ([0, 1, 2], []), ([0, None, 1], [1])], "the cap counts what is waiting: a request that has been served has left its place")
        for cap in range(0, 9):
            served_at, refused = practice_answer.serve(REQUESTS, take_turns, cap)
            self.assertEqual([number for number, tick in enumerate(served_at) if tick is None], refused, "a refused request is never served, and every other one is")
        self.assertEqual(practice_answer.take_turns([(0, "acme", 1), (1, "bolt", 8)], {"acme": 0}), 1, "the practice has the take_turns of the worked example")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def admit(waiting, tenant, cap):"))
        self.assertEqual(segment(answer, "def serve(requests, choose, cap):"), segment(source, "def serve(requests, choose, cap):"))
        self.assertEqual(segment(source, "# (the tick a request arrives", "def take_turns("), segment(text, "# (the tick a request arrives", "def first_come("), "the practice has the requests of the worked example")
        self.assertEqual(segment(source, "def take_turns(", "def admit("), segment(text, "def take_turns(", "def serve("), "and its take_turns")
        self.assertIn('    """Your change goes here. As shipped every request is let in."""\n    return True\n', source)


def derive_trace():
    """Everything the animation shows, from the real functions: the
    requests, the tenants in the order they first came, and for each way
    to choose the tick in which every request is served and the waits of
    each tenant; and the practice variation."""
    result = {"requests": [list(request) for request in REQUESTS]}
    for name, choose in (("firstCome", first_come), ("turns", take_turns)):
        served = serve(REQUESTS, choose)
        result[name] = {"servedAt": served, "waits": waits_of(REQUESTS, served)}
    result["tenants"] = list(result["turns"]["waits"])
    served_at, refused = practice_answer.serve(REQUESTS, take_turns, practice_answer.CAP)
    result["practice"] = {"cap": practice_answer.CAP, "servedAt": served_at, "refused": refused, "last": max(tick for tick in served_at if tick is not None)}
    return result


class AnimationFixtures(unittest.TestCase):
    def test_requests_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "requests.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"requests": [list(request) for request in REQUESTS], "cap": practice_answer.CAP})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([trace["firstCome"]["servedAt"], trace["turns"]["servedAt"], trace["tenants"], trace["practice"]], [SHIPPED, FAIR, ["acme", "bolt", "core"], {"cap": 5, "servedAt": [0, 3, 5, 6, 7, None, None, None, 1, 2, 4], "refused": [5, 6, 7], "last": 7}])


if __name__ == "__main__":
    unittest.main()
