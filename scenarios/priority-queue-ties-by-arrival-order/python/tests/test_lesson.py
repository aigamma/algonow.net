"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every order of service is
compared with one made another way, with a line of its own for every kind and
no heap (lesson_support.py). The last pin the page's animation, its further
inputs and the limits of what it can draw. The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import heapq
import json
import re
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


def derive_trace(data=None):
    """Everything the animation shows, from the real functions: the requests
    as they arrived, the two orders of service, the same three orders for
    every kind, how many requests are out of their turn, and the practice
    variation. Of the lesson's own requests, or of any input of the same
    fields with the priorities of the gateway, which the functions read."""
    if data is None:
        requests, paid = REQUESTS, practice_answer.PAID
    else:
        assert data["priority"] == PRIORITY, "the functions read the priorities of the gateway"
        requests, paid = data["requests"], data["paid"]
    arrived = [request["id"] for request in requests]
    old, new = served(requests, key_shipped), served(requests, key)
    kinds = []
    out_of_turn = 0
    for kind in PRIORITY:
        came, was, now = of_kind(arrived, requests, kind), of_kind(old, requests, kind), of_kind(new, requests, kind)
        out_of_turn += sum(one != other for one, other in zip(came, was))
        kinds.append({"kind": kind, "priority": PRIORITY[kind], "arrived": came, "shipped": was, "rule": now})

    def make_key(request, arrival):
        return practice_answer.key_with_plan(request, arrival, set(paid))
    return {
        "arrived": [{"id": request["id"], "kind": request["kind"]} for request in requests],
        "shipped": old, "rule": new, "kinds": kinds, "outOfTurn": out_of_turn,
        "practice": {"paid": sorted(paid), "order": practice_answer.served(requests, make_key)},
    }


# The limits of the figure (requestQueueModel.js), mirrored in its order: the model refuses, with the first limit an
# input breaks, any requests whose steps it cannot tell truthfully or whose picture it cannot hold.
PREFIX = "these requests cannot be drawn truthfully: "
FIELDS = ["priority", "requests", "paid"]
GATEWAY = {"chat": 0, "embed": 1, "batch": 2}
MOST_REQUESTS = 8
ID = re.compile("[A-Za-z][A-Za-z0-9]{1,5}")
LEAST_CHAT = 3
LONGEST_LINE = 133
PACE = 60
DURATION = {"intro": 4.2, "keys": 4.4, "tie": 4.4, "rule": 4.4, "ruleServed": 4.4, "kinds": 4.2, "totals": 4.0, "practice": 4.4}
LIMITS = ["fields", "priority", "requests", "request", "id", "kind", "key", "same id", "paid", "chat", "kinds", "tie", "line"]
FURTHER_CAPTIONS = [
    [
        "7 requests in the order in which they arrived: 3 chat, 2 embed and 2 batch. Chat is served first, and batch last.",
        "As shipped, the key of a request is its priority and its id. The heap hands out the smallest key first: (0, r11), (0, r8) and (0, r9).",
        "Inside chat the priorities are equal, so the ids decide: r11 goes before r8, which came first. 5 of 7 requests are served out of their turn.",
        "With the rule, the number of the arrival stands between the priority and the id: (0, 1, r8), (0, 2, r9) and (0, 4, r11).",
        "Now a tie is decided by who came first, and the id is never reached. Chat is served r8, r9 and r11.",
        "The kinds are served in the same order either way: chat, embed and batch. Only the order inside a kind has changed.",
        "0 requests are out of their turn now, where 5 were.",
        "Practice variation: paid requests go first inside their kind. With r12 on the paid plan, the order is r8 r9 r11, r12 r10, r7 r13.",
    ],
    [
        "8 requests in the order in which they arrived: 4 chat, 2 embed and 2 batch. Chat is served first, and batch last.",
        "As shipped, the key of a request is its priority and its id. The heap hands out the smallest key first: (0, c8a), (0, h1q) and (0, m5d).",
        "Inside chat the priorities are equal, so the ids decide: c8a goes before x2f, which came first. 7 of 8 requests are served out of their turn.",
        "With the rule, the number of the arrival stands between the priority and the id: (0, 0, x2f), (0, 2, c8a), (0, 4, m5d) and (0, 7, h1q).",
        "Now a tie is decided by who came first, and the id is never reached. Chat is served x2f, c8a, m5d and h1q.",
        "The kinds are served in the same order either way: chat, embed and batch. Only the order inside a kind has changed.",
        "0 requests are out of their turn now, where 7 were.",
        "Practice variation: paid requests go first inside their kind. With h1q and m5d on the paid plan, the order is m5d h1q x2f c8a, v4k d7n, q6r j3t.",
    ],
]


def keyed(value, keys):
    """A mapping of exactly these keys, as JSON reads an object."""
    return isinstance(value, dict) and len(value) == len(keys) and all(key in value for key in keys)


def same_number(value, wanted):
    """A value equal to a number, as JavaScript reads it from JSON: a bool is no number."""
    return isinstance(value, (int, float)) and not isinstance(value, bool) and value == wanted


def joined(words):
    """Words joined as the captions join them: with commas, and the last with and."""
    return "".join(words) if len(words) < 2 else f"{', '.join(words[:-1])} and {words[-1]}"


