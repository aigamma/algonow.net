"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every order of service is
compared with one made another way, with a line of its own for every kind and
no heap (lesson_support.py). The seeded property checks and the measurement
of what shipped live beside this file in test_measurements.py."""
import copy
import heapq
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, lined_up, paid_first, run_alone, run_source_alone, run_with_hash_seed
from request_queue import practice_answer
from request_queue.solution import PRIORITY, REQUESTS, key, key_shipped, of_kind, served

ARRIVED = [request["id"] for request in REQUESTS]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_eight_requests_of_three_kinds_whose_ids_are_in_no_order(self):
        self.assertEqual(ARRIVED, ["k7f", "m2c", "d9x", "b4q", "t1a", "w8n", "p3r", "e5w"])
        self.assertEqual(len(set(ARRIVED)), 8)
        self.assertEqual([request["kind"] for request in REQUESTS], ["batch", "chat", "batch", "chat", "embed", "chat", "batch", "embed"])
        self.assertEqual(PRIORITY, {"chat": 0, "embed": 1, "batch": 2})
        self.assertNotEqual(sorted(ARRIVED), ARRIVED)
        for kind in ("chat", "batch"):
            names = of_kind(ARRIVED, REQUESTS, kind)
            self.assertNotIn(sorted(names), (names, names[::-1]), f"inside {kind}, the order of the ids is neither the order of arrival nor its reverse")

    def test_tuples_are_compared_from_the_left_and_a_tie_goes_on_to_the_next_thing(self):
        self.assertLess((0, "m2c"), (2, "d9x"), "the priority decides when it differs")
        self.assertLess((0, "b4q"), (0, "m2c"), "and the id decides a tie, as shipped")
        self.assertLess((0, 1, "m2c"), (0, 3, "b4q"), "with the arrival in between, the id is never reached")
        self.assertEqual(sorted([(2, "k7f"), (0, "m2c"), (0, "b4q")]), [(0, "b4q"), (0, "m2c"), (2, "k7f")])
        self.assertEqual(sorted(["r10", "r9", "r11"]), ["r10", "r11", "r9"], "ids are compared as text, so a numbered id is no order of arrival either")

    def test_the_two_keys_of_a_request(self):
        request = REQUESTS[5]
        self.assertEqual(request, {"id": "w8n", "kind": "chat"})
        self.assertEqual(key_shipped(request, 5), (0, "w8n"))
        self.assertEqual(key(request, 5), (0, 5, "w8n"))
        self.assertEqual(key_shipped(request, 5), key_shipped(request, 99), "as shipped the arrival is not in the key at all")
        for arrival, each in enumerate(REQUESTS):
            self.assertEqual((key(each, arrival)[-1], key_shipped(each, arrival)[-1]), (each["id"], each["id"]), "the id is the last thing in a key")
            self.assertEqual(key(each, arrival)[0], PRIORITY[each["kind"]])

    def test_with_the_rule_a_kind_is_served_in_order_of_arrival(self):
        order = served(REQUESTS, key)
        self.assertEqual(order, ["m2c", "b4q", "w8n", "t1a", "e5w", "k7f", "d9x", "p3r"])
        self.assertEqual(order, lined_up(REQUESTS))
        for kind in PRIORITY:
            self.assertEqual(of_kind(order, REQUESTS, kind), of_kind(ARRIVED, REQUESTS, kind))
        kinds = {request["id"]: request["kind"] for request in REQUESTS}
        self.assertEqual([kinds[name] for name in order], ["chat"] * 3 + ["embed"] * 2 + ["batch"] * 3, "chat first, then embed, then batch")

    def test_what_shipped_serves_a_kind_in_the_order_of_its_ids(self):
        order = served(REQUESTS, key_shipped)
        self.assertEqual(order, ["b4q", "m2c", "w8n", "e5w", "t1a", "d9x", "k7f", "p3r"])
        self.assertEqual(order, lined_up(REQUESTS, sorted))
        out_of_turn = 0
        for kind in PRIORITY:
            came, was = of_kind(ARRIVED, REQUESTS, kind), of_kind(order, REQUESTS, kind)
            self.assertEqual(was, sorted(came))
            out_of_turn += sum(one != other for one, other in zip(came, was))
        self.assertEqual(out_of_turn, 6, "of the eight requests, only the last one of chat and of batch is in its turn")

    def test_both_orders_serve_the_same_requests_and_the_same_kind_at_every_place(self):
        old, new = served(REQUESTS, key_shipped), served(REQUESTS, key)
        self.assertEqual(sorted(old), sorted(new))
        self.assertEqual(sorted(new), sorted(ARRIVED), "every request is served once")
        kinds = {request["id"]: request["kind"] for request in REQUESTS}
        self.assertEqual([kinds[name] for name in old], [kinds[name] for name in new], "the mistake is inside a kind, never between kinds")

    def test_a_heap_is_a_list_whose_first_entry_is_the_smallest(self):
        heap = []
        for pair in [(2, "k7f"), (0, "m2c"), (2, "d9x"), (0, "b4q")]:
            heapq.heappush(heap, pair)
        self.assertIsInstance(heap, list)
        self.assertEqual(heap[0], (0, "b4q"))
        self.assertEqual(heap, [(0, "b4q"), (0, "m2c"), (2, "d9x"), (2, "k7f")])
        self.assertEqual([heapq.heappop(heap) for _ in range(4)], [(0, "b4q"), (0, "m2c"), (2, "d9x"), (2, "k7f")])
        self.assertEqual(heap, [])
        self.assertFalse(heap, "an empty heap is false, which ends the while loop")

    def test_with_the_request_itself_in_a_pair_a_tie_cannot_be_decided(self):
        heap = [(0, {"id": "m2c"})]
        with self.assertRaisesRegex(TypeError, r"not supported between instances of 'dict' and 'dict'"):
            heapq.heappush(heap, (0, {"id": "b4q"}))
        # The number of the arrival in between also keeps the requests from ever being compared.
        heap = []
        for arrival, request in enumerate(REQUESTS):
            heapq.heappush(heap, (PRIORITY[request["kind"]], arrival, request))
        self.assertEqual([heapq.heappop(heap)[-1]["id"] for _ in range(8)], served(REQUESTS, key))

    def test_no_requests_one_request_and_requests_of_one_kind(self):
        self.assertEqual((served([], key), served([], key_shipped)), ([], []))
        self.assertEqual(served(REQUESTS[:1], key), ["k7f"])
        chats = [{"id": name, "kind": "chat"} for name in ("zz", "mm", "aa", "qq")]
        self.assertEqual(served(chats, key), ["zz", "mm", "aa", "qq"], "one kind is a plain line: first come, first served")
        self.assertEqual(served(chats, key_shipped), ["aa", "mm", "qq", "zz"])
        in_order = [{"id": name, "kind": "chat"} for name in ("a1", "b2", "c3")]
        self.assertEqual(served(in_order, key_shipped), served(in_order, key), "when the ids happen to rise with the arrivals, nothing shows")

    def test_served_takes_any_function_that_makes_a_key(self):
        newest_first = served(REQUESTS, lambda request, arrival: (PRIORITY[request["kind"]], -arrival, request["id"]))
        self.assertEqual(newest_first, ["w8n", "b4q", "m2c", "e5w", "t1a", "p3r", "d9x", "k7f"])
        self.assertNotEqual(newest_first, served(REQUESTS, key_shipped), "what shipped is not newest first either: it is no rule about time at all")
        self.assertEqual(served(REQUESTS, lambda request, arrival: (arrival, request["id"])), ARRIVED, "with the arrival alone, the priorities are gone")
        self.assertEqual(of_kind(ARRIVED, REQUESTS, "embed"), ["t1a", "e5w"])
        self.assertEqual(of_kind([], REQUESTS, "chat"), [])

    def test_inputs_are_not_modified_and_every_call_returns_a_new_list(self):
        requests = copy.deepcopy(REQUESTS)
        first, second = served(REQUESTS, key), served(REQUESTS, key)
        self.assertEqual(first, second)
        self.assertIsNot(first, second)
        served(REQUESTS, key_shipped)
        practice_answer.order_for({"w8n"})
        self.assertEqual(REQUESTS, requests)
        self.assertEqual(PRIORITY, {"chat": 0, "embed": 1, "batch": 2})


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its key_with_plan replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def key_with_plan(request, arrival, paid):")
        end = starter.index("def order_for(paid):")
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def version(self, expression):
        return f'''def key_with_plan(request, arrival, paid):
    plan = 1
    if request["id"] in paid:
        plan = 0
    return {expression}'''

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: w8n is a paid chat request, so it is served first of all; got: m2c b4q w8n t1a e5w k7f d9x p3r\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_puts_the_plan_after_the_arrival(self):
        self.assertEqual(self.first_line_of(self.version('(PRIORITY[request["kind"]], arrival, plan, request["id"])')),
                         "NOT OK: w8n is a paid chat request, so it is served first of all; got: m2c b4q w8n t1a e5w k7f d9x p3r")

    def test_starter_check_catches_a_version_that_puts_the_plan_before_the_priority(self):
        self.assertEqual(self.first_line_of(self.version('(plan, PRIORITY[request["kind"]], arrival, request["id"])')),
                         "NOT OK: the kinds keep their order, and inside a kind the paid requests go first and the others follow as they came: w8n m2c b4q, t1a e5w, p3r k7f d9x; got: w8n p3r m2c b4q t1a e5w k7f d9x")

    def test_starter_check_catches_a_version_that_leaves_the_arrival_out(self):
        self.assertTrue(self.first_line_of(self.version('(PRIORITY[request["kind"]], plan, request["id"])')).endswith("got: w8n b4q m2c e5w t1a p3r d9x k7f"))

    def test_starter_check_catches_a_version_that_gives_the_paid_requests_the_higher_number(self):
        inverted = '''def key_with_plan(request, arrival, paid):
    plan = 0
    if request["id"] in paid:
        plan = 1
    return (PRIORITY[request["kind"]], plan, arrival, request["id"])'''
        self.assertEqual(self.first_line_of(inverted), "NOT OK: w8n is a paid chat request, so it is served first of all; got: m2c b4q w8n t1a e5w k7f d9x p3r")

    def test_starter_check_catches_a_version_with_the_paid_requests_written_into_it(self):
        fixed = '''def key_with_plan(request, arrival, paid):
    plan = 1
    if request["id"] in PAID:
        plan = 0
    return (PRIORITY[request["kind"]], plan, arrival, request["id"])'''
        self.assertEqual(self.first_line_of(fixed), "NOT OK: two paid requests of a kind are served in order of arrival, and m2c came before b4q; got: w8n m2c b4q t1a e5w p3r k7f d9x")

    def test_starter_check_catches_a_version_that_puts_every_request_on_the_paid_plan_when_any_is(self):
        any_paid = '''def key_with_plan(request, arrival, paid):
    plan = 1
    if paid:
        plan = 0
    return (PRIORITY[request["kind"]], plan, -arrival, request["id"])'''
        self.assertEqual(self.first_line_of(any_paid), "NOT OK: the kinds keep their order, and inside a kind the paid requests go first and the others follow as they came: w8n m2c b4q, t1a e5w, p3r k7f d9x; got: w8n b4q m2c e5w t1a p3r d9x k7f")

    def test_starter_check_catches_a_version_that_looks_at_the_plan_for_chat_only(self):
        chat_only = '''def key_with_plan(request, arrival, paid):
    plan = 1
    if request["id"] in paid and request["kind"] == "chat":
        plan = 0
    return (PRIORITY[request["kind"]], plan, arrival, request["id"])'''
        self.assertTrue(self.first_line_of(chat_only).endswith("got: w8n m2c b4q t1a e5w k7f d9x p3r"))

    def test_a_version_that_uses_a_truth_value_for_the_plan_also_prints_the_expected_output(self):
        other = '''def key_with_plan(request, arrival, paid):
    return (PRIORITY[request["kind"]], request["id"] not in paid, arrival, request["id"])'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))
        self.assertLess(False, True, "False sorts before True, as 0 does before 1")

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_the_output_is_the_same_in_whatever_order_a_set_is_walked(self):
        orders = set()
        for seed in range(12):
            orders.add(run_with_hash_seed(["-c", "print(' '.join({'w8n', 'p3r'}))"], seed).stdout.strip())
            result = run_with_hash_seed(["practice_answer.py"], seed)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"), seed)
        self.assertEqual(orders, {"p3r w8n", "w8n p3r"}, "among these seeds the set of the two paid requests is walked in both orders")

    def test_answer_serves_the_paid_requests_of_a_kind_first_and_each_group_as_it_came(self):
        with_plan, paid = practice_answer.key_with_plan, practice_answer.PAID
        self.assertEqual((paid, practice_answer.REQUESTS, practice_answer.PRIORITY), ({"w8n", "p3r"}, REQUESTS, PRIORITY))
        self.assertEqual(with_plan(REQUESTS[5], 5, paid), (0, 0, 5, "w8n"))
        self.assertEqual(with_plan(REQUESTS[1], 1, paid), (0, 1, 1, "m2c"))
        self.assertEqual(practice_answer.order_for(paid), "w8n m2c b4q t1a e5w p3r k7f d9x")
        for chosen in (paid, {"m2c", "b4q"}, {"w8n", "b4q"}, set(), set(ARRIVED), {"t1a"}, {"k7f", "d9x", "p3r"}, {"zzz"}):
            order = practice_answer.order_for(chosen).split()
            self.assertEqual(order, lined_up(REQUESTS, paid_first(chosen)), chosen)
        self.assertEqual(practice_answer.order_for(set()).split(), served(REQUESTS, key))
        self.assertEqual(practice_answer.order_for(set(ARRIVED)).split(), served(REQUESTS, key), "when every request is paid, nobody goes first")
        self.assertEqual(practice_answer.served(REQUESTS, practice_answer.key), served(REQUESTS, key), "the practice file serves as the worked example does")
        self.assertEqual(practice_answer.key(REQUESTS[5], 5), key(REQUESTS[5], 5))

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import heapq"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def key_with_plan(request, arrival, paid):"))
        self.assertEqual(segment(answer, "def order_for(paid):"), segment(starter, "def order_for(paid):"))
        self.assertEqual(segment(starter, "PRIORITY = {", "def key(request, arrival):"), segment(text, "PRIORITY = {", "def key_shipped("), "the practice has the priorities and the requests of the worked example")
        self.assertEqual(segment(starter, "def key(request, arrival):", "def key_with_plan("), segment(text, "def key(request, arrival):", "def of_kind("), "and its key and served, unchanged")


def derive_trace():
    """Everything the animation shows, from the real functions: the requests
    as they arrived, the two orders of service, the same three orders for
    every kind, how many requests are out of their turn, and the practice
    variation."""
    old, new = served(REQUESTS, key_shipped), served(REQUESTS, key)
    kinds = []
    out_of_turn = 0
    for kind in PRIORITY:
        came, was, now = of_kind(ARRIVED, REQUESTS, kind), of_kind(old, REQUESTS, kind), of_kind(new, REQUESTS, kind)
        out_of_turn += sum(one != other for one, other in zip(came, was))
        kinds.append({"kind": kind, "priority": PRIORITY[kind], "arrived": came, "shipped": was, "rule": now})
    return {
        "arrived": [{"id": request["id"], "kind": request["kind"]} for request in REQUESTS],
        "shipped": old, "rule": new, "kinds": kinds, "outOfTurn": out_of_turn,
        "practice": {"paid": sorted(practice_answer.PAID), "order": practice_answer.order_for(practice_answer.PAID).split()},
    }


class AnimationFixtures(unittest.TestCase):
    def test_requests_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "requests.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"priority": PRIORITY, "requests": REQUESTS, "paid": sorted(practice_answer.PAID)})
        self.assertEqual(list(data["priority"]), ["chat", "embed", "batch"])

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