def key_text(parts):
    """A key as the figure writes it, in parentheses."""
    return "(" + ", ".join(str(part) for part in parts) + ")"


def captions_of(trace):
    """The figure's eight captions of a trace, with the seconds each is on show, as buildTimeline writes them."""
    arrived, kinds, shipped, out_of_turn, practice = trace["arrived"], trace["kinds"], trace["shipped"], trace["outOfTurn"], trace["practice"]
    first = kinds[0]
    arrival = {entry["id"]: place for place, entry in enumerate(arrived)}
    named = first["kind"][0].upper() + first["kind"][1:]
    grouped = ", ".join(" ".join(name for name in practice["order"] if name in entry["arrived"]) for entry in kinds)
    counts = joined([f"{len(entry['arrived'])} {entry['kind']}" for entry in kinds])
    texts = [
        ("intro", f"{len(arrived)} requests in the order in which they arrived: {counts}. {named} is served first, and {kinds[-1]['kind']} last."),
        ("keys", "As shipped, the key of a request is its priority and its id. The heap hands out the smallest key first: "
                 f"{joined([key_text([first['priority'], name]) for name in shipped[:3]])}."),
        ("tie", f"Inside {first['kind']} the priorities are equal, so the ids decide: {first['shipped'][0]} goes before {first['arrived'][0]}, which came first. "
                f"{out_of_turn} of {len(arrived)} requests are served out of their turn."),
        ("rule", "With the rule, the number of the arrival stands between the priority and the id: "
                 f"{joined([key_text([first['priority'], arrival[name], name]) for name in first['arrived']])}."),
        ("ruleServed", f"Now a tie is decided by who came first, and the id is never reached. {named} is served {joined(first['rule'])}."),
        ("kinds", f"The kinds are served in the same order either way: {joined([entry['kind'] for entry in kinds])}. Only the order inside a kind has changed."),
        ("totals", f"0 requests are out of their turn now, where {out_of_turn} were."),
        ("practice", f"Practice variation: paid requests go first inside their kind. With {joined(practice['paid'])} on the paid plan, the order is {grouped}."),
    ]
    return [(kind, DURATION[kind], text) for kind, text in texts]


def shipped_line(trace):
    """The line at the foot that says how many requests are out of their turn as shipped, as the figure writes it."""
    chat = trace["kinds"][0]
    return (f"as shipped, {trace['outOfTurn']} of {len(trace['arrived'])} requests are served out of their turn: "
            f"{chat['kind']} came {' '.join(chat['arrived'])}, and is served {' '.join(chat['shipped'])}")


def practice_line(trace):
    """The line of the practice at the foot, as the figure writes it."""
    practice = trace["practice"]
    return f"practice: with {' and '.join(practice['paid'])} on the paid plan, the order is {' '.join(practice['order'])}"


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, FIELDS):
        return "fields"
    priority, requests, paid = data["priority"], data["requests"], data["paid"]
    kinds = list(GATEWAY)
    if not (keyed(priority, kinds) and list(priority) == kinds and all(same_number(priority[kind], GATEWAY[kind]) for kind in kinds)):
        return "priority"
    if not (isinstance(requests, list) and len(requests) <= MOST_REQUESTS):
        return "requests"
    if not all(keyed(request, ["id", "kind"]) for request in requests):
        return "request"
    if not all(isinstance(request["id"], str) and ID.fullmatch(request["id"]) and re.search("[0-9]", request["id"]) for request in requests):
        return "id"
    if not all(request["kind"] in kinds for request in requests):
        return "kind"
    for place, request in enumerate(requests):
        if 150 + 92 * place + 42 + len(key_text([GATEWAY[request["kind"]], place, request["id"]])) * 0.6 * 10.5 / 2 > 872:
            return "key"
    ids = [request["id"] for request in requests]
    if len(set(ids)) != len(ids):
        return "same id"
    if not (isinstance(paid, list) and len(paid) >= 1 and all(isinstance(name, str) and name in ids for name in paid) and len(set(paid)) == len(paid)):
        return "paid"
    trace = derive_trace(data)
    chat, *others = trace["kinds"]
    if len(chat["arrived"]) < LEAST_CHAT:
        return "chat"
    if any(not entry["arrived"] for entry in others):
        return "kinds"
    if chat["shipped"][0] == chat["arrived"][0]:
        return "tie"
    if len(shipped_line(trace)) > LONGEST_LINE or len(practice_line(trace)) > LONGEST_LINE:
        return "line"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


GONE = "@gone@"
# Inputs at the edges of the limits: the same list, under the same names, as the node suite's. Each is the lesson's
# requests, the numbered burst or the busier one with changes, a path and a value each (GONE takes the name away), or
# a whole input. Each is drawn (key None), or refused at the first limit it breaks.
LIMIT_CASES = json.loads(r"""[
  {"name": "an input with a further field", "base": "lesson", "changes": [[["note"], "staging"]], "key": "fields"},
  {"name": "an input without its paid requests", "base": "lesson", "changes": [[["paid"], "@gone@"]], "key": "fields"},
  {"name": "an input whose requests are named jobs", "base": "lesson", "changes": [[["jobs"], [{"id": "k7f", "kind": "batch"}, {"id": "m2c", "kind": "chat"}, {"id": "d9x", "kind": "batch"}, {"id": "b4q", "kind": "chat"}, {"id": "t1a", "kind": "embed"}, {"id": "w8n", "kind": "chat"}, {"id": "p3r", "kind": "batch"}, {"id": "e5w", "kind": "embed"}]], [["requests"], "@gone@"]], "key": "fields"},
  {"name": "a list for an input", "base": null, "input": [{"chat": 0, "embed": 1, "batch": 2}, [{"id": "k7f", "kind": "batch"}, {"id": "m2c", "kind": "chat"}, {"id": "d9x", "kind": "batch"}, {"id": "b4q", "kind": "chat"}, {"id": "t1a", "kind": "embed"}, {"id": "w8n", "kind": "chat"}, {"id": "p3r", "kind": "batch"}, {"id": "e5w", "kind": "embed"}], ["p3r", "w8n"]], "key": "fields"},
  {"name": "null for an input", "base": null, "input": null, "key": "fields"},
  {"name": "a text for an input", "base": null, "input": "requests.json", "key": "fields"},
  {"name": "an empty object for an input", "base": null, "input": {}, "key": "fields"},
  {"name": "the priorities in another order", "base": "lesson", "changes": [[["priority"], {"embed": 1, "chat": 0, "batch": 2}]], "key": "priority"},
  {"name": "chat after embed", "base": "lesson", "changes": [[["priority"], {"chat": 1, "embed": 0, "batch": 2}]], "key": "priority"},
  {"name": "a fourth kind", "base": "lesson", "changes": [[["priority"], {"chat": 0, "embed": 1, "batch": 2, "audio": 3}]], "key": "priority"},
  {"name": "priorities without batch", "base": "lesson", "changes": [[["priority"], {"chat": 0, "embed": 1}]], "key": "priority"},
  {"name": "a priority of true for embed, which Python counts as 1", "base": "lesson", "changes": [[["priority", "embed"], true]], "key": "priority"},
  {"name": "a priority of 0 as text for chat", "base": "lesson", "changes": [[["priority", "chat"], "0"]], "key": "priority"},
  {"name": "a priority of 2.0000000000000004 for batch", "base": "lesson", "changes": [[["priority", "batch"], 2.0000000000000004]], "key": "priority"},
  {"name": "a priority of null for batch", "base": "lesson", "changes": [[["priority", "batch"], null]], "key": "priority"},
  {"name": "priorities as a list", "base": "lesson", "changes": [[["priority"], [0, 1, 2]]], "key": "priority"},
  {"name": "priorities as null", "base": "lesson", "changes": [[["priority"], null]], "key": "priority"},
  {"name": "priorities as null and requests as null, refused at the priorities first", "base": "lesson", "changes": [[["priority"], null], [["requests"], null]], "key": "priority"},
  {"name": "a priority of 1.0 for embed, which JSON reads as 1", "base": "lesson", "changes": [[["priority", "embed"], 1.0]], "key": null},
  {"name": "a priority of -0.0 for chat, which is 0 in both languages", "base": "lesson", "changes": [[["priority", "chat"], -0.0]], "key": null},
  {"name": "nine requests, one more than a row has room for", "base": "lesson", "changes": [[["requests"], [{"id": "k7f", "kind": "batch"}, {"id": "m2c", "kind": "chat"}, {"id": "d9x", "kind": "batch"}, {"id": "b4q", "kind": "chat"}, {"id": "t1a", "kind": "embed"}, {"id": "w8n", "kind": "chat"}, {"id": "p3r", "kind": "batch"}, {"id": "e5w", "kind": "embed"}, {"id": "z1z", "kind": "batch"}]]], "key": "requests"},
  {"name": "requests as an object", "base": "lesson", "changes": [[["requests"], {"0": {"id": "k7f", "kind": "batch"}}]], "key": "requests"},
  {"name": "requests as null", "base": "lesson", "changes": [[["requests"], null]], "key": "requests"},
  {"name": "requests as a text", "base": "lesson", "changes": [[["requests"], "k7f m2c"]], "key": "requests"},
  {"name": "no requests, so no paid request is among them", "base": "lesson", "changes": [[["requests"], []]], "key": "paid"},
  {"name": "five requests, the fewest there can be", "base": null, "input": {"priority": {"chat": 0, "embed": 1, "batch": 2}, "requests": [{"id": "n4c", "kind": "chat"}, {"id": "e2m", "kind": "embed"}, {"id": "k9c", "kind": "chat"}, {"id": "b1t", "kind": "batch"}, {"id": "c3c", "kind": "chat"}], "paid": ["e2m"]}, "key": null},
  {"name": "eight requests, six of them chat", "base": null, "input": {"priority": {"chat": 0, "embed": 1, "batch": 2}, "requests": [{"id": "s6a", "kind": "chat"}, {"id": "b2b", "kind": "batch"}, {"id": "q5a", "kind": "chat"}, {"id": "e1e", "kind": "embed"}, {"id": "m4a", "kind": "chat"}, {"id": "k3a", "kind": "chat"}, {"id": "g2a", "kind": "chat"}, {"id": "d1a", "kind": "chat"}], "paid": ["d1a"]}, "key": null},
  {"name": "a request without its kind", "base": "lesson", "changes": [[["requests", 2], {"id": "d9x"}]], "key": "request"},
  {"name": "a request with a further field", "base": "lesson", "changes": [[["requests", 2], {"id": "d9x", "kind": "batch", "tokens": 900}]], "key": "request"},
  {"name": "a request as a list", "base": "lesson", "changes": [[["requests", 2], ["d9x", "batch"]]], "key": "request"},
  {"name": "a request as a text", "base": "lesson", "changes": [[["requests", 2], "d9x"]], "key": "request"},
  {"name": "a request as null", "base": "lesson", "changes": [[["requests", 7], null]], "key": "request"},
  {"name": "an id of seven characters, one more than a key keeps clear of the next", "base": "lesson", "changes": [[["requests", 0, "id"], "k7f2a9q"]], "key": "id"},
  {"name": "an id of six characters, the most there can be", "base": "lesson", "changes": [[["requests", 0, "id"], "k7f2a9"]], "key": null},
  {"name": "ids of six characters under neighbouring requests", "base": "lesson", "changes": [[["requests", 2, "id"], "d9xa2b"], [["requests", 3, "id"], "b4qa2b"]], "key": null},
  {"name": "an id of one letter", "base": "lesson", "changes": [[["requests", 0, "id"], "k"]], "key": "id"},
  {"name": "an id that is a word, chat, with no digit in it", "base": "lesson", "changes": [[["requests", 0, "id"], "chat"]], "key": "id"},
  {"name": "an id that begins with a digit", "base": "lesson", "changes": [[["requests", 0, "id"], "7kf"]], "key": "id"},
  {"name": "an id of digits alone", "base": "lesson", "changes": [[["requests", 0, "id"], "707"]], "key": "id"},
  {"name": "an id with a hyphen", "base": "lesson", "changes": [[["requests", 0, "id"], "k-7f"]], "key": "id"},
  {"name": "an id with a newline at its end", "base": "lesson", "changes": [[["requests", 0, "id"], "k7f\n"]], "key": "id"},
  {"name": "an id beyond ASCII", "base": "lesson", "changes": [[["requests", 0, "id"], "k7é"]], "key": "id"},
  {"name": "an id that is a number", "base": "lesson", "changes": [[["requests", 0, "id"], 7]], "key": "id"},
  {"name": "an id of null", "base": "lesson", "changes": [[["requests", 0, "id"], null]], "key": "id"},
  {"name": "an id that is a list of one text", "base": "lesson", "changes": [[["requests", 0, "id"], ["k7f"]]], "key": "id"},
  {"name": "an id of null with a kind of null, refused at the id first", "base": "lesson", "changes": [[["requests", 1], {"id": null, "kind": null}]], "key": "id"},
  {"name": "an id of seven characters under the last request, refused at the id before its key", "base": "lesson", "changes": [[["requests", 7, "id"], "e5wxyzq"]], "key": "id"},
  {"name": "an id in capitals, which sorts before every small letter", "base": "lesson", "changes": [[["requests", 0, "id"], "K7F"]], "key": null},
  {"name": "a chat id in capitals that the ids put first", "base": "lesson", "changes": [[["requests", 5, "id"], "W8N"], [["paid"], ["W8N", "p3r"]]], "key": null},
  {"name": "a kind the gateway has no priority for", "base": "lesson", "changes": [[["requests", 0, "kind"], "audio"]], "key": "kind"},
  {"name": "a kind in capitals", "base": "lesson", "changes": [[["requests", 1, "kind"], "Chat"]], "key": "kind"},
  {"name": "a kind with a space at its end", "base": "lesson", "changes": [[["requests", 1, "kind"], "chat "]], "key": "kind"},
  {"name": "a kind of null", "base": "lesson", "changes": [[["requests", 1, "kind"], null]], "key": "kind"},
  {"name": "a kind that is a priority", "base": "lesson", "changes": [[["requests", 1, "kind"], 0]], "key": "kind"},
  {"name": "a last id of four characters, whose key with the rule would end past the margin", "base": "lesson", "changes": [[["requests", 7, "id"], "e5wq"]], "key": "key"},
  {"name": "a last id of three characters, whose key with the rule ends at 870.65 px", "base": "lesson", "changes": [[["requests", 7, "id"], "z9z"]], "key": null},
  {"name": "seven requests with a last id of six characters", "base": "numbered", "changes": [[["requests", 6, "id"], "r13abc"]], "key": null},
  {"name": "eight requests with ids of four characters", "base": "busier", "changes": [[["requests", 0, "id"], "x2fa"], [["requests", 1, "id"], "q6ra"], [["requests", 2, "id"], "c8aa"], [["requests", 3, "id"], "v4ka"], [["requests", 4, "id"], "m5da"], [["requests", 5, "id"], "j3ta"], [["requests", 6, "id"], "d7na"], [["requests", 7, "id"], "h1qa"], [["paid"], ["h1qa", "m5da"]]], "key": "key"},
  {"name": "an id of four characters given twice, the second under the last request, refused at its key first", "base": "lesson", "changes": [[["requests", 6, "id"], "p3rq"], [["requests", 7, "id"], "p3rq"], [["paid"], ["w8n"]]], "key": "key"},
  {"name": "an id given twice", "base": "lesson", "changes": [[["requests", 2, "id"], "k7f"]], "key": "same id"},
  {"name": "an id given twice, in two kinds", "base": "lesson", "changes": [[["requests", 7, "id"], "m2c"]], "key": "same id"},
  {"name": "an id given twice and a paid id that is no request, refused at the id first", "base": "lesson", "changes": [[["requests", 2, "id"], "k7f"], [["paid"], ["zz9"]]], "key": "same id"},
  {"name": "two ids that differ only in capitals", "base": "lesson", "changes": [[["requests", 0, "id"], "M2C"]], "key": null},
  {"name": "no paid requests", "base": "lesson", "changes": [[["paid"], []]], "key": "paid"},
  {"name": "a paid id that is no request", "base": "lesson", "changes": [[["paid"], ["p3r", "zz9"]]], "key": "paid"},
  {"name": "a paid id given twice", "base": "lesson", "changes": [[["paid"], ["p3r", "p3r"]]], "key": "paid"},
  {"name": "paid requests as a text", "base": "lesson", "changes": [[["paid"], "w8n"]], "key": "paid"},
  {"name": "paid requests as null", "base": "lesson", "changes": [[["paid"], null]], "key": "paid"},
  {"name": "paid requests as an object", "base": "lesson", "changes": [[["paid"], {"w8n": true}]], "key": "paid"},
  {"name": "a paid id that is a number", "base": "lesson", "changes": [[["paid"], ["p3r", 8]]], "key": "paid"},
  {"name": "a paid id in other capitals", "base": "lesson", "changes": [[["paid"], ["p3r", "W8N"]]], "key": "paid"},
  {"name": "paid ids out of order, which the figure sorts", "base": "lesson", "changes": [[["paid"], ["w8n", "p3r"]]], "key": null},
  {"name": "one paid request, already first in its kind", "base": "lesson", "changes": [[["paid"], ["m2c"]]], "key": null},
  {"name": "every request of the numbered burst paid", "base": "numbered", "changes": [[["paid"], ["r7", "r8", "r9", "r10", "r11", "r12", "r13"]]], "key": null},
  {"name": "two chat requests", "base": "lesson", "changes": [[["requests", 5, "kind"], "embed"]], "key": "chat"},
  {"name": "one chat request", "base": "lesson", "changes": [[["requests", 1, "kind"], "embed"], [["requests", 3, "kind"], "batch"]], "key": "chat"},
  {"name": "two chat requests and no embed request, refused at chat first", "base": "lesson", "changes": [[["requests", 5, "kind"], "batch"], [["requests", 4, "kind"], "batch"], [["requests", 7, "kind"], "batch"]], "key": "chat"},
  {"name": "no chat requests", "base": "lesson", "changes": [[["requests", 1, "kind"], "embed"], [["requests", 3, "kind"], "embed"], [["requests", 5, "kind"], "batch"]], "key": "chat"},
  {"name": "no embed requests", "base": "lesson", "changes": [[["requests", 4, "kind"], "chat"], [["requests", 7, "kind"], "batch"]], "key": "kinds"},
  {"name": "no batch requests", "base": "lesson", "changes": [[["requests", 0, "kind"], "embed"], [["requests", 2, "kind"], "chat"], [["requests", 6, "kind"], "embed"]], "key": "kinds"},
  {"name": "no embed requests and the first chat request with the smallest id, refused at the kinds first", "base": "lesson", "changes": [[["requests", 1, "id"], "a1a"], [["requests", 4, "kind"], "batch"], [["requests", 7, "kind"], "batch"]], "key": "kinds"},
  {"name": "one embed request", "base": "lesson", "changes": [[["requests", 7, "kind"], "batch"]], "key": null},
  {"name": "the first chat request with the smallest id", "base": "lesson", "changes": [[["requests", 1, "id"], "a1a"]], "key": "tie"},
  {"name": "chat ids in the order of arrival", "base": "busier", "changes": [[["requests", 0, "id"], "a1f"], [["requests", 2, "id"], "b8a"], [["requests", 4, "id"], "c5d"], [["requests", 7, "id"], "d1q"], [["paid"], ["c5d", "d1q"]]], "key": "tie"},
  {"name": "the numbered burst with r8 numbered r08, which sorts first", "base": "numbered", "changes": [[["requests", 1, "id"], "r08"]], "key": "tie"},
  {"name": "every request paid and the first chat request with the smallest id, refused at the tie first", "base": "lesson", "changes": [[["requests", 1, "id"], "a1a"], [["paid"], ["a1a", "b4q", "d9x", "e5w", "k7f", "p3r", "t1a", "w8n"]]], "key": "tie"},
  {"name": "chat in order but for its first two", "base": "busier", "changes": [[["requests", 0, "id"], "b2f"], [["requests", 2, "id"], "a8a"], [["requests", 4, "id"], "m5d"], [["requests", 7, "id"], "n1q"], [["paid"], ["m5d", "n1q"]]], "key": null},
  {"name": "a line as shipped of 132 characters, the longest there can be", "base": null, "input": {"priority": {"chat": 0, "embed": 1, "batch": 2}, "requests": [{"id": "z0", "kind": "chat"}, {"id": "e1m", "kind": "embed"}, {"id": "y1qq", "kind": "chat"}, {"id": "b2t", "kind": "batch"}, {"id": "x2qq", "kind": "chat"}, {"id": "w3q", "kind": "chat"}, {"id": "v4q", "kind": "chat"}, {"id": "u5q", "kind": "chat"}], "paid": ["z0"]}, "key": null},
  {"name": "a line as shipped of 134 characters, past the margin", "base": null, "input": {"priority": {"chat": 0, "embed": 1, "batch": 2}, "requests": [{"id": "z0", "kind": "chat"}, {"id": "e1m", "kind": "embed"}, {"id": "y1qq", "kind": "chat"}, {"id": "b2t", "kind": "batch"}, {"id": "x2qq", "kind": "chat"}, {"id": "w3qq", "kind": "chat"}, {"id": "v4q", "kind": "chat"}, {"id": "u5q", "kind": "chat"}], "paid": ["z0"]}, "key": "line"},
  {"name": "every request of the lesson paid", "base": "lesson", "changes": [[["paid"], ["b4q", "d9x", "e5w", "k7f", "m2c", "p3r", "t1a", "w8n"]]], "key": "line"},
  {"name": "a line of the practice of 133 characters, the longest there can be", "base": null, "input": {"priority": {"chat": 0, "embed": 1, "batch": 2}, "requests": [{"id": "k7", "kind": "batch"}, {"id": "m2", "kind": "chat"}, {"id": "d9x", "kind": "batch"}, {"id": "b4q", "kind": "chat"}, {"id": "t1a", "kind": "embed"}, {"id": "w8n", "kind": "chat"}, {"id": "p3r", "kind": "batch"}, {"id": "e5w", "kind": "embed"}], "paid": ["b4q", "d9x", "e5w", "k7", "m2", "p3r", "t1a", "w8n"]}, "key": null},
  {"name": "a line of the practice of 134 characters, past the margin", "base": null, "input": {"priority": {"chat": 0, "embed": 1, "batch": 2}, "requests": [{"id": "k7", "kind": "batch"}, {"id": "m2cccc", "kind": "chat"}, {"id": "d9x", "kind": "batch"}, {"id": "b4q", "kind": "chat"}, {"id": "t1a", "kind": "embed"}, {"id": "w8n", "kind": "chat"}, {"id": "p3r", "kind": "batch"}, {"id": "e5w", "kind": "embed"}], "paid": ["b4q", "d9x", "e5w", "m2cccc", "p3r", "t1a", "w8n"]}, "key": "line"}
]""")


def input_of(case):
    """The input of an edge case: its base with its changes made, or its whole input."""
    if case["base"] is None:
        return copy.deepcopy(case["input"])
    lesson = json.loads((FIXTURES / "requests.json").read_text(encoding="utf-8"))
    numbered, busier = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    data = copy.deepcopy({"lesson": lesson, "numbered": numbered, "busier": busier}[case["base"]])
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
    def test_requests_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "requests.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"priority": PRIORITY, "requests": REQUESTS, "paid": sorted(practice_answer.PAID)})
        self.assertEqual(list(data["priority"]), ["chat", "embed", "batch"])

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


PUBLISHED_CAPTIONS = [
    "8 requests in the order in which they arrived: 3 chat, 2 embed and 3 batch. Chat is served first, and batch last.",
    "As shipped, the key of a request is its priority and its id. The heap hands out the smallest key first: (0, b4q), (0, m2c) and (0, w8n).",
    "Inside chat the priorities are equal, so the ids decide: b4q goes before m2c, which came first. 6 of 8 requests are served out of their turn.",
    "With the rule, the number of the arrival stands between the priority and the id: (0, 1, m2c), (0, 3, b4q) and (0, 5, w8n).",
    "Now a tie is decided by who came first, and the id is never reached. Chat is served m2c, b4q and w8n.",
    "The kinds are served in the same order either way: chat, embed and batch. Only the order inside a kind has changed.",
    "0 requests are out of their turn now, where 6 were.",
    "Practice variation: paid requests go first inside their kind. With p3r and w8n on the paid plan, the order is w8n m2c b4q, t1a e5w, p3r k7f d9x.",
]


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further bursts of requests, and turns away any input it could not draw
    truthfully. These pin both further inputs to the lesson's functions, and the limits to their edges."""

    def claims_hold(self, data, trace, what):
        """What the captions say of an input, checked another way: the orders made with a line for every kind and no
        heap (lesson_support.py), the ids of a line sorted as text as shipped, and the turns counted request by request.
        There are three chat requests or more and a request of every kind; chat is served first and batch last in every
        order; the first three served as shipped are the chat requests with the smallest ids, and the first of them came
        after another; two or more requests are out of their turn; with the rule every kind is served as it came; and in
        the practice the paid requests of a kind go first, and each group as it came."""
        requests, paid = data["requests"], data["paid"]
        kind_of = {request["id"]: request["kind"] for request in requests}
        arrived = [request["id"] for request in requests]
        shipped, rule, practice = lined_up(requests, sorted), lined_up(requests), lined_up(requests, paid_first(set(paid)))
        self.assertEqual((trace["arrived"], trace["shipped"], trace["rule"], trace["practice"]), ([{"id": request["id"], "kind": request["kind"]} for request in requests], shipped, rule,
                                                                                             {"paid": sorted(paid), "order": practice}), what)
        kinds = [{"kind": kind, "priority": GATEWAY[kind], "arrived": [name for name in arrived if kind_of[name] == kind], "shipped": [name for name in shipped if kind_of[name] == kind],
                  "rule": [name for name in rule if kind_of[name] == kind]} for kind in GATEWAY]
        self.assertEqual(trace["kinds"], kinds, what)
        out_of_turn = sum(1 for entry in kinds for came, went in zip(entry["arrived"], entry["shipped"]) if came != went)
        self.assertEqual(trace["outOfTurn"], out_of_turn, what)
        chat = kinds[0]
        self.assertTrue(len(chat["arrived"]) >= 3 and all(entry["arrived"] for entry in kinds), f"{what}: three chat requests, and every kind")
        places = [entry["kind"] for entry in kinds for _ in entry["arrived"]]
        self.assertEqual([[kind_of[name] for name in order] for order in (shipped, rule, practice)], [places] * 3, f"{what}: chat first and batch last, in every order")
        self.assertEqual(shipped[:3], sorted(chat["arrived"])[:3], f"{what}: the three smallest keys")
        self.assertGreater(chat["arrived"].index(chat["shipped"][0]), 0, f"{what}: the ids put a later request first")
        self.assertGreaterEqual(out_of_turn, 2, f"{what}: requests out of their turn")
        for entry in kinds:
            self.assertEqual(entry["rule"], entry["arrived"], f"{what}: {entry['kind']}, first come, first served")
            self.assertEqual([name for name in practice if kind_of[name] == entry["kind"]], [name for name in entry["arrived"] if name in paid] + [name for name in entry["arrived"] if name not in paid], what)

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further bursts of requests (alternate-inputs.json): seven requests that
        a gateway numbers r7 to r13, whose ids the heap compares as text, so that as shipped r11 goes before r8 and r9,
        and r13 before r7, while r10 and r12 of embed keep their turn; and eight requests where the first chat request,
        x2f, has the largest id of its kind and is served after three that came after it, and only m5d keeps its turn,
        while in the practice the two paid chat requests, m5d and h1q, go first in the order they came. Each trace
        (alternate-traces.json) is what the real functions give with the requests, and the captions say what was found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = json.loads((FIXTURES / "requests.json").read_text(encoding="utf-8"))
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own requests are traced as before")
        for data, trace, what in zip([own, *inputs], [derive_trace(), *traces], ["the lesson", "the numbered requests", "the busier burst"]):
            self.assertEqual((list(data), data["priority"]), (["priority", "requests", "paid"], PRIORITY), what)
            self.assertEqual(limits_broken(data), [], what)
            self.claims_hold(data, trace, what)
            requests = data["requests"]
            self.assertEqual((served(requests, key_shipped), served(requests, key)), (lined_up(requests, sorted), lined_up(requests)), what)
            self.assertEqual(practice_answer.served(requests, lambda request, arrival: practice_answer.key_with_plan(request, arrival, set(data["paid"]))),
                             lined_up(requests, paid_first(set(data["paid"]))), what)
        self.assertEqual([(len(trace["arrived"]), [f"{entry['kind']} {' '.join(entry['arrived'])} | {' '.join(entry['shipped'])}" for entry in trace["kinds"]], " ".join(trace["shipped"]),
                           " ".join(trace["rule"]), trace["outOfTurn"], f"{' '.join(trace['practice']['paid'])}: {' '.join(trace['practice']['order'])}") for trace in [derive_trace(), *traces]], [
            (8, ["chat m2c b4q w8n | b4q m2c w8n", "embed t1a e5w | e5w t1a", "batch k7f d9x p3r | d9x k7f p3r"], "b4q m2c w8n e5w t1a d9x k7f p3r", "m2c b4q w8n t1a e5w k7f d9x p3r", 6,
             "p3r w8n: w8n m2c b4q t1a e5w p3r k7f d9x"),
            (7, ["chat r8 r9 r11 | r11 r8 r9", "embed r10 r12 | r10 r12", "batch r7 r13 | r13 r7"], "r11 r8 r9 r10 r12 r13 r7", "r8 r9 r11 r10 r12 r7 r13", 5,
             "r12: r8 r9 r11 r12 r10 r7 r13"),
            (8, ["chat x2f c8a m5d h1q | c8a h1q m5d x2f", "embed v4k d7n | d7n v4k", "batch q6r j3t | j3t q6r"], "c8a h1q m5d x2f d7n v4k j3t q6r", "x2f c8a m5d h1q v4k d7n q6r j3t", 7,
             "h1q m5d: m5d h1q x2f c8a v4k d7n q6r j3t")])
        self.assertEqual([caption for _, _, caption in captions_of(derive_trace())], PUBLISHED_CAPTIONS, "the lesson's own captions are as before")
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        for trace in traces:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, PACE)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. Every limit refuses an input first."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (92, 92))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 18)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS), "every limit refuses an input first")
        # Where the two languages part, the limits refuse the input in both, or both draw it alike. True is the number 1
        # in Python and no number in JavaScript; JSON's 1.0 is a float in Python and the whole number 1 in JavaScript, and
        # -0.0 is 0 in both, so the keys are written with the priorities of the gateway; and both sort texts by their
        # code points, so capitals go before every small letter.
        by_name = {name: data for name, data, _ in cases}
        self.assertEqual((True == 1, 1.0 == 1, -0.0 == 0, sorted(["b4q", "W8N", "m2c"])), (True, True, True, ["W8N", "b4q", "m2c"]))
        for name, key in (("a priority of true for embed, which Python counts as 1", "priority"), ("a priority of 1.0 for embed, which JSON reads as 1", None),
                          ("a priority of -0.0 for chat, which is 0 in both languages", None), ("a priority of 2.0000000000000004 for batch", "priority"),
                          ("an id that is a number", "id"), ("an id beyond ASCII", "id"), ("an id with a newline at its end", "id"), ("a paid id that is a number", "paid"),
                          ("a paid id in other capitals", "paid"), ("two ids that differ only in capitals", None), ("a chat id in capitals that the ids put first", None)):
            self.assertEqual(limits_broken(by_name[name]), [key] if key else [], name)
        # A row has room for 8 tiles: the eighth runs from 794 to 878 px, and a ninth would run from 886 past the canvas
        # at 900. A key with the rule of 14 characters, with an id of six, is 88.2 px wide at 0.6 em of 10.5 px and keeps
        # clear of the key beside it, 92 px along, and one of 15 would not. Under the last of eight requests, centred at
        # 836 px, a key of 11 characters ends at 870.65, within 872, and one of 12 at 873.8. A line of 133 characters
        # written from 28 px ends at 865.9, and one of 134 at 872.2. Each chat id is written twice in the line as shipped,
        # so its length is even, and the longest drawn has 132 characters.
        em = 0.6 * 10.5
        self.assertEqual((150 + (MOST_REQUESTS - 1) * 92, 150 + (MOST_REQUESTS - 1) * 92 + 84, 150 + MOST_REQUESTS * 92), (794, 878, 886))
        self.assertEqual([round(value, 6) for value in (14 * em, 15 * em, 836 + 11 * em / 2, 836 + 12 * em / 2, 28 + LONGEST_LINE * em, 28 + (LONGEST_LINE + 1) * em)],
                         [88.2, 94.5, 870.65, 873.8, 865.9, 872.2])
        lengths = [(len(shipped_line(derive_trace(data))), len(practice_line(derive_trace(data)))) for data in drawn.values()]
        self.assertEqual((max(shipped for shipped, _ in lengths), max(practice for _, practice in lengths)), (132, 133))
        self.assertTrue(all(shipped % 2 == 0 for shipped, _ in lengths))
        for name, data in drawn.items():
            with self.subTest(name):
                trace = derive_trace(data)
                self.claims_hold(data, trace, name)
                self.assertTrue(all(len(caption) / seconds <= PACE for _, seconds, caption in captions_of(trace)), name)

    def test_every_count_the_limits_allow_is_drawn_and_every_other_is_refused(self):
        """Every split of up to nine requests among the three kinds, with ids of every length from one character to
        seven and every number of paid requests from none to one more than there are requests: the limits draw exactly
        those worked out here from the counts and the lines they give, 406 of them, and refuse every other. The kinds
        take turns as they come, the ids of a kind fall so that the last to come is the smallest, and the last to come
        are paid. The captions of each are read at 60 characters a second at most, and the longest lines reach their
        limits. The node suite holds the model to the same counts."""
        def id_of(letter, rank, length):
            return letter if length == 1 else f"{letter}{rank}" + "q" * (length - 2)

        allowed = 0
        longest = [0, 0]
        fastest = 0
        for count in range(10):
            for chat in range(count + 1):
                for embed in range(count - chat + 1):
                    counts = {"chat": chat, "embed": embed, "batch": count - chat - embed}
                    for length in range(1, 8):
                        lines = {kind: [{"id": id_of(kind[0], counts[kind] - 1 - rank, length), "kind": kind} for rank in range(counts[kind])] for kind in GATEWAY}
                        requests = []
                        while any(lines.values()):
                            for kind in GATEWAY:
                                if lines[kind]:
                                    requests.append(lines[kind].pop(0))
                        ids = [request["id"] for request in requests]
                        for paid_count in range(count + 2):
                            paid = [] if paid_count == 0 else (ids[len(ids) - paid_count:] if paid_count <= count else [*ids, "zz9"])
                            data = {"priority": dict(GATEWAY), "requests": requests, "paid": paid}
                            # Under the eighth request a key with the rule of 8 characters and the id fits within the
                            # margin only with an id of three characters or fewer.
                            shaped = (count <= MOST_REQUESTS and 2 <= length <= 6 and 1 <= paid_count <= count and chat >= LEAST_CHAT and embed >= 1 and counts["batch"] >= 1
                                      and (count < MOST_REQUESTS or length <= 3))
                            trace = derive_trace(data) if shaped else None
                            allow = shaped and len(shipped_line(trace)) <= LONGEST_LINE and len(practice_line(trace)) <= LONGEST_LINE
                            with self.subTest(count=count, chat=chat, embed=embed, length=length, paid=paid_count):
                                self.assertEqual(limits_broken(data) == [], allow)
                                if allow:
                                    allowed += 1
                                    self.claims_hold(data, trace, f"{counts}, ids of {length}, {paid_count} paid")
                                    fastest = max([fastest] + [len(caption) / seconds for _, seconds, caption in captions_of(trace)])
                                    longest = [max(longest[0], len(shipped_line(trace))), max(longest[1], len(practice_line(trace)))]
        self.assertEqual((allowed, longest), (406, [132, 133]))
        self.assertLessEqual(fastest, PACE)


if __name__ == "__main__":
    unittest.main()
